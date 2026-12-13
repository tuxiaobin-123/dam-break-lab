// The station anchors use the same orthographic camera as v.glsl.
let cachedLand, cachedGate, closeView=true, drag, pending=false, lastDraw=0;
const soft=$('soft');
const pins=[4,0,-4].map((y,i)=>{
  const button=document.createElement('button');
  button.textContent=stations[i].name;
  button.onclick=()=>selectStation(i);
  $('pins').append(button);
  return {button,y};
});
function changeView(close){
  closeView=close;
  [yaw,tilt,zoom,cx,cy,cz]=close?[1.12,.59,1,14.6,0,3.3]:[.45,.69,1,20,0,2];
  $('near').classList.toggle('active',close);
  $('far').classList.toggle('active',!close);
  redraw();
}
function cameraBasis(w,h,rad){
  const scale=w/(2*rad),a=Math.cos(yaw),b=Math.sin(yaw),s=Math.sin(tilt),t=Math.cos(tilt);
  return [a*scale,-b*scale,b*s*scale,a*s*scale,-t*scale,b*t,a*t,s];
}
function placePins(w,h,basis){
  const [a,b,c,d,e]=basis;
  pins.forEach(({button,y},i)=>{
    const x=w/2+(14-cx)*a+(y-cy)*b;
    const v=h/2+(14-cx)*c+(y-cy)*d+((y?6:4.9)-cz)*e;
    button.hidden=x<16||x>w-16||v<36||v>h;
    button.style.left=x+'px';
    button.style.top=(v-17-(i===1&&!closeView?35:0))+'px';
    button.classList.toggle('active',stationIndex===i);
  });
}
// CPU depth buffer for browsers without WebGL 2. It draws the same triangle meshes.
function software(w,h,rad){
  soft.width=w;soft.height=h;
  const ctx=soft.getContext('2d'),image=ctx.createImageData(w,h),pixels=image.data;
  const depth=new Float32Array(w*h).fill(-Infinity);
  const [a,b,c,d,e,f,g,k]=cameraBasis(w,h,rad);
  const night=skyHour>18,climate=$('climate').selectedIndex;
  const haze=[0,.42,.13,.21][climate],light=(night?.38:1)*(climate===2?.8:1);
  const vx=[],vy=[],vz=[];
  function paint(arr,isWater=false){
    for(let start=0;start<arr.length;start+=21){
      for(let j=0;j<3;j++){
        const off=start+7*j,x=arr[off]-cx,y=arr[off+1]-cy,z=arr[off+2]-cz;
        vx[j]=w/2+a*x+b*y;vy[j]=h/2+c*x+d*y+e*z;vz[j]=f*x+g*y+k*z;
      }
      const low=Math.max(0,Math.ceil(Math.min(vx[0],vx[1],vx[2]))),high=Math.min(w-1,Math.floor(Math.max(vx[0],vx[1],vx[2])));
      if(high<low)continue;
      const first=Math.max(0,Math.ceil(Math.min(vy[0],vy[1],vy[2]))),end=Math.min(h-1,Math.floor(Math.max(vy[0],vy[1],vy[2])));
      if(end<first)continue;
      const u=vx[1]-vx[0],v=vy[1]-vy[0],p=vx[2]-vx[0],q=vy[2]-vy[0],det=u*q-v*p;
      if(Math.abs(det)<.001)continue;
      const z=arr[start+2],type=arr[start+6];
      const dx=arr[start+7]-arr[start],dy=arr[start+8]-arr[start+1],dz=arr[start+9]-z;
      const ex=arr[start+14]-arr[start],ey=arr[start+15]-arr[start+1],ez=arr[start+16]-z;
      const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex;
      const lambert=Math.abs(-.5*nx+.23*ny+.82*nz)/(Math.hypot(nx,ny,nz)||1);
      let r=255*arr[start+3],green=255*arr[start+4],blue=255*arr[start+5];
      if(type===6)[r,green,blue]=z<1.3?[203,176,135]:z<4.6?[105,141,71]:z<6.6?[120,125,114]:[237,245,248];
      if(isWater){
        const ratio=Math.min(1,arr[start+3]/1.5);
        r=99-88*ratio;green=211-102*ratio;blue=208-65*ratio;
      }
      const shade=(type===5||type===8)?1.3:light*(.55+.58*lambert);
      for(let y=first;y<=end;y++)for(let x=low;x<=high;x++){
        const m=((x-vx[0])*q-(y-vy[0])*p)/det,n=((y-vy[0])*u-(x-vx[0])*v)/det;
        if(m<0||n<0||m+n>1)continue;
        const dep=vz[0]+m*(vz[1]-vz[0])+n*(vz[2]-vz[0]),i=y*w+x;
        if(dep<=depth[i])continue;
        depth[i]=dep;
        const mist=haze*clamp(.85-dep/20,0,1);
        pixels[4*i]=r*shade*(1-mist)+147*mist;
        pixels[4*i+1]=green*shade*(1-mist)+177*mist;
        pixels[4*i+2]=blue*shade*(1-mist)+187*mist;
        pixels[4*i+3]=255;
      }
    }
  }
  paint(cachedLand);if(!idx)paint(cachedGate);paint(waterMesh(current.frames[idx]),true);
  ctx.putImageData(image,0,0);
  if(climate===3){
    ctx.strokeStyle='#d8f4ff55';ctx.beginPath();
    for(let i=0;i<380;i++){const x=(i*137.53)%w,y=(i*71.3+clock*180)%h;ctx.moveTo(x,y);ctx.lineTo(x-2,y+10);}
    ctx.stroke();
  }
}
let overlayKey='';
$('applyCloud').onclick=()=>{
  overlayKey='';$('cloudLayer').hidden=false;$('sheet').close();redraw();
};
$('hideCloud').onclick=()=>{$('cloudLayer').hidden=true;$('sheet').close();};
function draw(){
  pending=false;
  if(!current)return;
  const target=program?canvas:soft,w=target.clientWidth,h=target.clientHeight;
  if(!w||!h)return;
  const rad=(closeView?Math.max(8.7,6.3*w/h):Math.max(24,16*w/h))/zoom;
  const pixelRatio=program?Math.min(1.5,devicePixelRatio):Math.min(1,940/w);
  const width=Math.round(w*pixelRatio),height=Math.round(h*pixelRatio);
  if(program){
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    renderScene(current.frames[idx],width,height,rad,0);
  }else software(width,height,rad);
  const overlay=$('cloudLayer');
  const key=[w,h,yaw,tilt,rad,cx,cy,cz].join('/');
  if(!overlay.hidden&&key!==overlayKey){
    renderEllipses(overlay,prepareCanvas('cloudLayer'),registeredCloud,yaw,tilt,w/(2*rad),cx,cy,cz);
    overlayKey=key;
  }
  placePins(w,h,cameraBasis(w,h,rad));
}
function redraw(){if(!pending){pending=true;requestAnimationFrame(draw);}}
function showTime(i){
  idx=i;
  $('study').textContent=playing?'暂停 · '+(idx*.05).toFixed(2)+' s':idx?'恢复坝体 · '+(idx*.05).toFixed(2)+' s':'模拟移坝 ▶';
  redraw();
}
function tick(now){
  const dt=Math.min(100,now-last);last=now;
  if(playing){
    position+=dt*.012;
    if(position>=120){playing=false;position=120;}
    if(Math.floor(position)!==idx)showTime(Math.floor(position));
  }
  if($('climate').selectedIndex===3&&now-lastDraw>(program?50:190)){lastDraw=now;clock=now/1000;redraw();}
  requestAnimationFrame(tick);
}
$('study').onclick=()=>{
  if(playing){playing=false;showTime(idx);}
  else if(idx){showTime(0);changeView(true);}
  else{changeView(false);position=0;playing=true;showTime(0);}
};
$('near').onclick=()=>changeView(true);
$('far').onclick=()=>changeView(false);
$('night').onclick=()=>{skyHour=skyHour<18?20:9.5;$('night').textContent=skyHour>18?'日景':'夜景';redraw();};
$('climate').onchange=redraw;
for(const target of [canvas,soft]){
  target.onpointerdown=e=>{target.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];};
  target.onpointermove=e=>{
    if(!drag||!target.hasPointerCapture(e.pointerId))return;
    yaw+=(e.clientX-drag[0])*.007;tilt=clamp(tilt+(e.clientY-drag[1])*.006,.16,1.55);
    drag=[e.clientX,e.clientY];redraw();
  };
  target.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.55,3);redraw();};
}
window.addEventListener('resize',redraw);
$('study').disabled=true;
function ready(data){
  current=data;idx=0;
  if(gl)try{setup();}catch(error){program=null;console.warn(error);}
  if(!program){build();cachedLand=new Float32Array(base);base=[];cachedGate=gateMesh();canvas.hidden=true;soft.hidden=false;}
  $('engine').textContent=program?'WebGL 2':'软件三维';
  $('loading').hidden=true;$('study').disabled=false;
  const discharge=data.frames.map(frame=>{
    let flow=0;
    for(let row=0;row<data.ny;row++){
      const i=3*(row*data.nx+26/data.dx);
      flow+=(frame.D[i-3]*frame.D[i-2]+frame.D[i]*frame.D[i+1])*.5*data.dx;
    }
    return flow;
  });
  setFlow(discharge,i=>{playing=false;changeView(false);showTime(i);});
  changeView(true);requestAnimationFrame(tick);
}
try{
  const url=URL.createObjectURL(new Blob([source,'\npostMessage(simulate());'],{type:'text/javascript'}));
  const worker=new Worker(url);
  worker.onmessage=e=>{worker.terminate();URL.revokeObjectURL(url);ready(e.data);};
  worker.onerror=()=>{worker.terminate();URL.revokeObjectURL(url);ready(simulate());};
}catch{setTimeout(()=>ready(simulate()),10);}
startBasin(source);
