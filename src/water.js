// Isoline clipping on the cell-centred depth field. Ghost samples close the domain.
function waterMesh(frame){
 const {nx,ny,dx,z}=current,{D,t}=frame;
 let dst=new Float32Array(nx*ny*7*12),cursor=0;
 const put=(a,b=a)=>{for(let i=0;i<6;i++)dst[cursor++]=a[i];dst[cursor++]=1};
 function node(i,j){
  let k=clamp(j,0,ny-1)*nx+clamp(i,0,nx-1),l=k*3;
  return [clamp((i+.5)*dx,0,40),clamp((j+.5)*dx-12,-12,12),S*(D[l]+z[k])+.012,D[l],D[l+1],D[l+2]]
 }
 function edge(a,b){
  let s=clamp((a[3]-cut)/(a[3]-b[3]),0,1);
  let x=a[0]+(b[0]-a[0])*s,y=a[1]+(b[1]-a[1])*s;
  if(!t&&a[0]<X&&b[0]>X)x=X;
  return [x,y,Math.min(a[2],land(x,y)+.009),cut,a[4],a[5]]
 }
 function tri(a,b,c){put(a);put(b);put(c)}
 function clip(a,b,c){
  const i=a[3]>=cut,j=b[3]>=cut,k=c[3]>=cut;
  if(!i&&!j&&!k)return;
  if(i&&j&&k)return tri(a,b,c);
  if(!i&&j||i&&!j&&k)return clip(b,c,a);
  if(!i)return clip(c,a,b);
  const p=edge(a,c);
  if(j){let q=edge(b,c);tri(a,b,p);tri(b,q,p)}else tri(a,edge(a,b),p)
 }
 function wall(a,b){
  if(a[3]<cut&&b[3]<cut)return;
  if(a[3]<cut)a=edge(b,a);if(b[3]<cut)b=edge(a,b);
  let c=a.slice(),d=b.slice();c[2]-=S*a[3]+.075;d[2]-=S*b[3]+.075;tri(a,b,c);tri(c,b,d)
 }
 let prev=[];
 for(let j=-1;j<=ny;j++){
 let row=[];
 for(let i=-1;i<=nx;i++){
 let e=node(i,j);row.push(e);
 if(i<0||j<0)continue;
 let a=prev[i],b=prev[i+1],c=row[i];
 clip(a,b,e);clip(a,c,e);
 if(i===0)wall(a,c);if(i===nx)wall(b,e);
 if(j===0)wall(a,b);if(j===ny)wall(c,e);
 if(t===0&&a[0]<X&&b[0]>X)wall([X,a[1],...a.slice(2)],[X,c[1],...c.slice(2)])
 }
 prev=row}
 if(cursor>dst.length)throw Error('water buffer');
 return dst.subarray(0,cursor)
}
// R = earlier inundation, G = spray potential, B = surface elevation, A = wet.
function field(frame){
 const {nx,ny,frames,z}=current,n=nx*ny,D=frame.D,f=new Uint8Array(n*4);
 if(!current.recession){
 let prev=new Uint8Array(n);current.recession=frames.map(({D})=>{
 let r=new Uint8Array(n);for(let k=0;k<n;k++)r[k]=D[3*k]>=cut?255:Math.max(0,prev[k]-4);
 prev=r;return r
 })
 }
 let past=current.recession[Math.round(frame.t/DT)];
 for(let k=0;k<n;k++){
 let l=3*k,h=D[l],i=4*k;
 f[i]=past[k];
 if(h<cut)continue;
 let vel=Math.hypot(D[l+1],D[l+2]);
 let slope=Math.max(Math.abs(z[k]-z[k+1]||0),Math.abs(z[k]-z[k+nx]||0))/current.dx;
 let spray=clamp((vel-1.1)*.32,0,1)*clamp(.07+Math.max(0,.24-h)*3+slope*.92,0,1);
 f[i+1]=Math.round(255*spray);f[i+2]=clamp(Math.round(((z[k]+h)*S+1)*36),0,255);f[i+3]=255
 }
 return f
}
// Deterministic trails. Velocity and launch locations come from earlier frames.
function droplets(frame){
 let {nx,ny,dx,z,frames}=current,pts=[],k0=Math.round(frame.t/DT);
 for(let k=Math.max(0,k0-9);k<k0;k++){
 const D=frames[k].D;let r=k*70001+12;
 const rnd=()=>((r=(Math.imul(1664525,r)+1013904223)>>>0)/4294967296);
 for(let i=0;i<2100;i++){
 let j=Math.floor(rnd()*nx*ny),l=3*j,h=D[l],u=D[l+1],v=D[l+2];
 if(h<cut||h>1.55||u*u+v*v<4.4)continue;
 let slope=Math.abs((z[j+1]||0)-z[j])+Math.abs((z[j+nx]||0)-z[j]);
 if(rnd()>.16+slope/dx*.55+Math.max(0,.21-h)*2)continue;
 let dt=(k0-k-rnd())*DT,vz=.65+2.02*rnd();
 let x=(j%nx+rnd())*dx+dt*(u*.62+rnd()*1.4-.7),y=(Math.floor(j/nx)+rnd())*dx-12+dt*(v*.62+rnd()*2-1),p=S*(z[j]+h+dt*(vz-4.905*dt));
 if(x<0||x>40||y<-12||y>12||p<land(x,y))continue;
 let s=(.011+.022*rnd())*(1-dt);
 let a=[x-s,y,p],b=[x+s,y,p],c=[x,y+s,p+s],d=[x,y-s,p-1.8*s];
 for(let v of [a,b,c,a,b,d,a,c,d,b,c,d])pts.push(...v,.78,.95,1,9)
 }
 }
 return new Float32Array(pts)
}
