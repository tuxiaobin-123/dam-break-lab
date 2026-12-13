let engine,frameKey='';
try{engine=setup3D(by('gpu'))}catch(e){console.error(e)}
if(!engine){
 by('render').textContent='WebGL 2 不可用 · 二维示意';
 for(const b of document.querySelectorAll('[data-mode]'))b.disabled=b.dataset.mode!=='slice';
 mode='slice';by('locate').disabled=true;
}
let orbit=0,tilt=0,scale=1,pan=[0,0],camera,meshKey='',roomBase=0,oldDevices;
function resetCamera(){stopSpin();orbit=0;tilt=0;scale=1;pan=[0,0]}
function getCamera(w,h){
 if(walking)return walkCamera(w,h);
 const block=mode==='block',hall=mode==='hall',s=chosen.section,mobile=w<650;
 const y0=block?.84-U(s)/210:hall?1.98-U(s)/210:mode==='field'?.60:.37;
 const yaw=y0+orbit,pitch=clampValue((hall?.13:block?.21:mode==='field'?.42:.325)+tilt,hall?-.6:-.18,1.43);
 const target=hall?xyz(U(s),roomBase+1.12,3.1):block?xyz(U(s),67,15):[0,68,-1];
 const base=hall?10.5:block?323:614;
 const dist=base/scale;
 const focal=hall?Math.min(w*.86,h*.95)*(exploded?.75:1):Math.min((w-(mobile?48:90))/(block?175:471),(h-(mobile?155:112))/(block?225:286))*base;
 const offset=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
 const axisX=[Math.cos(yaw),0,-Math.sin(yaw)],axisZ=mul(offset,-1),axisY=cross(axisX,axisZ);
 const shift=plus(mul(axisX,-(pan[0]-(mobile?14:0))*dist/focal),mul(axisY,(pan[1]+(mobile?9:1))*dist/focal));
 let eye=plus(plus(target,mul(offset,dist)),shift);
 if(hall){
   // Keep the orbit inside the room, even when looking from the opposite side.
   const angle=U(s)/210,across=[-Math.sin(angle),0,Math.cos(angle)];
   const dz=dot(offset,across);
   const length=Math.min(dist,dz<0?4.65/-dz:4.25/(dz+.0001),offset[1]>0?4.4/offset[1]:3.7/(-offset[1]+.0001));
   eye=plus(target,mul(offset,length));
 }
 const project=p=>{
  const vector=sub(p,eye),z=dot(vector,axisZ);
  return [w*.5+dot(vector,axisX)*focal/z,h*.5-dot(vector,axisY)*focal/z,z]
 };
 return {eye,axisX,axisY,axisZ,focal,project};
}
function drawArch(){
 const {ctx:c,w,h}=surface(view);markers=[];
 if(!w||!h)return;
 by('gpu').hidden=mode==='slice';by('model').dataset.view=mode;
 if(mode==='slice'){backdrop(c,w,h);drawSection(c,w,h);return}
 const block=mode==='block',hall=mode==='hall';
 const key=mode==='field'?['field',fieldVersion,day,by('gain').value].join('/'):[mode,exploded,block||hall?chosen.section.id:0,hall?chosen.id:0,mode==='open'?Math.ceil(+by('cut').value*.51):0].join('/');
 let mesh;
 if(meshKey!==key||oldDevices!==devices){
   mesh=mode==="field"?fieldMesh():createDam();meshKey=key;roomBase=mesh.base;oldDevices=devices;
 }
 camera=getCamera(w,h);
 const renderKey=[key,w,h,devicePixelRatio,orbit,tilt,scale,walking,walkU,walkD,heading,...pan].join('/');
 if(mesh||renderKey!==frameKey){engine.render(camera,w,h,mesh);frameKey=renderKey}
 const project=camera.project;
 if(mode==='field'){fieldOverlay(c,w,h,project);return}
 if(hall){
   if(walking){
     path(c,[[w*.5-5,h*.5],[w*.5+5,h*.5]],null,'#ffffffa8',1.5);
     path(c,[[w*.5,h*.5-5],[w*.5,h*.5+5]],null,'#ffffffa8',1.5);
     return
   }
   const gradient=c.createRadialGradient(w*.5,h*.48,60,w*.5,h*.5,w*.67);
   gradient.addColorStop(0,'#00000000');gradient.addColorStop(1,'#040c1ac9');
   c.fillStyle=gradient;c.fillRect(0,0,w,h);
   if(lines&&w>580){
     const u=U(chosen.section),inv=chosen.type==='IP',p=chosen.type==='P';
     const parts=p?[[0,1.5,'测压管',-1],[1.6,2.8,'读数面板',1]]:[[0,inv?8.74:2.35,inv?'浮体':'悬挂重锤',-1],[1.5,4.54,'测读装置',1],[0,inv?1.7:7,'垂线',-1]];
     for(const [du,z,name,dir] of parts){
       const [x,y,depth]=project(xyz(u+du+(exploded&&du?1.8:0),roomBase-3+z+(exploded&&!du&&z<3&&!inv?-.18:0),p&&du?(exploded?-.60:1.36):3.46));
       if(depth<1||x<8||x>w-15||y<32||y>h-12)continue;
       const tx=clampValue(x+dir*145,65,w-113),ty=clampValue(y-19,83,h-70);
       path(c,[[x,y],[tx-dir*52,ty],[tx,ty]],null,'#d9edf9',1.1);
       c.beginPath();c.arc(x,y,3,0,7);c.fillStyle='white';c.fill();
       boxLabel(c,name,tx,ty,'#d9edf9')
     }
   }
   boxLabel(c,chosen.id+' · 仪器原理示意',w/2,h-89,colors[chosen.type]);return
 }
 if(lines&&mode!=='shell'&&w>610){
   const edge=block?U(chosen.section)+24:200;
   let last=h;
   for(const z of levels){
     const [px,py]=project(xyz(block?edge:-edge,z,5));
     const y=clampValue(py,95,h-79),xx=block?w-129:86;
     if(last-y<19)continue;
     last=y;
     const x0=block?px:project(xyz(-edge,z,5))[0];
     c.setLineDash([3,5]);path(c,[[x0,py],[xx,y]],null,'#93bdcc55');c.setLineDash([]);
     label(c,z+2030+' m',block?xx+3:xx-8,y,'#adc3d2',11,block?'left':'right');
   }
 }
 if(mode==='shell')return;
 const cut=Math.ceil(+by('cut').value*.51)*4;
 for(const d of devices){
   if(!visible[d.type]||(block?d.section!==chosen.section:Math.abs(U(d.section))>=cut))continue;
   const [x,y,z]=project(point3(d));if(z<0)continue;
   const col=colors[d.type],active=d===chosen;
   c.save();c.shadowColor=col;c.shadowBlur=active?16:6;
   c.fillStyle=col;c.strokeStyle='#0a2331';c.lineWidth=1.5;
   c.beginPath();c.arc(x,y,active?5.5:w<570?2.7:3.9,0,Math.PI*2);c.fill();c.stroke();c.restore();
   if(active){
    c.beginPath();c.arc(x,y,11,0,Math.PI*2);c.lineWidth=1.5;c.strokeStyle=col;c.stroke();
   }
   markers.push({device:d,x,y});
 }
 for(const {device:d,x,y} of markers){
   if(!block&&d!==chosen)continue;
   const side=block&&d.type!=='IP'?-1:1;
   const tx=clampValue(x+side*(block?108:73),49,w-95);
   let ty=clampValue(y+(block?d.type==='P'?9:0:-32),75,h-68);
   const color=colors[d.type];
   path(c,[[x+side*6,y],[tx-side*43,ty],[tx,ty]],null,color+'bb');
   if(d===chosen)boxLabel(c,d.id,tx,ty,color);
   else label(c,d.id,tx,ty-9,'#e3f1fb',12,'center')
 }
}
function boxLabel(c,str,x,y,col){
 c.font='600 12px system-ui';const width=c.measureText(str).width+26;
 c.fillStyle='#091522f5';c.strokeStyle=col;c.lineWidth=1;
 c.beginPath();c.roundRect(x-width/2,y-13,width,26,6);c.fill();c.stroke();
 label(c,str,x,y,col,12,'center');
}
let requested=false;
function redraw(){if(requested)return;requested=true;requestAnimationFrame(()=>{requested=false;drawArch()})}
function hitTest(e){
 const rect=view.getBoundingClientRect();
 return markers.map(m=>({...m,distance:Math.hypot(e.clientX-rect.left-m.x,e.clientY-rect.top-m.y)})).sort((a,b)=>a.distance-b.distance).find(m=>m.distance<(e.pointerType==='touch'?18:12));
}
const pointers=new Map();
let start=null,pinch=0;
view.oncontextmenu=e=>e.preventDefault();
view.onpointerdown=e=>{
 stopSpin();pointers.set(e.pointerId,[e.clientX,e.clientY]);view.setPointerCapture(e.pointerId);
 start={x:e.clientX,y:e.clientY,orbit,tilt,pan,shift:e.shiftKey||e.button===2};
 if(pointers.size===2){pinch=Math.hypot(...sub(...pointers.values()));start=null}
};
view.onpointermove=e=>{
 const tip=by('tip');tip.style.display='none';
 if(pointers.has(e.pointerId)){
   pointers.set(e.pointerId,[e.clientX,e.clientY]);
   if(mode==='slice')return;
   if(pointers.size===2){let next=Math.hypot(...sub(...pointers.values()));if(pinch) magnify(next/pinch);pinch=next;return}
   if(!start)return;
   const dx=e.clientX-start.x,dy=e.clientY-start.y;
   if(start.shift&&mode!=='hall')pan=[start.pan[0]+dx,start.pan[1]+dy];
   else{orbit=start.orbit+(walking?1:-1)*dx*.006;tilt=clampValue(start.tilt+dy*.005,walking?-1.25:-.75,1.3)}
   redraw();return;
 }
 const m=hitTest(e);view.style.cursor=m?'pointer':mode==='slice'?'default':'grab';
 if(m){tip.textContent=m.device.section.name+' · '+m.device.id+'　'+(m.device.type==='P'?'无记录':readAt(m.device.id,day));tip.style.display='block';
 tip.style.left=clampValue(m.x+12,2,view.clientWidth-tip.offsetWidth-2)+'px';tip.style.top=Math.max(0,m.y-45)+'px'}
};
view.onpointerup=e=>{
 if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<5){const hit=hitTest(e);if(hit)select(hit.device)}
 start=null;pointers.delete(e.pointerId)
};
view.onpointercancel=e=>{pointers.delete(e.pointerId);start=null};
view.onpointerleave=()=>by('tip').style.display='none';
function magnify(f){scale=clampValue(scale*f,.64,mode==='hall'?2.3:5);redraw()}
view.onwheel=e=>{if(mode!=='slice'){e.preventDefault();magnify(Math.exp(-e.deltaY*.0013))}};
by('more').onclick=()=>magnify(1.2);by('less').onclick=()=>magnify(1/1.2);
by('reset').onclick=()=>{if(walking)return moveTo(0);resetCamera();for(const k in visible)visible[k]=true;lines=true;changeMode(mode)};
by('expand').onclick=()=>{document.body.classList.toggle('wide');redraw()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!by('sheet').open){document.body.classList.remove('wide');redraw()}});
by('levels').onclick=()=>{lines=!lines;changeMode(mode)};
document.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{const key=b.dataset.kind;visible[key]=!visible[key];changeMode(mode)});
function changeMode(next){
 const was=mode;
 if(!engine)next='slice';
 if(mode!==next){resetCamera();leaveTour();stop()}
 mode=next;by('tip').style.display='none';
 for(const b of document.querySelectorAll('[data-mode]'))b.classList.toggle('on',b.dataset.mode===mode);
 for(const b of document.querySelectorAll('[data-kind]'))b.classList.toggle('off',!visible[b.dataset.kind]);
 by('orbit').disabled=mode==='slice';
 by('levels').classList.toggle('on',lines&&mode!=='field');by('levels').disabled=mode==='shell';by('levels').title=mode==='hall'?'部件标注':'高程参考线';
 for(const id of ['more','less'])by(id).disabled=mode==='slice';
 by('cutbox').hidden=!['shell','open'].includes(mode);
 document.querySelector('.legend').hidden=['shell','hall'].includes(mode);
 by('extent').textContent=by('cut').value+'%';
 by('render').textContent=mode==='slice'?'二维截面 · 布置示意':mode==='hall'?'廊道原理场景 · 仪器放大示意':'WebGL 3D　/　结构示意 · 测点透显';
 if(!engine)by('render').textContent='WebGL 2 不可用 · 二维示意';
 by('hint').textContent=mode==='slice'?'点击测点查看记录':mode==='hall'?'拖动环视 · 滚轮缩放':'拖动旋转 · 滚轮缩放 · 右键平移';
 by('locate').lastChild.textContent=mode==='block'?'全坝':'定位';
 const field=mode==='field';
 by('fieldTools').hidden=by('scaleBar').hidden=!field;
 by('context').hidden=field;
 if(field){
   by('render').textContent='Y 位移插值 · 正向假设沿模型 Z 轴';
   document.querySelector('.legend').hidden=true;
   by('levels').disabled=true;
   updateField()
 }
 showTour();
 if(field)by('levels').disabled=true;
 if(was!==mode){interval=null;plot()}
 drawArch()
}
by('cut').oninput=()=>{by('extent').textContent=by('cut').value+'%';if((+by('cut').value===0)!==(mode==='shell'))changeMode(+by('cut').value?'open':'shell');else redraw()};
by('locate').onclick=()=>{visible[chosen.type]=true;reveal();resetCamera();changeMode(mode==='block'?'open':'block')};
by('modes').onclick=e=>{
 const next=e.target.dataset.mode;if(!next)return;
 if(next==='shell')by('cut').value=0;
 if(next==='open')reveal();
 changeMode(next)
};
function reveal(){by('cut').value=Math.max(+by('cut').value||80,Math.ceil(Math.abs(chosen.section.t)*100)+3)}
new ResizeObserver(redraw).observe(view);

let orbitRun=null;
function stopSpin(){
  cancelAnimationFrame(orbitRun);orbitRun=null;
  by('orbit').setAttribute('aria-pressed','false');by('orbit').title='自动环视';
}
by('orbit').onclick=()=>{
 if(orbitRun!==null){stopSpin();return}
 let last=performance.now();
 by('orbit').setAttribute('aria-pressed','true');by('orbit').title='停止环视';
 function frame(now){
   const dt=Math.min(now-last,140);last=now;
   orbit+=dt*.00026;
   drawArch();orbitRun=requestAnimationFrame(frame)
 }
 orbitRun=requestAnimationFrame(frame)
};
by('gpu').addEventListener('webglcontextlost',e=>{e.preventDefault();stopSpin();engine=null;changeMode('slice');by('locate').disabled=true;for(const b of document.querySelectorAll('[data-mode]'))b.disabled=b.dataset.mode!=='slice'});
by('gpu').addEventListener('webglcontextrestored',()=>{engine=setup3D(by('gpu'));frameKey='';meshKey='';if(engine){by('locate').disabled=false;for(const b of document.querySelectorAll('[data-mode]'))b.disabled=false;reveal();changeMode('open')}});
