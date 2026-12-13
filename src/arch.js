const by=id=>document.getElementById(id);
const clampValue=(v,l,h)=>Math.max(l,Math.min(h,v));
const colors={PL:'#46f4d4',IP:'#ffc370',P:'#c1adff'};
const levels=[5,29,57,84,120];
const sections=[
  {id:1,name:'左坝肩',t:-.76,time:'T_LS'},
  {id:2,name:'左拱',t:-.48,time:'T_LA'},
  {id:0,name:'左基础',t:-.23,time:'T_LF'},
  {id:3,name:'拱冠',t:0,time:'T_CR'},
  {id:4,name:'右拱',t:.36,time:'T_RA'},
  {id:5,name:'右坝肩',t:.72,time:'T_RS'}
];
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
let mode='open',markers=[],lines=true;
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

const icons={
orbit:'M5 7C-1 10 2 17 12 17C22 17 25 10 18 7M5 7L1 7M5 7L4 11M14 4A3 3 0 1 1 8 4A3 3 0 1 1 14 4',
home:'M3 10 12 3 21 10V21H15V14H9V21H3Z',file:'M12 15V3M7 8L12 3 17 8M4 14V20H20V14',save:'M12 3V15M7 10L12 15 17 10M4 16V21H20V16',
target:'M12 2V7M12 17V22M2 12H7M17 12H22M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12',time:'M12 7V12L16 14M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12',point:'M18 10C18 15 12 21 12 21S6 15 6 10A6 6 0 1 1 18 10M10 10H14M12 8V12',review:'M3 13H7L10 5L14 19L17 11H21',expand:'M3 9V3H9M21 9V3H15M3 15V21H9M21 15V21H15',plus:'M4 12H20M12 4V20',minus:'M4 12H20',level:'M4 5H20M4 12H13M4 19H20M17 12H20'
};
document.querySelectorAll('[data-i]').forEach(i=>i.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i.dataset.i]+'"/></svg>');
