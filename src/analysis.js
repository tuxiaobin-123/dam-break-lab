// Each teaching case has its own geometry and independent boundary conditions.
function linePlot(id,series,mark=-1,mini=false){
  const {c,w,h}=prepareCanvas(id),values=series.flat().filter(Number.isFinite);
  if(!values.length)return;
  const min=Math.min(...values),max=Math.max(...values),span=max-min||1;
  const left=mini?1:52,right=w-6,top=mini?3:18,bottom=h-top;
  const x=i=>left+(right-left)*i/Math.max(1,series[0].length-1);
  const y=v=>max===min?h/2:bottom-(bottom-top)*(v-min)/span;
  if(!mini){
    c.fillStyle='#a6bcca';c.font='12px system-ui';
    c.fillText(fmt(max,1),5,top+4);c.fillText(fmt(min,1),5,bottom);
  }
  series.forEach((arr,j)=>{
    c.beginPath();let connected=false;
    arr.forEach((v,i)=>{
      if(v===null){connected=false;return;}
      if(connected)c.lineTo(x(i),y(v));else c.moveTo(x(i),y(v));
      connected=true;
    });
    c.setLineDash(j?[5,4]:[]);c.strokeStyle=j?'#fac481':'#68dcbc';c.lineWidth=1.8;c.stroke();
  });
  if(mark>=0){
    c.setLineDash([]);c.beginPath();c.moveTo(x(mark),0);c.lineTo(x(mark),h);c.strokeStyle='#c5dce5';c.lineWidth=1;c.stroke();
  }
}
function cleanSeries(rows,maxGap,width){
  const filled=rows.map(r=>r.disp);
  for(let i=0;i<filled.length;){
    if(filled[i]!==null){i++;continue;}
    const start=i;
    while(i<filled.length&&filled[i]===null)i++;
    if(start===0||i===filled.length||i-start>maxGap)continue;
    for(let j=start;j<i;j++)filled[j]=filled[start-1]+(filled[i]-filled[start-1])*(j-start+1)/(i-start+1);
  }
  const half=(width-1)/2;
  const median=filled.map((v,i)=>{
    if(v===null||i<half||i+half>=rows.length)return v;
    const part=filled.slice(i-half,i+half+1);
    if(part.includes(null))return v;
    return part.sort((a,b)=>a-b)[half];
  });
  return {filled,median};
}
function cleanView(){
  const rows=station().rows,n=+el('maxGap').value;
  el('exportClean').disabled=!Number.isInteger(n)||n<1||n>30;
  if(el('exportClean').disabled){el('cleanNote').textContent='请输入 1 至 30 天的整数。';return;}
  const {filled,median}=cleanSeries(rows,n,+el('window').value);
  const count=rows.filter((r,i)=>r.disp===null&&filled[i]!==null).length;
  el('cleanNote').textContent='位移 mm · 全段 '+rows.length+' 天，缺测 '+rows.filter(r=>r.disp===null).length+' 天，可插补 '+count+' 天。当前日 '+fmt(rows[index].disp)+'，插补列 '+fmt(filled[index])+'，滤波列 '+fmt(median[index])+'。';
  linePlot('cleanPlot',[rows.map(r=>r.disp),median],index);
  el('exportClean').onclick=()=>{
    const data=rows.map((r,i)=>[r.date,r.level,r.temp,r.disp,filled[i],median[i],r.disp===null?(filled[i]===null?'missing':'interpolated'):'observed',status(i),model.prediction[i],model.residual[i],i<model.split?'train':'holdout',stationIndex===3?'local':'synthetic',n,el('window').value].join(','));
    downloadText(station().name+'-处理明细.csv',['date,level_m,temp_c,raw_mm,filled_mm,median_mm,origin,flag,estimate_mm,residual_mm,period,source,max_gap,window',...data].join('\n'),'text/csv');
  };
}
el('maxGap').oninput=el('window').onchange=cleanView;
function mechanics([head,baseWidth,density]){
  // Triangular gravity section, vertical upstream face, linear uplift to zero.
  const weight=.5*baseWidth*30*density,force=9.81*head**2/2;
  const uplift=9.81*head*baseWidth/2,normal=weight-uplift;
  const eccentricity=force*head/(3*normal)-baseWidth/6;
  const heel=normal/baseWidth*(1-6*eccentricity/baseWidth);
  const toe=normal/baseWidth*(1+6*eccentricity/baseWidth);
  return {heel,toe,force,uplift,eccentricity,normal};
}
function seepage([head,k,ratio]){
  const nx=41,ny=17,dx=1;
  const H=Array.from({length:ny},()=>Array.from({length:nx},(_,x)=>head*(1-x/(nx-1))));
  const K=H.map((row,y)=>row.map((_,x)=>k*1e-6*(x>=11&&x<=13&&y<11?ratio:1)));
  const conduct=(a,b)=>2*a*b/(a+b);
  let delta=Infinity,passes=0;
  while(passes<6500&&delta>1e-8){
    delta=0;passes++;
    for(let y=0;y<ny;y++)for(let x=1;x<nx-1;x++){
      let sum=0,total=0;
      for(const [i,j] of [[x+1,y],[x-1,y],[x,y-1],[x,y+1]]){
        if(j<0||j>=ny)continue;
        const g=conduct(K[y][x],K[j][i]);
        sum+=g*H[j][i];total+=g;
      }
      const change=sum/total-H[y][x];
      H[y][x]+=1.65*change;delta=Math.max(delta,Math.abs(change));
    }
  }
  const flux=x=>H.reduce((q,row,y)=>q+conduct(K[y][x],K[y][x+1])*(row[x]-row[x+1])/dx*dx,0);
  return {H,passes,delta,inlet:flux(0),outlet:flux(nx-2)};
}
function slopeTrial([cohesion,angle,ratio]){
  // The circular arc passes through the crest (0,10) and toe (15,0).
  const centerY=16,centerX=(125+20*centerY)/30,radius=Math.hypot(15-centerX,centerY);
  const arc=x=>centerY-Math.sqrt(radius**2-(x-centerX)**2);
  const slices=[],step=15/40;
  let drive=0,resistance=0;
  for(let j=0;j<40;j++){
    const x=step*(j+.5),surface=10-2*x/3,base=arc(x);
    const alpha=Math.asin((centerX-x)/radius),length=step/Math.cos(alpha);
    const weight=19*step*(surface-base),normal=weight*Math.cos(alpha);
    drive+=weight*Math.sin(alpha);
    resistance+=cohesion*length+(1-ratio)*normal*Math.tan(angle*Math.PI/180);
    slices.push({x,surface,base});
  }
  let lower=0,upper=1;
  while(resistance/upper>drive)upper*=2;
  for(let i=0;i<45;i++){
    const mid=(lower+upper)/2;
    if(resistance/mid>drive)lower=mid;else upper=mid;
  }
  return {slices,drive,resistance,factor:resistance/drive,reduction:upper};
}
const labs={
  solid:{
    controls:[['上游水深 m',24,1,30,1],['底宽 m',25,12,40,1],['坝体重度 kN/m³',24,20,28,.5]],
    note:'30 m 高直角三角形重力坝，取单位坝长。考虑自重、静水压力及线性扬压力，下游无水。压应力为正，负值表示全截面受压假设需要复查。',
    solve(values,id){
      const m=mechanics(values);
      linePlot(id,[[m.heel,m.toe]]);
      return '坝踵 → 坝趾应力　'+fmt(m.heel)+' → '+fmt(m.toe)+' kPa\n水平水压力 '+fmt(m.force)+' kN/m，扬压力 '+fmt(m.uplift)+' kN/m\n合力偏心距 '+fmt(m.eccentricity)+' m（向坝趾为正）';
    }
  },
  seep:{
    controls:[['左右水头差 m',18,1,40,1],['地基渗透系数 ×10⁻⁶ m/s',5,1,50,1],['帷幕与地基渗透系数比',.1,.01,1,.01]],
    note:'41 × 17 单元，间距 1 m，左右边列固定水头，上下无流。低渗帷幕宽 3 m、深 11 m。采用面渗透系数调和平均和超松弛迭代求稳态达西流。浅色为高水头，深色为低水头。',
    solve(values,id){
      const s=seepage(values),{c,w,h}=prepareCanvas(id);
      s.H.forEach((row,y)=>row.forEach((v,x)=>{
        const a=v/values[0];
        c.fillStyle='hsl('+(213-a*53)+' 62% '+(23+a*51)+'%)';
        c.fillRect(x*w/41,y*h/17,w/41+1,h/17+1);
      }));
      c.strokeStyle='#ffc578';c.lineWidth=2;c.strokeRect(w*11/41,1,w*3/41,h*11/17);
      return '单宽出流量 '+s.outlet.toExponential(4)+' m²/s\n进出口相对差 '+(Math.abs(s.outlet/s.inlet-1)*100).toFixed(5)+'%　迭代 '+s.passes+' 次'+(s.delta>1e-8?'，未达到收敛条件':'，达到收敛条件');
    }
  },
  slope:{
    controls:[['黏聚力 kPa',12,0,50,1],['内摩擦角 °',27,5,45,1],['孔压合力 / 法向力',.15,0,.8,.05]],
    note:'高 10 m，坡比 1∶1.5，重度 19 kN/m³，固定滑弧，40 条。按普通条分法忽略条间力，同步折减 c 和 tan φ 至抗滑与下滑力平衡。两值基于同一公式，未搜索临界滑面或实施有限元强度折减。',
    solve(values,id){
      const s=slopeTrial(values),{c,w,h}=prepareCanvas(id);
      const scale=Math.min((w-36)/15,(h-20)/10);
      for(const part of s.slices){
        const x=(w-15*scale)/2+part.x*scale;
        c.fillStyle='#398f88';c.fillRect(x-scale*.18,h-10-part.surface*scale,scale*.36,(part.surface-part.base)*scale);
        c.fillStyle='#ffc578';c.fillRect(x-scale*.19,h-10-part.base*scale,scale*.39,3);
      }
      return '指定滑弧安全系数 '+fmt(s.factor,3)+'　平衡折减倍数 '+fmt(s.reduction,3)+'\n抗滑力 '+fmt(s.resistance)+' kN/m　下滑力 '+fmt(s.drive)+' kN/m';
    }
  }
};
function renderLab(key){
  const spec=labs[key],box=el(key);
  if(!box.children.length){
    spec.controls.forEach(([name,value,min,max,step])=>{
      const label=document.createElement('label');label.className='row';
      const slider=document.createElement('input');
      Object.assign(slider,{type:'range',min,max,step,value});
      slider.oninput=()=>renderLab(key);
      label.append(name,slider,document.createElement('output'));box.append(label);
    });
    const chart=document.createElement('canvas');chart.id=key+'Graph';
    const result=document.createElement('p');result.className='result';
    const note=document.createElement('p');note.textContent=spec.note;
    box.append(chart,result,note);
  }
  const values=Array.from(box.querySelectorAll('input'),slider=>{
    slider.nextElementSibling.textContent=slider.value;return +slider.value;
  });
  box.querySelector('.result').textContent=spec.solve(values,key+'Graph');
}
let dischargeSeries;
function setFlow(series,show){
  dischargeSeries=series;
  el('seeFlow').onclick=()=>{el('sheet').close();show(+el('flowTime').value);};
  if(el('flood').classList.contains('open'))flowView();
}
function flowView(){
  const data=dischargeSeries;
  el('seeFlow').disabled=!data;
  if(!data){el('flowText').textContent='正在计算…';return;}
  const i=+el('flowTime').value,peak=Math.max(...data);
  linePlot('flowPlot',[data],i);
  el('flowText').textContent='0 – 6 s　｜　'+fmt(i/20)+' s 时 '+fmt(data[i])+' m³/s\n全段流量峰值 '+fmt(peak)+' m³/s，出现于 '+fmt(data.indexOf(peak)/20)+' s';
}
el('flowTime').oninput=flowView;
let basinData,basinWorker,basinUrl;
function renderBasin(){
  if(!basinData||!el('basin').classList.contains('open'))return;
  const i=+el('rainTime').value;
  const {frames,nx,ny,stats}=basinData,series=frames.map(f=>f.outlet);
  const f=frames[i],peak=Math.max(...series);
  linePlot('outletGraph',[series],i);
  const map=el('basinMap');map.width=nx;map.height=ny;
  const ctx=map.getContext('2d'),img=ctx.createImageData(nx,ny);
  for(let j=0;j<nx*ny;j++){
    const a=Math.sqrt(f.D[3*j]/Math.max(.001,stats.maximum));
    img.data.set([159-152*a,197-129*a,168-35*a,255],4*j);
  }
  ctx.putImageData(img,0,0);
  el('outletInfo').textContent='第 '+fmt(f.t/60,1)+' 分钟　出口 '+fmt(f.outlet)+' m³/s　最大水深 '+fmt(f.hmax,3)+' m\n时段峰值 '+fmt(peak)+' m³/s，首次出现于 '+fmt(series.indexOf(peak)/2,1)+' 分钟\n累计净雨 '+fmt(f.cumulativeRain,0)+' m³，蓄水 '+fmt(f.volume,0)+' m³，出流 '+fmt(f.cumulativeOutflow,0)+' m³\n最大相对水量偏差 '+stats.drift.toExponential(2);
}
function startBasin(code){
  function clear(){
    basinWorker?.terminate();basinWorker=null;
    if(basinUrl)URL.revokeObjectURL(basinUrl);
    basinUrl=null;basinData=null;
    el('basinResult').hidden=true;el('runBasin').disabled=false;
    el('progress').textContent='参数已更新，请运行推演。';
  }
  el('rainTime').oninput=renderBasin;
  el('rainForm').oninput=clear;
  el('rainForm').onsubmit=e=>{
    e.preventDefault();clear();
    const parts=el('intensity').value.split(/[,，]/).map(v=>v.trim());
    if(parts.length!==6||parts.some(v=>!v||!Number.isFinite(+v)||+v<0||+v>200)){
      el('progress').textContent='请输入 6 个 0 至 200 的雨强值，用逗号分隔。';return;
    }
    const params={rain:parts.flatMap(v=>Array(10).fill(+v)),loss:+el('loss').value,roughness:+el('rough').value};
    const failed=()=>{clear();el('progress').textContent='推演未完成，请检查参数或浏览器计算权限。';};
    el('progress').textContent='正在求解…';el('runBasin').disabled=true;
    try{
      basinUrl=URL.createObjectURL(new Blob([code,'\nonmessage=e=>postMessage(simulate(2,0,false,"",n=>postMessage(n),e.data))'],{type:'text/javascript'}));
      const job=basinWorker=new Worker(basinUrl);
      job.onerror=failed;
      job.onmessage=event=>{
        if(job!==basinWorker)return;
        if(typeof event.data==='number'){el('progress').textContent='正在求解 '+Math.round(event.data/1.2)+'%';return;}
        clear();basinData=event.data;
        el('progress').textContent='已完成 · 121 个时刻 · 出口流量 m³/s';
        el('basinResult').hidden=false;renderBasin();
        el('hydroExport').onclick=()=>{
          const lines=basinData.frames.map(f=>[f.t,f.outlet,f.hmax,f.volume,f.cumulativeRain,f.cumulativeOutflow,params.rain[Math.min(59,Math.floor(f.t/60))],params.loss,params.roughness].join(','));
          downloadText('流域情景.csv',['t_s,outlet_m3s,hmax_m,stored_m3,net_rain_m3,outflow_m3,rain_mmh,loss_mmh,n',...lines].join('\n'),'text/csv');
        };
      };
      job.postMessage(params);
    }catch{failed();}
  };
}
