// Local coordinates are for teaching. The section follows a parametric arch,
// with an independent plan curvature and vertical overhang.
const by=id=>document.getElementById(id);
const clampValue=(v,l,h)=>Math.max(l,Math.min(h,v));
const colors={PL:'#69ffe0',IP:'#ffc370',P:'#c1adff'};
const levels=[5,29,57,84,120];
const sections=[
  {id:1,name:'左坝肩',t:-.76,time:'T_LS'},
  {id:2,name:'左拱',t:-.48,time:'T_LA'},
  {id:0,name:'左基础',t:-.23,time:'T_LF'},
  {id:3,name:'拱冠',t:0,time:'T_CR'},
  {id:4,name:'右拱',t:.36,time:'T_RA'},
  {id:5,name:'右坝肩',t:.72,time:'T_RS'}
];
function arch(t,z,layer=0){
  const h=clampValue(z/155,0,1);
  const radius=185+24*h;
  const angle=t*(.69+.33*h);
  const width=(8+37*(1-h)**1.32)*1.32;
  return [(radius-layer*width)*Math.sin(angle),
    (radius*(1-Math.cos(angle))-66)+layer*width*Math.cos(angle)+13*(1-h)**2,z];
}
function surface(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(2,devicePixelRatio);
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  const ctx=canvas.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
  return {ctx,w,h};
}
function label(c,s,x,y,color,size=12,align='left'){
  c.font='500 '+size+'px system-ui, sans-serif';c.textAlign=align;c.textBaseline='middle';
  c.fillStyle=color;c.fillText(s,x,y);
}
function path(c,points,fill,stroke,width=1){
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
  if(fill){c.closePath();c.fillStyle=fill;c.fill();}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
}
let yaw=-.18,pitch=.28,zoom=1,mode='open',markers=[],lines=true;
const visible={PL:true,IP:true,P:true};
const view=by('dam');
function backdrop(c,w,h){
  c.lineWidth=1;
  for(let j=0;j<h;j+=26)for(let i=0;i<w;i+=26){
    c.fillStyle='#adf5ff15';c.fillRect(i,j,1.25,1.25);
  }
}
function mark(c,device,x,y,small){
  const selected=device.id===chosen.id,color=colors[device.type],r=selected?6:small?3:4.1;
  c.save();
  if(selected){c.beginPath();c.arc(x,y,13,0,Math.PI*2);c.fillStyle=color+'35';c.fill();c.lineWidth=1.2;c.strokeStyle=color;c.stroke();}
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  c.lineWidth=1.6;c.strokeStyle='#122f3e';c.stroke();
  markers.push({x,y,device});c.restore();
}
function drawArch(){
  const {ctx:c,w,h}=surface(view);
  markers=[];backdrop(c,w,h);
  if(mode==='slice'){drawSection(c,w,h);return;}
  const a=Math.cos(yaw),b=Math.sin(yaw),s=Math.sin(pitch),k=Math.cos(pitch);
  const scale=Math.min((w-(w>650?112:20))/372,(h-42)/(202*k+Math.abs(s)*(114+250*Math.abs(b))))*zoom;
  const project=([x,y,z])=>{
    const depth=x*b+(y+16)*a;
    return [w*.5+(x*a-(y+16)*b)*scale,h*.51+((64-z)*k+depth*s)*scale,depth*k+(z-64)*s];
  };
  const queue=[];
  function face(pts,fill,stroke,order=0,thick=.6){
    const p=pts.map(project);
    queue.push({p,fill,stroke,depth:p.reduce((t,q)=>t+q[2],0)/p.length+order,thick});
  }
  const base=[[-180,-63,-32],[180,-63,-32],[180,107,-32],[-180,107,-32]];
  const roof=base.map(([x,y])=>[x,y,-12]);
  for(let i=0;i<4;i++){const j=(i+1)%4;face([roof[i],roof[j],base[j],base[i]],i===2?'#35505e':'#213844','#627988',-400);}
  face(roof,'#415e69','#8ea3a8',-390);
  for(let i=0;i<3;i++)path(c,[project([-180,107,-18-i*4]),project([180,107,-18-i*4])],null,'#9ebac24d');
  // Deterministic rock faces around both abutments.
  for(const side of [-1,1]){
    const node=(u,v)=>{
      const n=Math.sin(53*u+137*v)*Math.cos(3*u-5*v);
      return [side*(116+u*12+2*n),-40+v*17,Math.max(-11,109*(u/6)**1.6*(1-v/12)+n*12-7)];
    };
    for(let u=0;u<6;u++)for(let v=0;v<8;v++){
      const p=[node(u,v),node(u+1,v),node(u+1,v+1),node(u,v+1)];
      const j=Math.round(31+9*Math.cos(u+v*12));
      face([p[0],p[1],p[2]],'hsl(197 19% '+j+'%)',null,-90);
      face([p[0],p[2],p[3]],'hsl(196 18% '+(j+6)+'%)',null,-90);
    }
  }
  const cut=mode==='shell'?0:+by('cut').value/100;
  const n=40;
  for(let i=0;i<n;i++){
    const l=2*i/n-1,r=2*(i+1)/n-1,t=(l+r)/2;
    const opened=Math.abs(t)<cut;
    const z0=-7;
    const local=(t,z)=>arch(t,z,opened?-.46:.5);
    for(let j=0;j<12;j++){
      const z=z0+(155-z0)*j/12,next=z+(155-z0)/12;
      const light=Math.round((opened?26:60)+6*Math.cos(4*t+yaw)+5*j/12+2*Math.sin(i*17+j));
      face([local(l,z),local(r,z),local(r,next),local(l,next)],
        'hsl('+(opened?199:197)+' '+(opened?31:14)+'% '+light+'%)',opened?'#547381':'#a2b4b8',0,.4);
    }
    const leftEdge=i===0||(!opened&&Math.abs(t-2/n)<cut);
    const rightEdge=i===n-1||(!opened&&Math.abs(t+2/n)<cut);
    for(const bound of [leftEdge?l:null,rightEdge?r:null]){
      if(bound===null)continue;
      for(let z=-5;z<155;z+=10){
        face([arch(bound,z,-.5),arch(bound,z,.5),arch(bound,z+10,.5),arch(bound,z+10,-.5)],'#6d8994','#b7cbd0',.3);
      }
    }
    face([arch(l,155,-.5),arch(r,155,-.5),arch(r,155,.5),arch(l,155,.5)],'#cddbd9','#e7eadd',4);
    for(const lane of [-.43,.43]){
      face([arch(l,155,lane),arch(r,155,lane),arch(r,157,lane),arch(l,157,lane)],'#8098a2','#ebf5ec',6,.65);
    }
    if(i%4===1)face([arch(l,155,.39),arch(l,161,.39)],null,'#ffcf80',9,1.7);
    if(opened){
      for(const z of levels){
        const strip=(layer,low,high,tint,order)=>face([arch(l,low,layer),arch(r,low,layer),arch(r,high,layer),arch(l,high,layer)],tint,null,order);
        strip(-.39,z-3,z+5,'#071920',1);
        face([arch(l,z-3,-.4),arch(r,z-3,-.4),arch(r,z-3,.15),arch(l,z-3,.15)],'#718993','#99adb0',1);
        strip(.15,z-4,z-2,'#8aa8b0',1);
        face([arch(l,z,.14),arch(r,z,.14)],null,'#a5c9cb',2,.8);
        if(i%2===0)face([arch(l,z-3,.14),arch(l,z,.14)],null,'#a5c9cb',2,.8);
        if(i%3===0)face([arch(l,z+3,-.31),arch(l+.015,z+3,-.31)],null,'#ffd596',4,2);
      }
    }
  }
  queue.sort((u,v)=>u.depth-v.depth);
  for(const item of queue)path(c,item.p,item.fill,item.stroke,item.thick);
  if(lines){
    const right=w>620;
    for(const z of levels){
      const [x,y]=project(arch(.99,z,.45));
      if(right&&x<w-35){
        c.setLineDash([2,4]);path(c,[[x,y],[w-51,y]],null,'#a5c9d577');c.setLineDash([]);
        label(c,String(z+2030),w-7,y,'#bed7e3',11,'right');
      }
    }
    if(right)label(c,'高程 m',w-7,15,'#89afc3',11,'right');
  }
  for(const section of sections){
    const t=section.t;
    const open=Math.abs(t)<cut;
    if(!open)continue;
    const point=z=>project(arch(t,z,-.08));
    const upper=point(146),lower=point(-16);
    path(c,[lower,upper],null,'#0a1c28',Math.max(4,7*scale));
    path(c,[lower,point(25)],null,'#ffb660',1.6);
    path(c,[point(25),upper],null,'#54d9c6',1.6);
    path(c,[[upper[0]-4,upper[1]], [upper[0]+4,upper[1]]],null,'#f6f0da',3);
    if(w>625)label(c,section.name,upper[0],upper[1]-22,section===chosen.section?'#91ffe8':'#c1dae3',11,'center');
  }
  for(const d of devices){
    if(!visible[d.type]||Math.abs(d.section.t)>=cut)continue;
    const p=project(arch(d.section.t,d.z,d.type==='P'?.24:-.08));
    mark(c,d,p[0],p[1],w<540);
  }
  const hit=markers.find(m=>m.device===chosen);
  if(hit){
    const x=clampValue(hit.x+18,5,w-77),y=clampValue(hit.y-29,3,h-28);
    c.fillStyle='#0a1a26f5';c.strokeStyle=colors[chosen.type];
    c.beginPath();c.roundRect(x,y,64,23,5);c.fill();c.stroke();
    label(c,chosen.id,x+32,y+11,colors[chosen.type],12,'center');
  }
  if(lines&&w<=620&&mode==='open'){
    for(const z of levels){
      const [px,py]=project(arch(0,z,.14));
      path(c,[[px+7,py],[w-36,py]],null,'#adcdda55');
      c.fillStyle='#0b2030eb';c.fillRect(w-36,py-7,35,14);
      label(c,String(z+2030),w-6,py,'#cbdfeb',10,'right');
    }
    label(c,'高程 m',w-6,14,'#abc9da',10,'right');
  }
  const caption=mode==='shell'?'下游坝面 · 拖动查看拱形':'浅灰为坝壳 · 深色为剖开区域';
  label(c,caption,14,h-11,'#aed0dd',11);
}
function drawSection(c,w,h){
  const section=chosen.section;
  const wide=w>550;
  const scale=Math.min((h-40)/190,w/215),middle=w*.46;
  const y=z=>h-12-(z+24)*scale;
  const x=t=>middle+t*scale*1.82;
  const wall=z=>x(8+37*(1-z/155)**1.32);
  const crest=y(155),foot=y(0);
  path(c,[[x(-60),y(136)],[x(0),y(136)],[x(0),foot],[x(-60),foot]],'#155472');
  for(let i=0;i<7;i++)path(c,[[x(-54),y(131-i*3)],[x(0),y(131-i*3)]],null,'#80e7f344',.8);
  label(c,'上游 · 示意水面',x(-25),y(144),'#8ad7f8',12,'center');
  label(c,'下游',wall(126)+30,y(144),'#b7ccda',12,'center');
  const area=[[x(0),crest],[x(0),foot]];
  for(let i=0;i<=31;i++)area.push([wall(i*5),y(i*5)]);
  path(c,area,'#708d9f','#c8dfe6');
  c.save();c.clip();
  for(let i=-h;i<w+h;i+=9)path(c,[[i,0],[i-h,h]],null,'#acc5d263',1);
  c.restore();
  path(c,[[x(-60),foot],[x(70),foot],[x(70),y(-24)],[x(-60),y(-24)]],'#3f5361','#7194a4');
  for(let i=-56;i<70;i+=8)path(c,[[x(i),foot],[x(i-6),y(-24)]],null,'#748792');
  const pl=x(3.3),ip=x(9.1);
  c.fillStyle='#081a26';c.fillRect(pl-3,crest+3,6,foot-crest);c.fillRect(ip-3,y(61),6,y(-17)-y(61));
  for(const z of levels){
    const start=x(1.3),end=wall(z)-2,cy=y(z);
    c.fillStyle='#0a1e2e';c.strokeStyle='#bcd7dd';c.beginPath();c.roundRect(start,cy-6,end-start,11,3);c.fill();c.stroke();
    path(c,[[start,cy+3],[end,cy+3]],null,'#ffdb94',1.5);
    if(lines&&w<=510){
      path(c,[[start,cy],[36,cy]],null,'#84a8be75');
      label(c,String(z+2030),6,cy,'#cae5f2',10);
    }
    if(lines&&w>510){
      path(c,[[end,cy],[w-59,cy]],null,'#84a8be75');
      label(c,String(z+2030)+' m',w-8,cy,'#bad6e2',11,'right');
    }
  }
  path(c,[[pl,crest+4],[pl,y(24)]],null,colors.PL,1.5);
  path(c,[[ip,y(-19)],[ip,y(54)]],null,colors.IP,1.7);
  c.fillStyle=colors.IP;c.fillRect(ip-5,y(-19),10,4);
  c.fillStyle=colors.PL;c.fillRect(pl-5,crest+2,10,3);
  // Tensioning and fixation are shown separately from the measurement stations.
  path(c,[[pl-4,y(24)],[pl+4,y(24)],[pl+4,y(18)],[pl,y(16)],[pl-4,y(18)]],colors.PL,'#062635');
  c.fillStyle='#163e54';c.fillRect(ip-8,y(55),16,8);
  c.fillStyle=colors.IP;c.fillRect(ip-6,y(55)-1,12,4);
  const selected=devices.filter(d=>d.section===section&&visible[d.type]);
  for(const left of [true,false]){
    const group=selected.filter(d=>(d.type==='PL')===left).sort((a,b)=>b.z-a.z);
    let nextY=h-14;
    for(const d of group.reverse()){
      const px=left?pl:d.type==='IP'?ip:wall(d.z)-6;
      const py=y(d.z),ty=Math.min(py,nextY);
      nextY=ty-19;
      const tx=left?Math.max(54,x(-21)):Math.min(w-65,x(48));
      const shift=left?-1:1;
      path(c,[[px,py],[px+(tx-px)*.36,py],[tx-8*shift,ty],[tx,ty]],null,colors[d.type]+'b3');
      c.fillStyle='#0c2131ed';c.fillRect(left?tx-54:tx+2,ty-8,52,16);
      label(c,d.id,tx+shift*6,ty,colors[d.type],11,left?'right':'left');
      mark(c,d,px,py,false);
    }
  }
  if(!wide&&lines&&w<=510)label(c,'高程 m',5,16,'#a5c3d3',11);
  if(wide){
    label(c,section.name+' · 示意剖面',17,18,'#e1f2ff',14);
    label(c,'廊道及孔位为示意',w-15,18,'#a5c3d3',12,'right');
    label(c,'基岩',w-24,y(-14),'#d7e4ed',12,'right');
  }
  if(wide){
    const base=wall(84),ty=y(84)-18;
    path(c,[[base-10,y(84)],[base+7,ty],[base+22,ty]],null,'#dbedfeaa');
    label(c,'观测廊道',base+27,ty,'#dcedfa',11);
  }
  if(x(-60)>169){
    for(const [index,kind] of ['PL','IP'].entries()){
      const top=44+index*(h-48)/2,bottom=top+(h-48)/2-12;
      const u=48,v=top+42,q=bottom-17,g=(v+q)/2,color=colors[kind];
      c.fillStyle='#081924cc';c.strokeStyle=chosen.type===kind?color+'99':'#2e4b5a';
      c.beginPath();c.roundRect(15,top,143,bottom-top,8);c.fill();c.stroke();
      label(c,index?'IP   倒垂线':'PL   正垂线',29,top+17,color,12);
      path(c,[[u,v],[u,q]],null,color,1.5);
      const anchor=index?q:v,tension=index?v:q;
      c.fillStyle='#8ba3b1';c.fillRect(u-15,anchor-3,30,6);
      c.fillStyle=color;c.fillRect(u-3,anchor-5,6,10);
      if(index){
        c.fillStyle='#276c89';c.fillRect(u-17,tension,34,9);
        path(c,[[u-18,tension-6],[u-18,tension+10],[u+18,tension+10],[u+18,tension-6]],null,'#adc5cf',1.4);
        c.fillStyle=color;c.fillRect(u-11,tension-4,22,7);
      }else path(c,[[u-7,q-7],[u+7,q-7],[u+7,q+4],[u,q+8],[u-7,q+4]],color);
      for(const side of [-1,1]){
        c.fillStyle='#a4c0d1';c.fillRect(u+side*10-4,g-7,8,14);
      }
      path(c,[[u-7,g],[u+7,g]],null,'#ffcb93',2);
      for(const [ty,caption] of [[v,index?'浮体与浮槽':'上端固定'],[g,'测读装置'],[q,index?'深部锚固':'悬挂重锤']])
        label(c,caption,u+31,ty,'#c4d9e6',11);
    }
  }
}

let press;
function hitTest(e){
  const box=view.getBoundingClientRect();
  const list=markers.map(m=>({...m,distance:Math.hypot(e.clientX-box.left-m.x,e.clientY-box.top-m.y)}));
  return list.sort((a,b)=>a.distance-b.distance).find(m=>m.distance<15);
}
view.onpointerdown=e=>{press={x:e.clientX,y:e.clientY,yaw,pitch};view.setPointerCapture(e.pointerId);};
view.onpointermove=e=>{
  const tip=by('tip');tip.style.display='none';
  if(press&&view.hasPointerCapture(e.pointerId)){
    if(mode==='slice')return;
    yaw=clampValue(press.yaw+(e.clientX-press.x)*.006,-1.08,1.08);
    pitch=clampValue(press.pitch+(e.clientY-press.y)*.005,-.04,1.19);
    drawArch();return;
  }
  const hit=hitTest(e);
  view.style.cursor=hit?'pointer':mode==='slice'?'default':'grab';
  if(hit){
    tip.style.display='block';tip.textContent=hit.device.section.name+' · '+hit.device.id+'  '+(hit.device.type==='P'?'无记录':readAt(hit.device.id,day));
    tip.style.left=clampValue(hit.x+11,2,view.clientWidth-tip.offsetWidth-3)+'px';
    tip.style.top=Math.max(0,hit.y-41)+'px';
  }
};
view.onpointerup=e=>{
  if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<6){
    const hit=hitTest(e);if(hit)select(hit.device);
  }
  press=null;
};
view.onpointercancel=()=>press=null;
view.onpointerleave=()=>by('tip').style.display='none';
function magnify(factor){zoom=clampValue(zoom*factor,.72,2.7);drawArch();}
view.onwheel=e=>{if(mode!=='slice'){e.preventDefault();magnify(Math.exp(-e.deltaY*.001));}};
by('more').onclick=()=>magnify(1.2);
by('less').onclick=()=>magnify(1/1.2);
by('reset').onclick=()=>{
  yaw=-.18;pitch=.28;zoom=1;lines=true;
  for(const key in visible)visible[key]=true;
  by('cut').value=78;changeMode('open');
};
by('levels').onclick=()=>{lines=!lines;changeMode(mode);};
document.querySelectorAll('[data-kind]').forEach(btn=>btn.onclick=()=>{
  const key=btn.dataset.kind;visible[key]=!visible[key];changeMode(mode);
});
function changeMode(next){
  mode=next;by('tip').style.display='none';
  for(const b of document.querySelectorAll('[data-mode]'))b.classList.toggle('on',b.dataset.mode===mode);
  for(const b of document.querySelectorAll('[data-kind]'))b.classList.toggle('off',!visible[b.dataset.kind]);
  by('levels').classList.toggle('off',!lines);
  for(const id of ['less','more','cut'])by(id).disabled=mode==='slice';
  by('hint').textContent=mode==='slice'?'厚度放大示意 · 点击测点':'拖动旋转 · 滚轮缩放';
  by('extent').textContent=mode==='slice'?'单段':mode==='shell'?'0%':by('cut').value+'%';
  by('locate').textContent=mode==='slice'?'返回内部透视':'查看所在剖面';
  drawArch();
}
by('cut').oninput=()=>changeMode(+by('cut').value?'open':'shell');
by('locate').onclick=()=>{visible[chosen.type]=true;reveal();changeMode(mode==='slice'?'open':'slice');};
by('modes').onclick=e=>{
  if(!e.target.dataset.mode)return;
  if(e.target.dataset.mode==='open'&&!+by('cut').value)by('cut').value=78;
  if(e.target.dataset.mode==='shell')by('cut').value=0;
  changeMode(e.target.dataset.mode);
};
function reveal(){
  by('cut').value=Math.max(+by('cut').value||78,Math.ceil(Math.abs(chosen.section.t)*100)+3);
}
