// Preview standard .splat records. Project each oriented Gaussian covariance
// onto an orthographic screen and composite elliptic footprints back to front.
let registeredCloud=[],cloud=[],cloudYaw=.92,cloudPitch=.46,cloudScale=1,cloudDrag;
function exampleCloud(){
  const points=[];
  function sample(x,y,z,size,color){
    points.push({x,y,z,axes:[[size,0,0],[0,size,0],[0,0,size]],color});
  }
  for(let j=-80;j<=80;j++){
    const y=j/10;
    for(let k=0;k<42;k++){
      const x=(42-k)*.035,z=k/10;
      sample(x,y,z,.086,Math.abs(j)<29?'#315065':'#b9c8c5');
      if(j%10===0)sample(x+.15,y,z,.11,'#98a5ab');
    }
    for(let i=-6;i<=6;i++)sample(i/10,y,4.2,.09,'#e2ded1');
    for(const z of [4.35,4.82,4.35+.47*Math.abs((j+80)%10-5)/5])sample(.54,y,z,.067,'#ff9a48');
    for(let i=16;i<65;i++)sample(-i/10,y,3.15+.04*Math.sin(j+i*.3),.1,'#359aaa');
  }
  return points;
}
function parseCloud(buffer){
  if(!buffer.byteLength||buffer.byteLength%32||buffer.byteLength>32*100000)throw Error('请选择 1 至 100000 个点的标准 .splat 文件。');
  const view=new DataView(buffer),items=[];
  let low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<buffer.byteLength;i+=32){
    const [x,y,z,sx,sy,sz]=Array.from({length:6},(_,j)=>view.getFloat32(i+4*j,true));
    if(![x,y,z,sx,sy,sz].every(Number.isFinite)||Math.min(sx,sy,sz)<=0)throw Error('位置或尺度无效。');
    const q=[28,29,30,31].map(offset=>view.getUint8(i+offset)-128),n=Math.hypot(...q);
    if(!n)throw Error('旋转四元数为空。');
    const [a,b,c,d]=q.map(t=>t/n);
    const axes=[[1-2*(c*c+d*d),2*(b*c+a*d),2*(b*d-a*c)],
      [2*(b*c-a*d),1-2*(b*b+d*d),2*(c*d+a*b)],
      [2*(b*d+a*c),2*(c*d-a*b),1-2*(b*b+c*c)]].map((v,j)=>v.map(t=>t*[sx,sy,sz][j]));
    const position=[x,y,z];
    position.forEach((v,j)=>{low[j]=Math.min(low[j],v);high[j]=Math.max(high[j],v);});
    const color='#'+[24,25,26,27].map(k=>view.getUint8(i+k).toString(16).padStart(2,'0')).join('');
    items.push({x,y,z,axes,color});
  }
  registeredCloud=items.map(p=>({...p}));
  const factor=16/Math.max(...high.map((v,j)=>v-low[j]),1e-6);
  for(const point of items){
    ['x','y','z'].forEach((key,j)=>point[key]=(point[key]-(low[j]+high[j])/2)*factor);
    point.z+=2;
    point.axes=point.axes.map(v=>v.map(t=>t*factor));
  }
  return items;
}
function drawCloud(){
  if(!cloud.length){
    cloud=exampleCloud();
    el('cloudStatus').textContent='程序生成的坝体样例 · '+cloud.length+' 个高斯点。支持最多 10 万点的本地文件。';
  }
  const target=prepareCanvas('cloud');
  renderEllipses(cloudCanvas, target, cloud, cloudYaw, cloudPitch,
    Math.min(target.w/19,target.h/12)*cloudScale,0,0,2);
}
function renderEllipses(target,{c,w,h},points,yaw,pitch,scale,cx,cy,cz){
  const a=Math.cos(yaw),b=Math.sin(yaw),s=Math.sin(pitch),t=Math.cos(pitch);
  const sx=target.width/w,sy=target.height/h;
  const depth=p=>t*(b*p.x+a*p.y)+s*p.z;
  points.sort((p,q)=>depth(p)-depth(q));
  for(const p of points){
    const x=w/2+scale*(a*(p.x-cx)-b*(p.y-cy)),y=h/2+scale*(s*(b*(p.x-cx)+a*(p.y-cy))-t*(p.z-cz));
    let xx=.18,yy=.18,xy=0;
    for(const [i,j,k] of p.axes){
      const u=scale*(a*i-b*j),v=scale*(s*(b*i+a*j)-t*k);
      xx+=u*u;yy+=v*v;xy+=u*v;
    }
    const diff=Math.hypot(xx-yy,2*xy);
    const rx=Math.min(2000,Math.sqrt((xx+yy+diff)/2)),ry=Math.sqrt(Math.max(.18,(xx+yy-diff)/2));
    if(x+3*rx<0||x-3*rx>w||y+3*rx<0||y-3*rx>h)continue;
    c.setTransform(sx,0,0,sy,0,0);
    c.translate(x,y);c.rotate(.5*Math.atan2(2*xy,xx-yy));c.scale(rx,Math.min(2000,ry));
    const gradient=c.createRadialGradient(0,0,0,0,0,3);
    const opacity=p.color.length===9?parseInt(p.color.slice(7),16):230;
    for(let n=0;n<=6;n++)gradient.addColorStop(n/6,p.color.slice(0,7)+Math.round(opacity*Math.exp(-n*n/8)).toString(16).padStart(2,'0'));
    c.fillStyle=gradient;c.fillRect(-3,-3,6,6);
  }
}
const cloudCanvas=el('cloud');
cloudCanvas.onpointerdown=e=>{cloudCanvas.setPointerCapture(e.pointerId);cloudDrag=[e.clientX,e.clientY];};
cloudCanvas.onpointermove=e=>{
  if(!cloudCanvas.hasPointerCapture(e.pointerId))return;
  cloudYaw+=(e.clientX-cloudDrag[0])*.01;cloudPitch+=(e.clientY-cloudDrag[1])*.01;
  cloudDrag=[e.clientX,e.clientY];drawCloud();
};
cloudCanvas.onwheel=e=>{e.preventDefault();cloudScale=Math.min(6,Math.max(.3,cloudScale*Math.exp(-e.deltaY*.002)));drawCloud();};
el('cloudFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    if(file.size>3200000)throw Error('预览限制为 10 万点。');
    cloud=parseCloud(await file.arrayBuffer());cloudScale=1;
    el('cloudLayer').hidden=true;
    el('applyCloud').disabled=!registeredCloud.some(p=>p.x>=0&&p.x<=40&&Math.abs(p.y)<=12&&p.z>=-2&&p.z<=25);
    el('cloudStatus').textContent=file.name+' · '+cloud.length+' 个高斯点'+(el('applyCloud').disabled?' · 原坐标在场景范围外':'');drawCloud();
  }catch(err){el('cloudStatus').textContent='沿用当前模型。'+err.message;}
  e.target.value='';
};
