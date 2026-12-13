// Public demonstration and local archives share the same viewer.
function example(){
  const names=[],dates=[],values={SW:[],T_SW:[]};
  for(const group of sections){
    values[group.time]=[];
    for(const type of ['PL','IP']){
      const total=type==='PL'?(group.id===3?5:3):(group.id===3?2:1);
      for(let j=1;j<=total;j++)names.push(type+group.id+'-'+j);
    }
  }
  for(const key of names)values[key]=[];
  for(let i=0;i<365;i++){
    dates.push(new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10));
    const level=1.2*Math.sin(i*.043)+.15*Math.sin(i*.63);
    values.SW.push(level.toFixed(3));values.T_SW.push('8:00');
    for(const group of sections)values[group.time].push('6:00');
    names.forEach((name,j)=>values[name].push(((name.startsWith('IP')?.14:1)*(.8*level+Math.sin(i*.017+j*.26)+.08*Math.cos(i*.88+j))).toFixed(3)));
  }
  return {names,dates,values,demo:true};
}
function validate(d){
  if(!Array.isArray(d.names)||!Array.isArray(d.dates)||d.dates.length<2||d.dates.length>10000||d.names.length>70)throw Error('档案列或日期数量不符');
  if(new Set(d.names).size!==d.names.length)throw Error('重复测点');
  for(const section of sections){
    if(!d.names.some(n=>n.startsWith('PL'+section.id+'-')))throw Error('缺少垂线组');
  }
  for(const n of d.names)if(!/^(PL|IP)[0-5]-[1-9]$/.test(n))throw Error('测点代号无法识别');
  d.dates.forEach((date,i)=>{
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||new Date(date).toISOString().slice(0,10)!==date||
      i&&Date.parse(date)-Date.parse(d.dates[i-1])!==86400000)throw Error('需要连续逐日记录');
  });
  for(const key of [...d.names,'SW','T_SW',...sections.map(s=>s.time)]){
    const arr=d.values[key],time=key.startsWith('T_');
    if(!Array.isArray(arr)||arr.length!==d.dates.length||arr.some(v=>time?typeof v!=='string'||!/^([01]?\d|2[0-3]):[0-5]\d$/.test(v):!/^[-+]?\d+(\.\d+)?$/.test(v)||!Number.isFinite(+v)))throw Error('请检查时刻和原值列 '+key);
  }
  if(d.validation)for(const n of d.names){
    const rows=d.validation[n];
    if(!Array.isArray(rows)||rows.length!==4||rows.some(r=>!Array.isArray(r)||r.length!==3||!r.every(Number.isFinite)))throw Error('模型验证字段不符');
  }
  if(d.fit){
    const a=d.dates.indexOf(d.fit.start),b=d.dates.indexOf(d.fit.end);
    if(a<0||b<=a)throw Error('回算日期不符');
    for(const key of methods)for(const n of d.names){
      const col=d.fit.models[key][n];
      if(!Array.isArray(col)||col.length!==b-a+1||!col.every(Number.isFinite))throw Error('回算数据不符');
    }
  }
  return d;
}
let archive,devices,chosen,day,timer,interval;
const descriptions={
  PL:['正垂线','固定端在上，重锤使线体保持铅直。测读装置记录坝体相对线体的水平变化。','沿同组比较不同测点，留意时间差、零点与正方向。'],
  IP:['倒垂线','下端锚固在深部岩体，浮体向上张紧线体。测读装置追踪测站相对深部锚点的变化。','与正垂线联合解释前，需核对基准、符号和观测方向。'],
  P:['扬压力孔示意','测压孔或渗压计用于了解坝基水压力。紫色标记示意历史资料所列的五个观测层。','本点没有关联的扬压力记录，选择 PL 或 IP 可查看垂线读数。']
};
function makeDevices(data){
  const list=[];
  for(const section of sections){
    for(const type of ['PL','IP']){
      const ids=data.names.filter(name=>name.startsWith(type+section.id+'-')).sort();
      ids.forEach((id,i)=>{
        const z=type==='PL'?40+i*95/(ids.length-1||1):ids.length===1?9:-9+i*34/(ids.length-1);
        list.push({id,type,z,section});
      });
    }
  }
  levels.forEach((z,i)=>list.push({id:'示意 '+(i+1),type:'P',z,section:sections[[3,2,4,1,5][i]]}));
  return list;
}
const clockText=t=>t.padStart(5,'0');
function readAt(key,i){return archive.values[key][i];}
function useArchive(data,initial=false){
  validate(data);stop();leaveTour();
  interval=null;archive=data;devices=makeDevices(data);day=data.dates.length-1;
  by('day').min=data.dates[0];by('day').max=data.dates.at(-1);
  by('seek').max=day;by('duration').textContent=data.names.length+' 通道 · '+data.dates.length.toLocaleString('en-US')+' 天';
  by('badge').textContent=data.demo?'合成示例':initial?'个人档案 · 历史观测':'本地档案 · 历史回放';
  by('provenance').textContent=data.demo?'当前曲线由演示程序合成，水位为相对变化示例。可通过“载入档案”打开本机保存的个人版。':
    '数据来自本地档案。按日期关联，每条测线与上游水位的采集时刻分别保留。测点读数和水位按原始数值显示，原表未标明单位。高程参考线与历史读数分开展示。';
  by('zone').replaceChildren(...sections.map(g=>new Option(g.name,g.id)));
  by('exportArchive').disabled=!!data.demo;
  initField();
  select(devices.find(d=>d.id==='PL3-3')||devices[0]);
}
function select(d){
  if(mode==='hall'&&chosen!==d)leaveTour();
  chosen=d;visible[d.type]=true;reveal();
  by('zone').value=d.section.id;
  const buttons=devices.filter(item=>item.section===d.section).reverse().map(item=>{
    const button=document.createElement('button');
    button.textContent=item.id;button.classList.toggle('on',d.id===item.id);
    button.onclick=()=>select(item);
    return button;
  });
  by('devices').replaceChildren(...buttons);
  by('name').textContent=d.id;
  const [title,explanation,advice]=descriptions[d.type];
  by('instrument').textContent=title;
  by('instrument').style.color=colors[d.type];
  by('context').replaceChildren();
  for(const [tag,message] of [['b',d.section.name+' · '+(d.type==='P'?'参考层 '+(2030+d.z)+' m':'位置示意')],['p',explanation],['small',advice]]){
    const node=document.createElement(tag);node.textContent=message;by('context').append(node);
  }
  by('compare').disabled=!archive.validation||d.type==='P';
  by('quality').disabled=by('csv').disabled=d.type==='P';
  by('compare').textContent=archive.validation?'四模型验证':'暂无验证表';
  changeMode(mode==='shell'?'open':mode);showDay(day);
}
function showDay(i){
  by('tip').style.display='none';
  day=clampValue(i,0,archive.dates.length-1);
  by('day').value=archive.dates[day];by('seek').value=day;
  by('prev').disabled=day===0;by('next').disabled=day===archive.dates.length-1;
  const r=chosen.type!=='P',sw=readAt('SW',day);
  by('reading').textContent=r?readAt(chosen.id,day):'无记录';
  by('stamp').textContent=(r?'测点 '+clockText(readAt(chosen.section.time,day))+'　':'')+'水位 '+clockText(readAt('T_SW',day))+'　'+sw+'\n'+(archive.demo?'合成数据 · 仅演示':'原表单位未标明 · 按日关联');
  by('summary').replaceChildren();
  const pieces=[archive.dates[day],r?chosen.id+'　'+readAt(chosen.id,day):'当前孔位无读数',(archive.demo?'相对水位':'上游水位 SW')+'　'+sw];
  if(r&&day)pieces.push('较前日 '+(+readAt(chosen.id,day)-readAt(chosen.id,day-1)).toFixed(3));
  for(const [j,str] of pieces.entries()){
    const span=document.createElement(j===1?'strong':'span');span.textContent=str;
    by('summary').append(span);
  }
  sparkline();plot();if(mode==="field"){updateField();redraw()}
}
function plot(){
  if(mode==="field"&&residualMode()&&chosen.type!=="P")return plotFit();
  const {ctx:c,w,h}=surface(by('series'));
  const n=archive.dates.length,count=Math.min(n,+by('period').value||n);
  const retain=interval&&interval.end-interval.start+1===count&&day>=interval.start&&day<=interval.end;
  const start=retain?interval.start:clampValue(day-Math.floor(count/2),0,n-count),end=start+count-1;
  const left=w<490?60:78,right=w-14,x=i=>left+(right-left)*(i-start)/(end-start);
  interval={left,right,start,end};
  by('begin').textContent=archive.dates[start];by('end').textContent=archive.dates[end];
  by('seek').min=start;by('seek').max=end;by('seek').value=day;
  for(let i=0;i<=8;i++)path(c,[[x(start+i*(count-1)/8),6],[x(start+i*(count-1)/8),h-5]],null,'#263e4f');
  const keys=chosen.type==='P'?['SW']:[chosen.id,'SW'];
  keys.forEach((key,j)=>{
    const v=archive.values[key].slice(start,end+1).map(Number);
    const lo=Math.min(...v),hi=Math.max(...v),color=key==='SW'?'#70bbfe':colors[chosen.type];
    const top=h*j/keys.length+9,bottom=h*(j+1)/keys.length-9;
    const y=value=>hi===lo?(top+bottom)/2:bottom-(value-lo)/(hi-lo)*(bottom-top);
    label(c,hi.toFixed(2),left-10,top,'#9cb5c7',11,'right');
    label(c,lo.toFixed(2),left-10,bottom,'#9cb5c7',11,'right');
    label(c,key,left-10,(top+bottom)/2,color,11,'right');
    path(c,v.map((a,i)=>[x(i+start),y(a)]),null,color,count>900?1:1.5);
    c.fillStyle=color;c.beginPath();c.arc(x(day),y(v[day-start]),4,0,2*Math.PI);c.fill();
  });
  path(c,[[x(day),1],[x(day),h]],null,'#e1f5f9aa');
}
function stop(){clearInterval(timer);timer=null;by('play').textContent='播放';}
by('play').onclick=()=>{
  if(timer)return stop();
  const [first,last]=mode==='field'&&residualMode()?fitLimits():[0,archive.dates.length-1];
  if(day<first||day>=last)showDay(first);
  by('play').textContent='暂停';
  timer=setInterval(()=>{showDay(day+1);if(day>=last)stop();},mode==="field"?260:140);
};
by('zone').onchange=e=>select(devices.filter(d=>d.section.id===+e.target.value&&d.type==='PL').at(-1));
by('period').onchange=plot;
by('day').onchange=e=>{stop();const date=archive.dates.indexOf(e.target.value);showDay(date<0?day:date);};
by('prev').onclick=()=>{stop();showDay(day-1);};
by('next').onclick=()=>{stop();showDay(day+1);};
by('seek').oninput=e=>{stop();showDay(+e.target.value);};
by('series').onclick=e=>{
  stop();const {left,right,start,end}=interval;
  showDay(clampValue(Math.round(start+(end-start)*(e.offsetX-left)/(right-left)),start,end));
};
function download(filename,body,type){
  const url=URL.createObjectURL(new Blob([body],{type}));
  const link=document.createElement('a');link.href=url;link.download=filename;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
by('csv').onclick=()=>{
  const data=archive.dates.map((date,i)=>[date,chosen.id,readAt(chosen.section.time,i),readAt(chosen.id,i),readAt('T_SW',i),readAt('SW',i),archive.demo?'synthetic':'local_archive'].join(','));
  download(chosen.id+'-series.csv','\uFEFFdate,point,time_point,value_raw,time_water,SW_raw,source\n'+data.join('\n'),'text/csv');
};
function dialog(id,title){
  stop();by('heading').textContent=title;
  by('sheet').querySelectorAll('section').forEach(s=>s.hidden=s.id!==id);
  by('sheet').showModal();
}
by('refs').onclick=()=>dialog('documentation','资料与示意范围');
by('import').onclick=()=>dialog('importer','载入李家峡历史档案');
by('close').onclick=()=>by('sheet').close();
by('quality').onclick=()=>{
  const id=chosen.id,values=archive.values[id],rows=[];
  let different=0,same=0;
  for(let i=0;i<values.length;i++){
    if(clockText(readAt(chosen.section.time,i))!==clockText(readAt('T_SW',i)))different++;
    if(!i)continue;
    const delta=+values[i]-values[i-1];
    if(delta===0)same++;
    else rows.push({i,delta});
  }
  by('stats').textContent='全档案共 '+values.length+' 天。测点与水位采集时刻不同的有 '+different+' 天，测点读数与前日相同的有 '+same+' 天。保留原值，未做插补或平滑。';
  const table=document.createElement('table');
  for(const title of ['日期','前日','当日','日差']){
    if(!table.rows.length)table.insertRow();
    const head=document.createElement('th');head.textContent=title;table.rows[0].append(head);
  }
  rows.sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
  for(const {i,delta} of rows.slice(0,5)){
    const row=table.insertRow(),btn=document.createElement('button');
    btn.textContent=archive.dates[i];
    btn.onclick=()=>{
      by('sheet').close();by('period').value='30';interval=null;showDay(i);
      by('series').scrollIntoView({block:'nearest'});
    };
    row.insertCell().append(btn);
    for(const value of [values[i-1],values[i],Number(delta.toPrecision(8))])row.insertCell().textContent=value;
  }
  by('changes').replaceChildren(rows.length?table:'全段没有非零日差。');
  dialog('review',id+' · 数据复核');
};
by('compare').onclick=()=>{
  const table=document.createElement('table');
  const rows=[['模型','RMSE','MAE','R²'],...archive.validation[chosen.id].map((a,i)=>[['HST','SVR','GPR','ELM'][i],...a.map(v=>v.toFixed(4))])];
  rows.forEach((row,i)=>{
    const tr=table.insertRow();
    for(const cell of row){
      const item=document.createElement(i?'td':'th');item.textContent=cell;tr.append(item);
    }
  });
  by('results').replaceChildren(table);
  by('metricsNote').textContent='V3 报告 · 2017-05-08 至 2018-11-18 的 560 天验证段。同日环境响应回算，指标属于整个验证段。';
  dialog('models',chosen.id+' · 四模型验证');
};
by('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    if(file.size>8*1024*1024)throw Error('档案超过 8 MiB');
    const content=await file.text();
    const segment=content.match(/<script type="application\/json" id="observations">([\s\S]*?)<\/script>/);
    const data=JSON.parse(segment?segment[1]:content);
    if(!data)throw Error('该文件未内嵌历史数据');
    useArchive(data);by('message').textContent='';by('sheet').close();
  }catch{by('message').textContent='载入失败，请选择本工具的个人版 HTML 或完整档案 JSON。';}
  finally{e.target.value='';}
};
by('exportArchive').onclick=()=>download('Lijiaxia-archive.json',JSON.stringify(archive),'application/json');
const embedded=JSON.parse(by('observations').textContent);
useArchive(embedded||example(),true);
window.addEventListener('resize',()=>{drawArch();sparkline();plot();});
function sparkline(){
 const {ctx:c,w,h}=surface(by('spark'));
 if(chosen.type==='P')return;
 const data=archive.values[chosen.id].slice(Math.max(0,day-89),day+1).map(Number);
 const lo=Math.min(...data),diff=Math.max(...data)-lo||1;
 path(c,data.map((v,i)=>[i*w/(data.length-1||1),h-4-(v-lo)*(h-8)/diff]),null,colors[chosen.type],1.45)
}
// A shared view link selects only a camera mode. It never includes a point or observation.
function openLinkedView(){
 const requested=location.hash.slice(1);
 if(['block','hall','shell','slice','open','field','walk'].includes(requested)&&engine){
   if(requested==='walk'){changeMode('hall');enterWalk();return}
   if(requested==='shell')by('cut').value=0;
   if(requested==='open')reveal();
   changeMode(requested)
 }
}
window.addEventListener('hashchange',openLinkedView);
openLinkedView();
