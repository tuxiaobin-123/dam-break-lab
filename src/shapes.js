let base=[],buffer=base,seed=197,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function rgb(n,v=1){return [n>>16,(n>>8)&255,n&255].map(x=>v*x/255)}
function tri(a,b,c,k,m=0){buffer.push(...a,...k,m,...b,...k,m,...c,...k,m)}
function quad(a,b,c,d,k,m){tri(a,b,c,k,m);tri(a,c,d,k,m)}
function box(x,y,z,w,d,h,k,m=2){
 let a=x-w/2,b=x+w/2,l=y-d/2,r=y+d/2,t=z+h,K=rgb(k);
 let p=[[a,l,z],[b,l,z],[b,r,z],[a,r,z]],q=p.map(([x,y])=>[x,y,t]);
 for(let i=0;i<4;i++){let j=(i+1)%4;quad(p[i],p[j],q[j],q[i],K,m)}
 quad(...q,K,m);quad(...p,K,m)
}
function rod(a,b,r,k,m=0){
 let [x,y,z]=a,[X,Y,Z]=b,L=Math.hypot(X-x,Y-y,Z-z),u=(X-x)/L,v=(Y-y)/L,w=(Z-z)/L,h=Math.hypot(u,v),i=h?v/h:1,j=h?-u/h:0;
 let p=[],q=[];
 for(let n=0;n<=5;n++){let c=Math.cos(n*1.256637)*r,s=Math.sin(n*1.256637)*r,d=[i*c+j*w*s,j*c-i*w*s,(i*v-j*u)*s];
 p.push(d.map((v,i)=>v+a[i]));q.push(d.map((v,i)=>v+b[i]));if(n)quad(p[n-1],p[n],q[n],q[n-1],rgb(k),m)}
}
function cone(x,y,z,r,h,k,l=6){
 let ring=[],off=rand()*6;
 for(let i=0;i<l;i++){let a=off+i*6.283185/l;ring.push([x+r*Math.cos(a),y+r*Math.sin(a),z+rand()*.13*h])}
 for(let i=0;i<l;i++)tri(ring[i],ring[(i+1)%l],[x,y,z+h],rgb(k,.78+rand()*.3))
}
