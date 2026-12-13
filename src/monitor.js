'use strict';
const el = id => document.getElementById(id);
const dayMs = 86400000;
const stations = ['左岸坝段','河床坝段','右岸坝段'].map((location, index) => {
  let seed = 9481 + index;
  const noise = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296 - .5);
  const rows = Array.from({length:180}, (_, i) => {
    const level = 93 + 4*Math.sin(i/19) + 2*Math.cos(i/8) + noise()*.5;
    const temp = 13 + 9*Math.sin(i/51) + noise()*1.8;
    const disp = (level-92)*(.48+index*.13) + .16*temp + i*.009 + noise()*.7 + (i===153+index?2.7:0);
    return {date:new Date(Date.UTC(2025,0,1)+i*dayMs).toISOString().slice(0,10),level,temp,disp:(i>=38+index && i<=43+index || i===138+index)?null:disp};
  });
  return {name:'D-0'+(index+1),location,source:'合成演示数据',rows};
});
function fit(rows) {
  const split = Math.floor(rows.length * 7 / 10);
  const train = rows.map((row,index)=>({row,index})).slice(0,split).filter(item=>item.row.disp!==null);
  if(train.length<8) throw Error('训练段至少需要 8 天有效位移。');
  // Modified Gram-Schmidt. Constant or dependent predictors contribute no extra term.
  const features=rows.map((row,i)=>[1,row.level,row.temp,i]);
  const basis=[],weights=[];
  for(let j=0;j<4;j++) {
    const column=features.map(v=>v[j]);
    const norm=v=>Math.sqrt(train.reduce((sum,{index})=>sum+v[index]**2,0));
    const initial=norm(column);
    for(const b of basis){
      const dot=train.reduce((sum,{index})=>sum+column[index]*b[index],0);
      column.forEach((v,i)=>column[i]=v-dot*b[i]);
    }
    const length=norm(column);
    if(length<=1e-9*Math.max(1,initial))continue;
    const b=column.map(v=>v/length);
    basis.push(b);
    weights.push(train.reduce((sum,{index,row})=>sum+b[index]*row.disp,0));
  }
  const prediction=rows.map((_,i)=>basis.reduce((sum,b,j)=>sum+weights[j]*b[i],0));
  const residual=rows.map((r,i)=>r.disp===null?null:r.disp-prediction[i]);
  const sigma=Math.sqrt(train.reduce((sum,{index})=>sum+residual[index]**2,0)/(train.length-basis.length));
  const valid=residual.map((v,i)=>i).filter(i=>i>=split && residual[i]!==null);
  const rmse=valid.length?Math.sqrt(valid.reduce((sum,i)=>sum+residual[i]**2,0)/valid.length):null;
  const worst=valid.reduce((a,i)=>a===null||Math.abs(residual[i])>Math.abs(residual[a])?i:a,null);
  return {split,prediction,residual,sigma,rmse,worst,valid,trainCount:train.length};
}
function parseCsv(raw){
  const lines=raw.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  if(lines.shift().trim()!=='date,level_m,temp_c,disp_mm')throw Error('表头不符，请参考下载的 CSV。');
  if(lines.length<16||lines.length>3660)throw Error('支持 16 至 3660 天的连续逐日数据。');
  function number(s){if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)||!Number.isFinite(+s)||Math.abs(+s)>1e9)throw Error('数值缺失、格式错误或超出范围。');return +s;}
  const rows=lines.map((line,i)=>{
    try{
      const fields=line.split(',').map(s=>s.trim());
      const [date,level,temp,disp]=fields;
      if(fields.length!==4 || !/^\d{4}-\d\d-\d\d$/.test(date) || new Date(date).toISOString().slice(0,10)!==date)throw Error('检查日期与列数。');
      return {date,level:number(level),temp:number(temp),disp:disp===''?null:number(disp)};
    }catch(error){throw Error('第 '+(i+2)+' 行：'+error.message);}
  }).sort((a,b)=>a.date.localeCompare(b.date));
  if(rows.some((row,i)=>i && Date.parse(row.date)-Date.parse(rows[i-1].date)!==dayMs))throw Error('日期有重复或跳日。请补全日期，缺测位移可留空。');
  return rows;
}
let stationIndex=1,index=140,model,positions=[];
const station=()=>stations[stationIndex];
const fmt=(v,n=2)=>v===null?'缺测':v.toFixed(n);
function prepareCanvas(id){
  const canvas=el(id),w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const c=canvas.getContext('2d');c.scale(dpr,dpr);
  return {c,w,h};
}
function drawMap(){
  const {c,w,h}=prepareCanvas('map');
  function polygon(points,color){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(w*x,h*y):c.moveTo(w*x,h*y));c.closePath();c.fillStyle=color;c.fill();}
  polygon([[0,.3],[.64,.1],[1,.35],[.14,.62]],'#568e83');
  polygon([[.07,.58],[.84,.28],[.93,.32],[.15,.64]],'#d0e0cc');
  polygon([[.15,.64],[.93,.32],[.95,.57],[.14,.9]],'#97b1a0');
  polygon([[.07,.58],[.15,.64],[.14,.9],[.04,.82]],'#597a70');
  for(let j=1;j<9;j++){const t=j/9;c.beginPath();c.moveTo(w*(.15+.78*t),h*(.64-.32*t));c.lineTo(w*(.14+.81*t),h*(.9-.33*t));c.strokeStyle='#658c7a';c.stroke();}
  positions=[.18,.5,.82].map(t=>[w*(.12+.78*t),h*(.60-.32*t)]);
  positions.forEach(([x,y],i)=>{c.fillStyle=i===stationIndex?'#ffd48b':'#c1ffdc';c.strokeStyle='#14392d';c.lineWidth=3;c.beginPath();c.arc(x,y,8,0,Math.PI*2);c.fill();c.stroke();c.fillStyle='#fff';c.font='bold 13px monospace';c.fillText(stations[i].name,x-17,y-17);});
}
function drawPlot(){
  const {c,w,h}=prepareCanvas('plot'),rows=station().rows;
  const values=model.prediction.concat(rows.map(r=>r.disp).filter(v=>v!==null));
  const min=Math.min(...values),max=Math.max(...values),pad=Math.max(.1,(max-min)*.12);
  const left=49,right=w-12,top=24,bottom=h-29;
  const x=i=>left+(right-left)*i/(rows.length-1);
  const y=v=>bottom-(bottom-top)*(v-min+pad)/(max-min+2*pad);
  c.fillStyle='#edf6ee';c.fillRect(x(model.split),top,right-x(model.split),bottom-top);
  c.font='12px system-ui';c.fillStyle='#465f54';c.fillText('位移 mm',4,13);
  for(let j=0;j<5;j++){
    const v=min-pad+(max-min+2*pad)*j/4;c.fillStyle='#486254';c.fillText(v.toFixed(1),4,y(v)+4);
    c.strokeStyle='#dbe4da';c.beginPath();c.moveTo(left,y(v));c.lineTo(right,y(v));c.stroke();
  }
  function series(data,color,dash){c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=2;c.beginPath();let active=false;
    data.forEach((v,i)=>{if(v===null){active=false;return;}if(active)c.lineTo(x(i),y(v));else c.moveTo(x(i),y(v));active=true;});c.stroke();c.setLineDash([]);}
  series(model.prediction,'#a86d13',[5,4]);series(rows.map(r=>r.disp),'#147363',[]);
  c.strokeStyle='#345a50';c.beginPath();c.moveTo(x(index),top);c.lineTo(x(index),bottom);c.stroke();
  c.fillStyle='#315448';c.fillText(rows[0].date,left,bottom+20);c.textAlign='right';c.fillText(rows.at(-1).date,right,bottom+20);
}
function status(i){
  if(model.residual[i]===null)return '位移缺测';
  return Math.abs(model.residual[i])>Math.max(1e-8,3*model.sigma)?'残差越过示例阈值，待复核':'残差在示例阈值内';
}
function facts(){
  const s=station(),r=s.rows[index],n=s.rows.length;
  return [
    r.date+' 水位 '+fmt(r.level)+' m，气温 '+fmt(r.temp,1)+' °C。位移观测列 '+(r.disp===null?'缺测':fmt(r.disp)+' mm')+'。',
    r.date+' '+status(index)+'。全段缺测 '+s.rows.filter(v=>v.disp===null).length+' 天。待复核阈值为三倍训练残差标准差（'+fmt(3*model.sigma,3)+' mm）。',
    '按日回算位移，使用当日水位、气温和时间。训练 '+s.rows[0].date+' 至 '+s.rows[model.split-1].date+'（有效 '+model.trainCount+' 天）。留出 '+s.rows[model.split].date+' 至 '+s.rows[n-1].date+'（有效 '+model.valid.length+' 天），RMSE '+(model.rmse===null?'无法计算':fmt(model.rmse,3)+' mm')+'。'
  ];
}
function update(){
  const s=station(),r=s.rows[index];
  el('source').textContent=s.source;el('day').textContent=r.date;el('seek').value=index;
  el('stationNote').textContent=s.name+' · '+s.location;
  el('metrics').replaceChildren();
  for(const [label,value] of [['当日水位',fmt(r.level)+' m'],['当日气温',fmt(r.temp,1)+' °C'],['位移估计',fmt(model.prediction[index])+' mm'],['留出期 RMSE',model.rmse===null?'无有效值':fmt(model.rmse,3)+' mm']]){
    const item=document.createElement('div'),caption=document.createElement('span'),b=document.createElement('b');
    caption.textContent=label;b.textContent=value;item.append(caption,b);el('metrics').append(item);
  }
  el('detail').textContent=(index<model.split?'训练期':'留出期')+' · '+status(index)+'　｜　观测列 '+(r.disp===null?'缺测':fmt(r.disp)+' mm')+'　｜　观测减估计 '+(r.disp===null?'无可比值':fmt(model.residual[index])+' mm');
  el('answer').textContent=facts()[el('question').selectedIndex];drawPlot();
}
function selectStation(i){
  stationIndex=i;model=fit(station().rows);index=Math.min(index,station().rows.length-1);
  el('seek').max=station().rows.length-1;el('station').value=i;el('worst').disabled=model.worst===null;el('gap').disabled=!station().rows.some(v=>v.disp===null);
  drawMap();update();
}
function options(){el('station').replaceChildren(...stations.map((s,i)=>new Option(s.name+' · '+s.location,i)));}
el('station').onchange=e=>selectStation(Number(e.target.value));
el('map').onclick=e=>{const hit=positions.findIndex(([x,y])=>Math.hypot(x-e.offsetX,y-e.offsetY)<22);if(hit>=0)selectStation(hit);};
el('seek').oninput=e=>{index=Number(e.target.value);update();};
el('plot').onclick=e=>{index=Math.min(station().rows.length-1,Math.max(0,Math.round((e.offsetX-49)/(el('plot').clientWidth-61)*(station().rows.length-1))));update();};
el('gap').onclick=()=>{const rows=station().rows;for(let j=1;j<=rows.length;j++){const i=(index+j)%rows.length;if(rows[i].disp===null){index=i;break;}}update();};
el('worst').onclick=()=>{index=model.worst;update();};
el('ask').onclick=()=>{el('answer').textContent=facts()[el('question').selectedIndex];};
function downloadText(name,text,type){const url=URL.createObjectURL(new Blob(['\uFEFF'+text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
el('template').onclick=()=>downloadText(station().name+'.csv',['date,level_m,temp_c,disp_mm',...station().rows.map(r=>[r.date,r.level,r.temp,r.disp??''].join(','))].join('\n'),'text/csv');
el('report').onclick=()=>downloadText('坝体监测简报.md',['# 坝体监测简报',station().name+' · '+station().location,'数据来源：'+station().source,...facts(),el('detail').textContent,model.worst===null?'留出期缺少有效位移。':'留出期最大绝对误差 '+fmt(Math.abs(model.residual[model.worst]),3)+' mm，日期 '+station().rows[model.worst].date+'。'].join('\n\n'),'text/markdown');
el('file').onchange=async e=>{
  const input=e.target,file=input.files[0];if(!file)return;input.disabled=true;
  try{
    if(file.size>1024*1024)throw Error('CSV 文件上限为 1 MiB。');
    const rows=parseCsv(await file.text());fit(rows);
    stations[3]={name:'CSV',location:'位置待登记',source:'本地导入 · '+file.name,rows};
    options();index=rows.length-1;selectStation(3);el('message').textContent='已载入 '+rows.length+' 天。关闭页面后需重新导入。';
  }catch(err){el('message').textContent='导入失败：'+err.message;}
  finally{input.disabled=false;input.value='';}
};
options();selectStation(1);window.addEventListener('resize',()=>{drawMap();drawPlot();});
