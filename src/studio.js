// Only date-aligned scalar differences are archived. Spatial coordinates are illustrative.
const methods=['HST','SVR','GPR','ELM'];
const residualMode=()=>by('quantity').value!=='delta';
const fitLimits=()=>archive.fit?[archive.dates.indexOf(archive.fit.start),archive.dates.indexOf(archive.fit.end)]:[1,archive.dates.length-1];
let reference=0,limit=0,rangeMax=0,extrema={},fieldVersion=0;
function initField(){
 reference=0;fieldVersion++;
 const options=[new Option('相对基准日','delta')];
 if(archive.fit)for(const name of methods)options.push(new Option(name+' 残差',name));
 else options.push(new Option('前日持平残差','lag'));
 by('quantity').replaceChildren(...options);
 const b=by('refDay');b.min=archive.dates[0];b.max=archive.dates.at(-1);b.value=b.min;
 fieldRange()
}
function fit(i,id){
 const key=by('quantity').value;
 if(key==='delta')return +readAt(id,reference);
 if(key==='lag')return i?+readAt(id,i-1):null;
 const k=i-archive.dates.indexOf(archive.fit.start);
 return archive.fit.models[key][id][k]??null;
}
function diff(i,id){
 const b=fit(i,id);return b===null?null:+readAt(id,i)-b
}
function fieldRange(){
 limit=0;extrema={};
 const [a,b]=residualMode()?fitLimits():[0,archive.dates.length-1];
 for(const id of archive.names){
   let peak=-1;
   for(let i=a;i<=b;i++){
     const v=Math.abs(diff(i,id));
     if(v>peak){peak=v;extrema[id]=i}
   }
   limit=Math.max(limit,peak)
 }
 rangeMax=limit;
 fieldVersion++;
}
function refreshScale(){
 limit=rangeMax;
 if(by('palette').value==='today')limit=Math.max(0,...archive.names.map(id=>Math.abs(diff(day,id)??0)));
 by('low').textContent=(-limit).toFixed(2);by('high').textContent='+'+limit.toFixed(2)
}
by('palette').onchange=()=>{fieldVersion++;updateField();redraw()};
function updateField(){
 refreshScale();
 by('scaleInfo').textContent=(by('palette').value==='today'?'当日色标':'全段色标')+' · 虚线为参考轮廓';
 const id=chosen.id,valid=chosen.type!=='P',res=residualMode(),model=by('quantity').value;
 const v=valid?diff(day,id):null;
 by('rate').textContent=by('gain').value+'%';by('refRow').hidden=res;
 by('fieldRead').textContent=!valid?'示意孔没有配套读数，请选垂线测点。':v===null?'所选日无对应回算，显示未变形轮廓。':
 (res?(model==='lag'?'前日持平':model+' 回算'):'基准值')+'  '+fit(day,id).toFixed(4)+'　'+(res?'残差':'差值')+'  '+(v>0?'+':'')+v.toFixed(4);
 by('boundary').textContent=(res?(model==='lag'?'用前一日原值作基线。':'仅验证期 · 同日回算，非提前预报。'):'当日减基准日。')+'Y 正向与单位未核定。箭头沿假设方向，曲面为空间插值。';
 by('peak').disabled=by('saveField').disabled=!valid;
 by('peak').textContent=res?'最大绝对残差':'最大绝对差值';
}
function updateAnalysis(){
 stop();fieldRange();interval=null;
 let index=day;if(residualMode())index=clampValue(index,...fitLimits());
 showDay(index)
}
by('quantity').onchange=updateAnalysis;
by('gain').oninput=()=>{updateField();redraw()};
by('refDay').onchange=()=>{const i=archive.dates.indexOf(by('refDay').value);if(i>=0)reference=i;by('refDay').value=archive.dates[reference];updateAnalysis()};
by('makeRef').onclick=()=>{reference=day;by('refDay').value=archive.dates[day];updateAnalysis()};
by('peak').onclick=()=>{stop();showDay(extrema[chosen.id])};
by('saveField').onclick=()=>{
 const id=chosen.id,rows=['date,point,point_time,observed,comparison,observed_minus_comparison,method,source'];
 for(let i=0;i<archive.dates.length;i++){
  const value=diff(i,id);if(value===null)continue;
  rows.push([archive.dates[i],id,readAt(chosen.section.time,i),readAt(id,i),fit(i,id),value,residualMode()?by('quantity').value:'ref_'+archive.dates[reference],archive.demo?'synthetic':'local'].join(','))
 }
 download(id+'-comparison.csv','\uFEFF'+rows.join('\n'),'text/csv')
};
function plotFit(){
 const [a,b]=fitLimits(),id=chosen.id;
 const {ctx:c,w,h}=surface(by('series'));
 const count=Math.min(b-a+1,+by('period').value||b-a+1);
 const start=interval&&interval.start>=a&&interval.end<=b&&interval.end-interval.start+1===count&&interval.start<=day&&day<=interval.end?interval.start:clampValue(day-Math.floor(count/2),a,b-count+1),end=start+count-1;
 const left=62,right=w-14,x=i=>left+(right-left)*(i-start)/(end-start||1);
 interval={start,end,left,right};
 by('begin').textContent=archive.dates[start];by('end').textContent=archive.dates[end];
 const slider=by('seek');slider.min=start;slider.max=end;slider.value=clampValue(day,start,end);
 const days=Array.from({length:count},(_,i)=>i+start),o=days.map(i=>+readAt(id,i)),f=days.map(i=>fit(i,id)),err=days.map(i=>diff(i,id));
 const lo=Math.min(...o,...f),hi=Math.max(...o,...f);
 const y=v=>h*.52-(v-lo)/(hi-lo||1)*(h*.52-11);
 const cap=Math.max(...err.map(Math.abs))||1;
 for(let i=0;i<9;i++)path(c,[[left+(right-left)*i/8,5],[left+(right-left)*i/8,h-3]],null,'#273b4e');
 label(c,'原值',12,15,'#68efd4',12);label(c,'对照',12,37,'#ffbd68',12);label(c,'残差',12,h*.79,'#bbcad9',12);
 for(const [v,color] of [[o,'#68efd4'],[f,'#ffbd68']])path(c,days.map((d,j)=>[x(d),y(v[j])]),null,color,1.4);
 const y0=h*.79;path(c,[[left,y0],[right,y0]],null,'#678599');
 for(const [j,i] of days.entries())path(c,[[x(i),y0],[x(i),y0-err[j]/cap*h*.185]],null,err[j]>=0?'#ff9f62':'#52acff',clampValue((right-left)/count*.72,1,7));
 if(day>=start&&day<=end)path(c,[[x(day),0],[x(day),h]],null,'white',1);
 else label(c,'当前日期在对照段外',left+5,h*.61,'#ffcd8d',12)
}
function fieldColor(v){
 const palette=[[36,117,225],[99,203,243],[207,223,223],[254,186,101],[254,86,58]];
 const f=2+2*clampValue(v/(limit||1),-1,1),i=Math.min(3,Math.floor(f));
 return palette[i].map((x,k)=>(x+(palette[i+1][k]-x)*(f-i))/255)
}
function fieldSamples(){
 return devices.filter(d=>d.type!=='P').map(d=>({d,u:U(d.section),y:d.z,value:diff(day,d.id)})).filter(m=>m.value!==null)
}
function fieldPoint(u,y,v=0){
 const p=xyz(u,y,front(y));p[2]+=v/(limit||1)*.42*(+by('gain').value);return p
}
function fieldMesh(){
 const samples=fieldSamples(),vertices=[];
 const xs=[...new Set([...Array.from({length:69},(_,i)=>i*6-204),...sections.map(U)])].sort((a,b)=>a-b);
 const ys=[...new Set([...Array.from({length:43},(_,i)=>i*4-12),155,...samples.map(m=>m.y)])].sort((a,b)=>a-b);
 const grid=xs.map(u=>ys.map(y=>{
   let sum=0,weight=0;
   for(const m of samples){
     const dist=(m.u-u)**2+(m.y-y)**2;
     if(dist<1e-9){sum=m.value;weight=1;break}
     sum+=m.value/dist;weight+=1/dist
   }
   const v=sum/(weight||1);
   return {p:fieldPoint(u,y,v),value:v/(limit||1),col:samples.length?fieldColor(v):[.26,.35,.45]}
 }));
 function face(a,b,c,side=false){
   const n=unit(cross(sub(b.p,a.p),sub(c.p,a.p)));
   for(const q of [a,b,c])vertices.push(...q.p,...n,...(side?[.31,.43,.56]:q.col),side?1:9+q.value*.4)
 }
 function edge(a,b){
   const rear=q=>({p:plus(q.p,[0,0,-girth(q.p[1])])});
   face(a,b,rear(b),true);face(a,rear(b),rear(a),true)
 }
 for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
   const a=grid[i-1][j-1],b=grid[i][j-1],c=grid[i][j],d=grid[i-1][j];
   face(a,b,c);face(c,d,a);
   if(i===1)edge(a,d);if(i===xs.length-1)edge(b,c);
   if(j===1)edge(a,b);if(j===ys.length-1)edge(d,c)
 }
 return {data:new Float32Array(vertices),base:0}
}
function fieldOverlay(c,w,h,project){
 const points=fieldSamples();let selectedLabel;
 c.setLineDash([3,5]);
 for(const y of [-12,0,40,88,135,155])path(c,Array.from({length:69},(_,i)=>project(fieldPoint(i*6-204,y))),null,'#10233887',1);
 for(const s of sections)path(c,Array.from({length:42},(_,i)=>project(fieldPoint(U(s),i*4-9))),null,'#10233880');
 c.setLineDash([]);
 if(!points.length){boxLabel(c,'当日无对照值',w/2,h-70,'#ffb466');return}
 for(const {d,u,y,value} of points){
   const [ax,ay]=project(fieldPoint(u,y)),[x,y1,z]=project(fieldPoint(u,y,value));
   if(z<0)continue;
   const active=chosen===d;
   const len=Math.hypot(x-ax,y1-ay);
   if(len>3){
     const dx=(x-ax)/len,dy=(y1-ay)/len;
     path(c,[[ax,ay],[x,y1]],null,'#102033',active?3:1.5);
     path(c,[[x-7*dx-3*dy,y1-7*dy+3*dx],[x,y1],[x-7*dx+3*dy,y1-7*dy-3*dx]],null,'#081929',1.6)
   }
   c.fillStyle=active?'#06101f':'#eaf5ff';c.strokeStyle=active?'white':'#0f273d';c.lineWidth=1.6;
   c.beginPath();c.arc(x,y1,active?6:3.1,0,Math.PI*2);c.fill();c.stroke();
   markers.push({device:d,x,y:y1});
   if(active){
     const labelX=clampValue(x+37,77,w-99),labelY=clampValue(y1-33,79,h-68);
     selectedLabel=[d.id+'   '+(value>0?'+':'')+value.toFixed(3),labelX,labelY,'#eef6ff']
   }
 }
 if(selectedLabel)boxLabel(c,...selectedLabel);
}

// Positions are local teaching coordinates. They do not encode an as-built route.
let walking=false,exploded=false,stepFrame=0,previousTime=0,station=0;
const held=new Set();
const stops=[
 [12,.3,.25,'测读装置','靠近仪器后可切换拆解视图'],
 [-10,3.3,.58,'排水沟与集水口','沿地面格栅观察排水走向'],
 [-20,3.8,Math.PI/2,'交通支洞','直行进入拱形支洞'],
 [-20,19,Math.PI/2,'支洞设备间','查看两侧管路和端部设备柜']
];
let walkU=12,walkD=.3,heading=.25;
function stopMove(){
 held.clear();cancelAnimationFrame(stepFrame);stepFrame=0;previousTime=0
}
function leaveTour(){
 stopMove();walking=false;exploded=false;station=0;
}
function moveTo(j){
 stopMove();station=j;[walkU,walkD,heading]=stops[j];orbit=0;tilt=station===1?-.39:0;scale=1;
 showTour();redraw()
}
function showTour(){
 by('tour').hidden=mode!=='hall';
 by('walk').textContent=walking?'退出步行':'步行巡检';
 by('walk').classList.toggle('on',walking);
 by('parts').textContent=exploded?'重新装配':'拆解仪器';
 by('parts').classList.toggle('on',exploded);
 by('nextStop').hidden=by('steps').hidden=!walking;
 by('stationNote').textContent=walking?(station+1)+' / 4　'+stops[station][3]+' · 示意路线\n'+stops[station][4]+'\nWASD 移动 · 拖动转头':exploded?'部件分开展示 · 非安装工序':'';
 by('orbit').disabled=walking||mode==='slice';
 by('levels').disabled=walking||mode==='shell';
}
function enterWalk(){
 resetCamera();walking=true;exploded=false;moveTo(0);changeMode('hall')
}
by('walk').onclick=()=>{
 if(!walking)return enterWalk();
 leaveTour();resetCamera();changeMode('hall')
};
by('nextStop').onclick=()=>moveTo((station+1)%stops.length);
by('parts').onclick=()=>{
 stopMove();walking=false;exploded=!exploded;resetCamera();changeMode('hall')
};
function walkCamera(w,h){
 const u=U(chosen.section)+walkU,r=u/210,t=heading+orbit;
 const dir=plus(mul([Math.cos(r),0,Math.sin(r)],-Math.cos(t)),mul([-Math.sin(r),0,Math.cos(r)],Math.sin(t)));
 const axisZ=plus(mul(dir,Math.cos(tilt)),[0,Math.sin(tilt),0]),axisX=unit(cross(axisZ,[0,1,0])),axisY=cross(axisX,axisZ);
 const eye=xyz(u,roomBase+.32,walkD),focal=Math.min(w*.69,h*.88)*scale;
 return {axisX,axisY,axisZ,eye,focal,project:p=>{let a=sub(p,eye),z=dot(a,axisZ);return [w/2+dot(a,axisX)*focal/z,h/2-dot(a,axisY)*focal/z,z]}}
}
function canWalk(u,d){
 const aisle=Math.abs(u)<51&&d>-.96&&d<6.26;
 const branch=Math.abs(u+20)<2.85&&d>5.7&&d<29.5;
 if(!aisle&&!branch)return false;
 if(Math.abs(u)<2.86&&d>.47&&d<4.96)return false;
 // Vertical supports at the gallery side.
 if(d>6.02&&Math.abs(u+20)>3&&((u+55.55)%12)<2.4)return false;
 return true
}
function walkTick(time){
 if(!walking||!held.size)return stopMove();
 const dt=previousTime?Math.min(100,time-previousTime):27;previousTime=time;
 const forward=+held.has('w')-held.has('s'),right=+held.has('d')-held.has('a'),t=heading+orbit;
 const speed=dt*.008/Math.max(1,Math.hypot(forward,right));
 const u=walkU+(-Math.cos(t)*forward-Math.sin(t)*right)*speed;
 const d=walkD+(Math.sin(t)*forward-Math.cos(t)*right)*speed;
 if(canWalk(u,walkD))walkU=u;
 if(canWalk(walkU,d))walkD=d;
 drawArch();stepFrame=requestAnimationFrame(walkTick)
}
function down(k){held.add(k);if(!stepFrame)stepFrame=requestAnimationFrame(walkTick)}
const moveKey=e=>({ArrowUp:'w',ArrowLeft:'a',ArrowDown:'s',ArrowRight:'d'})[e.key]||e.key.toLowerCase();
window.addEventListener('keydown',e=>{
 if(!walking||by('sheet').open||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;
 const k=moveKey(e);if(!['w','a','s','d'].includes(k))return;
 e.preventDefault();down(k)
});
window.addEventListener('keyup',e=>held.delete(moveKey(e)));
for(const btn of document.querySelectorAll('[data-step]')){
 btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);down(btn.dataset.step)};
 btn.onlostpointercapture=btn.onpointercancel=btn.onpointerup=()=>held.delete(btn.dataset.step)
}
window.addEventListener('blur',stopMove);
document.addEventListener('visibilitychange',stopMove);
