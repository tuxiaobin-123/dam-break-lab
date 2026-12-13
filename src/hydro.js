// Two-dimensional, unsplit finite volumes on a square grid. Reflecting walls.
const X=14,G=9.81,K=120,T=6,DT=T/K,cut=.012,S=1.18;
const clamp=(a,b,c)=>Math.max(b,Math.min(c,a)),sq=x=>x*x;
function terrain(x,y,island=true){
 const {sin,cos,exp,abs,max,pow}=Math;
 const u=x-X,w=clamp(u*.27,0,1),r=clamp((-u-1)*.29,0,1);
 const axis=w*(1.42*sin(u*.34)+.73*sin(.78*u))+r*.62*sin(x*.46);
 const half=3.36+1.85*r+w*(.78+1.34*sin((u-6)*.34)+.43*sin(u*.75));
 const dist=abs(y-axis)-half;
 const ridge=.6+.18*cos(x*.67+y*.42)+.17*sin(y*1.22-x*.28)+.12*cos(x*1.54+y*.37)+.05*sin(x*3.5-y*1.27)+.028*sin(x*6+y*4);
 const hills=max(0,dist);
 const bed=.31-.025*max(0,u)+.045*sin(x*1.7+y)*cos(y*2.7-x*.3)+.022*sin(5*y-x)+.12*w*(sin(x*.84+y*1.6)+1);
 let z=bed+pow(hills,1.16)*(y<0?.45:.15)*(.38+ridge)+max(0,dist+1.5)*.12;
 z=max(z,bed+Math.min(3.03,max(0,dist+.6)*1.63)*clamp(1-u*.44,0,1));
 z=max(z,3.69*clamp((abs(y)-3.22)*3.6,0,1)*clamp((4-abs(u))*.38,0,1));
 if(island)z+=2.44*exp(-sq((u-11.4)/2.32)-sq((y+.83+.31*(u-11.4))/1.37));
 z+=1.58*exp(-sq((u-18.9)/1.46)-sq((y-1.85)/1.16));
 return z<3.5?z:3.5+(z-3.5)*.69
}
function simulate(res=4,level=2.65,island=true,test='',progress=null){
 const nx=40*res,ny=24*res,n=nx*ny,dx=1/res;
 const alloc=()=>new Float64Array(n),h=alloc(),a=alloc(),b=alloc(),z=alloc(),u=alloc(),v=alloc(),dh=alloc(),da=alloc(),db=alloc();
 const frames=[];let time=0,steps=0,min=1e5,drift=0,V=0,peak=0,maximum=0,lat=0;
 for(let i=0;i<n;i++){
 let x=(i%nx+.5)*dx,y=(Math.floor(i/nx)+.5)*dx-12;
 z[i]=test==='flat'?0:terrain(x,y,island);
 h[i]=x<X||test==='still'?Math.max(0,level-z[i]):0;
 V+=h[i]*dx*dx
 }
 // Hydrostatic reconstruction with Rusanov flux. The common cell pressure
 // cancels between opposite faces. Normal momentum retains bed corrections.
 function flux(i,j,M,L,dm,dl){
 if(h[i]===0&&h[j]===0)return;
 let s=Math.max(z[i],z[j]),p=Math.max(0,h[i]+z[i]-s),q=Math.max(0,h[j]+z[j]-s);
 if(p===0&&q===0)return;
 let U=M[i],W=M[j],c=Math.max(Math.abs(U)+Math.sqrt(G*p),Math.abs(W)+Math.sqrt(G*q));
 let F=.5*(p*U+q*W-c*(q-p)),R=.5*(p*U*U+q*W*W-c*(q*W-p*U)),B=.25*G*(q*q-p*p),A=.5*(p*U*L[i]+q*W*L[j]-c*(q*L[j]-p*L[i]));
 dh[i]-=F;dh[j]+=F;dm[i]-=R+B;dm[j]+=R-B;dl[i]-=A;dl[j]+=A;
 }
 for(let k=0;k<=K;k++){
 let target=DT*k;
 while(time<target-1e-12){
 let rate=.001;
 for(let i=0;i<n;i++){
 let inv=h[i]>1e-7?1/h[i]:0;u[i]=a[i]*inv;v[i]=b[i]*inv;
 rate=Math.max(rate,Math.abs(u[i])+Math.abs(v[i])+2*Math.sqrt(G*h[i]))
 }
 let dt=Math.min(.35*dx/rate,target-time);
 dh.fill(0);da.fill(0);db.fill(0);
 for(let j=0;j<ny;j++)for(let i=j*nx,end=i+nx;i<end;i++){
 if(i+1<end)flux(i,i+1,u,v,da,db);
 if(j<ny-1)flux(i,i+nx,v,u,db,da)
 }
 function wall(i,m,d,sign){let w=m[i];d[i]+=h[i]*w*(sign*w-Math.abs(w)-Math.sqrt(G*h[i]))}
 for(let j=0;j<ny;j++){wall(j*nx,u,da,1);wall(j*nx+nx-1,u,da,-1)}
 for(let j=0;j<nx;j++){wall(j,v,db,1);wall(n-nx+j,v,db,-1)}
 for(let i=0;i<n;i++){
 h[i]+=dt/dx*dh[i];min=Math.min(min,h[i]);
 if(!(h[i]>=0))throw Error('nonphysical depth');
 if(h[i]<=1e-7){a[i]=b[i]=0;continue}
 a[i]+=dt/dx*da[i];b[i]+=dt/dx*db[i];
 if(!Number.isFinite(a[i]+b[i]))throw Error('momentum');
 }
 steps++;time+=dt;if(steps>18000)throw Error('step limit')
 }
 let volume=0,area=0,speed=0,hmax=0,wet=0,front=0;
 let D=new Float32Array(n*3);
 for(let i=0;i<n;i++){
 volume+=h[i]*dx*dx;
 D[i*3]=h[i];hmax=Math.max(hmax,h[i]);
 if(h[i]<cut)continue;
 D[i*3+1]=a[i]/h[i];D[i*3+2]=b[i]/h[i];
 if(i%nx>=X*res)area+=dx*dx;
 speed=Math.max(speed,Math.hypot(a[i],b[i])/h[i]);lat=Math.max(lat,Math.abs(b[i]/h[i]));wet++;front=Math.max(front,(i%nx+1)*dx)
 }
 drift=Math.max(drift,Math.abs(volume/V-1));peak=Math.max(peak,speed);maximum=Math.max(maximum,hmax);
 frames.push({t:target,volume,area,speed,hmax,front,D});
 if(progress&&k%10===0)progress(k)
 }
 return {frames,z,nx,ny,dx,level,island,stats:{steps,min,drift,V,peak,maximum,lat}}
}
