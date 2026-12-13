// Y is up. u is arc length along a reference arch, d measures downstream offset.
const plus=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>mul(a,1/(Math.hypot(...a)||1));
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
function xyz(u,y,d){return [(210-d)*Math.sin(u/210),y,153-(210-d)*Math.cos(u/210)]}
const girth=y=>8+37*(1-clampValue(y/155,0,1))**1.44;
const front=y=>girth(y)-4+5*(1-clampValue(y/155,0,1))**2;
const U=s=>s.t*204;
const point3=d=>xyz(U(d.section)+(d.type==='IP'?3:d.type==='P'?-6:0),d.z,d.type==='P'?9:d.type==='IP'?7:3);
const lightColor=0xffdd96,steel=0x657d89,ochre=0xe6a23c,white=0xdde5e4,ink=0x243541;
function createDam(){
 const vertices=[];
 function tri(a,b,c,k,m=0){
   const n=unit(cross(sub(b,a),sub(c,a)));
   for(const p of [a,b,c])vertices.push(...p,...n,(k>>16)/255,(k>>8&255)/255,(k&255)/255,m);
 }
 function quad(a,b,c,d,k,m){tri(a,b,c,k,m);tri(c,d,a,k,m)}
 function solid(p,k,m){
   for(let j=0;j<4;j++){let l=(j+1)%4;quad(p[j],p[l],p[l+4],p[j+4],k,m)}
   quad(p[0],p[3],p[2],p[1],k,m);quad(p[4],p[5],p[6],p[7],k,m)
 }
 function piece(l,r,a,b,back,face,k,m=0){
   const f=(d,y)=>typeof d==='function'?d(y):d;
   solid([a,b].flatMap(y=>[xyz(l,y,f(back,y)),xyz(r,y,f(back,y)),xyz(r,y,f(face,y)),xyz(l,y,f(face,y))]),k,m);
 }
 function tube(u,d,y,h,r,k,m=2,sides=12){
   const [x,,z]=xyz(u,y,d);
   const at=(j,v)=>[x+r*Math.cos(j*6.283185/sides),v,z+r*Math.sin(j*6.283185/sides)];
   for(let i=0;i<sides;i++){
    quad(at(i,y),at(i+1,y),at(i+1,h),at(i,h),k,m);
    tri([x,h,z],at(i,h),at(i+1,h),k,m);tri([x,y,z],at(i+1,y),at(i,y),k,m)
   }
 }
 const close=mode==='hall',seg=mode==='block',mid=U(chosen.section);
 const max=seg?24:close?55:204;
 const minU=seg||close?mid-max:-max,maxU=seg||close?mid+max:max;
 const cut=mode==='shell'?0:Math.ceil(+by('cut').value*.51)*4;
 const base=levels.reduce((a,b)=>Math.abs(a-chosen.z)<Math.abs(b-chosen.z)?a:b);
 const rooms=close?[base]:levels;
 const outer=y=>Math.min(front(y)-.6,6+(155-y)*.067);
 const back=y=>front(y)-girth(y);
 const chopped=y=>Math.max(4,outer(y)-1.5);
 let seed=2381;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const step=close?2:4;
 for(let l=minU,i=0;l<maxU-.01;l+=step,i++){
   const r=Math.min(l+step,maxU),u=(l+r)/2;
   const open=seg||close||Math.abs(u)<cut;
   const portal=close&&Math.abs(u-mid+20)<5;
   if(!close&&i%4===0){
     // Separated contraction joints, recessed seal and cap.
     const edge=open?(y=>Math.min(outer(y)-1.65,front(y)-.87)):y=>front(y)-.15;
     for(let z=0;z<155;z+=5)if(!open||!levels.some(h=>h-3<z+5&&h+7>z))
       piece(l-.11,l+.14,z,z+5,y=>edge(y)-.42,edge,0x1e3546,2);
     piece(l-.12,l+.13,155.76,155.82,-4.18,4.18,ink,2)
   }
   const shaft=sections.some(s=>Math.abs(U(s)-u)<4.1);
   const col=[0xbcc4c4,0xb1bec0,0xb8c0bc,0xc4c9c6][Math.floor(i/4)%4];
   const a=l+(i%4===0?.078:0);
   if(!close){
    // Rock base and foundation contact.
    piece(l,r,-24,-20,-20,62,0x293b48,2);
    piece(l,r,-20,-19,-19.8,61.8,0xa48d63,2);
    piece(l,r,-19,-.1,-19,61,0x5a6c76,4);
    piece(l,r,-.1,0,-12,53,0x738287,1);
    if(!seg){
      // Sloping shoulders made of contiguous rock, outside the dam footprint.
      for(const side of [-1,1]){
       if((side<0&&i!==0)||(side>0&&i!==101))continue;
       const v=(j,k)=>{
         const r=Math.sin(39*j+14*k)*Math.cos(13*j+23*k);
         return xyz(side*(204+j*4),Math.max(-.05,83*(1-j/7)*(1-Math.abs(k-3)/6)+r*5),-18+10*k);
       };
       for(let j=0;j<7;j++)for(let k=0;k<8;k++){
         const a=v(j,k),b=v(j+1,k),c=v(j+1,k+1),d=v(j,k+1);
         quad(a,b,c,d,0x546674,4);
         for(const [t,w] of [[a,b],[b,c],[c,d],[d,a]]){
          if((t===a&&k===0)||(t===c&&k===7)||(t===d&&j===0)||(t===b&&j===6))quad(t,w,[w[0],-19,w[2]],[t[0],-19,t[2]],0x3b4a58,4)
         }
       }
       piece(side*204,side*232,-24,-19,-18,62,0x293b48,2)
      }
    }
    // Roadway, curbs, rails, painted lane and service lamps.
    piece(l,r,155,155.7,-5,5,0x495664,1);
    piece(l+.3,r-.6,155.72,155.76,-.12,.12,0xffedbf);
    for(const sign of [-1,1]){
      const d=sign*4.6;
      piece(l,r,155.71,156.36,d-.41,d+.41,white,1);
      piece(l,r,155.73,155.77,d-.85*sign,d-1*sign,0xf2c26c);
      piece(l,l+.14,156.36,157.64,d-.085,d+.085,steel,2);
      piece(l,r,157.46,157.63,d-.08,d+.08,white,2);
    }
    if(i%6===1){
      piece(l,l+.2,156,161.5,4.02,4.24,ink,2);piece(l,l+.2,161.38,161.6,1.6,4.2,steel,2);
      piece(l-.16,l+.36,161.15,161.39,1.5,2.9,lightColor,3);
    }
    if(!seg&&[5,22,77,94].includes(i)){
     piece(l-3,l+3,155.7,161,-5,-.7,0xced4d0,1);
     piece(l-3.1,l+3.1,158,160,-5.05,-.62,0x1c4554,2);
     for(let j=-3;j<=3;j+=1.5)piece(l+j,l+j+.13,158,160,-.8,-.48,white);
     piece(l-3.5,l+3.5,161,161.55,-5.6,-.2,0x607985,2)
    }
   }
   if(!open){
    for(let y=0;y<155;y+=5)piece(a,r,y,Math.min(y+5,155),back,front,col,1);
    continue;
   }
   // Each gallery has an actual empty volume between floor, crown and walls.
   if(!close){
     // Structural webs occupy the uncut part of each section behind the viewing face.
     const h=shaft?(y=>.6):seg?front:chopped;
     for(let [lo,hi] of [[0,2],[12,26],[36,54],[64,81],[91,117],[127,155]]){
      for(let y=lo;y<hi;y+=5)piece(a,r,y,Math.min(y+5,hi),-4.5,h,shaft?0x2b414e:seg?0xb9c5c7:0x718791,1);
     }
   }
   for(const z of rooms){
    const first=vertices.length;
    const y=z-3,end=close?8.5:seg?front(z):outer(z);
    if(seg){
      const frame=front(z)-.25;
      if(i===0||i===11){
        piece(l,r,y,y+10,Math.min(8,frame-2),frame,0xbbc5ca,1);
      }
    }
    piece(l,r,y,y+10,-4.7,-2.8,0x7f8e98,1);
    piece(l,r,y-.8,y,-3,end,0x82919b,1);
    piece(l,r,y+9.55,y+10,-3,end,0x9aadb3,1);
    piece(l,r,y-1.2,y-.3,end-.5,end+.35,0xc9d4d4,1);
    piece(l,r,y+.01,y+.04,end-2,end-1.8,ochre);
    piece(l,r,y+.02,y+.04,-1.6,-1.49,white);
    if(!portal){
    for(const h of [1.05,1.8])piece(l,r,y+h,y+h+.12,end-.3,end-.14,ochre,2);
    piece(l,l+.125,y,y+1.9,end-.28,end-.12,ochre,2);
    }
    if(i%(close?6:3)===0&&!shaft&&!portal){
      piece(l,l+1.3,y,y+9.55,end-1.7,end-.18,0xb2c2c5,1);
      piece(l,l+1.3,y+7.8,y+9.5,-3,end-.3,0x708291,1);
      piece(l,l+.83,y,y+9.5,-2.8,-2.1,0xadb4b4,1)
    }
    for(const [dy,k] of [[1.4,steel],[1.9,ochre],[7.4,steel]])piece(l,r,y+dy,y+dy+.18,-2.63,-2.38,k,2);
    if(i%(close?4:2)===0){
      piece(l,r,y+9.18,y+9.53,.2,1.45,ink,2);
      piece(l+.1,r-.1,y+9.03,y+9.2,.32,1.32,lightColor,3);
      piece(l+.24,l+.5,y+.2,y+7.7,-2.76,-2.31,steel,2);
    }
    if(close){
      // Slotted drain, removable grilles and cable supports.
      piece(l,r,y+.04,y+.055,5.1,5.87,0x12222c,2);
      for(let q=0;q<8;q++)piece(l+q*.25,l+q*.25+.074,y+.056,y+.086,5.1,5.87,steel,2);
      for(const d of [5.05,5.86])piece(l,r,y+.04,y+.106,d,d+.08,white,2);
      if(i%4===0){
       piece(l,l+.1,y+8.4,y+8.57,.48,3.4,steel,2);
       piece(l,l+.1,y+8.48,y+9.55,3.28,3.42,steel,2)
      }
      if(!portal){
      piece(l,r,y,y+9.6,8.5,9.2,0x687984,1);
      piece(l,r,y+.15,y+.78,8.35,8.49,ink,2);
      piece(l,r,y+4,y+4.45,8.42,8.51,0x126977,1);
      piece(l,r,y+4.5,y+4.56,8.43,8.51,white,1);
      piece(l,r,y+6.45,y+6.7,8.21,8.49,steel,2);
      if(i%5===0){
        piece(l,l+.24,y,y+9.5,7.9,8.52,steel,2);
        piece(l+.25,l+.55,y+2.4,y+7.5,8.05,8.44,ink,2);
        piece(l+.28,l+.52,y+2.5,y+7.4,8.02,8.06,0xffe5bd,3);
      }
      }
      if(i===0||Math.abs(r-maxU)<.01){
        piece(l,l+.2,y,y+9.8,-3,9,0x556979,1);
        piece(l-.1,l+.3,y,y+6.3,.55,4.53,ink);
        for(let door=0;door<2;door++){
          const d=.76+door*1.84;
          piece(l-.2,l+.45,y+.1,y+6.05,d,d+1.74,0x346777,2);
          piece(l-.22,l+.46,y+3.45,y+5.3,d+.2,d+1.57,0x142d39,2);
        }
        piece(l-.25,l+.5,y+6.7,y+7,1.2,3.8,0x74f4c6,3)
      }
      piece(l,l+.035,y+.012,y+.02,-2.7,end-.4,ink);
      for(const d of [1.8,2.25,2.7])piece(l,r,y+8.64,y+8.86,d,d+.18,steel,2);
      if(i%5===1&&Math.abs(l-mid)>3){
        piece(l,l+1.7,y+.2,y+4.5,-2.5,-1.86,0x435669,2);
        piece(l+.1,l+1.6,y+.35,y+4.33,-1.9,-1.8,0x92a3aa,2);
        for(let j=0;j<7;j++)piece(l+.3,l+1.3,y+.55+j*.13,y+.6+j*.13,-1.81,-1.77,ink);
        piece(l+.3,l+.58,y+3.9,y+4.02,-1.81,-1.75,0x72ffbb,3)
      }
    }
    for(let v=first+9;v<vertices.length;v+=10)if(vertices[v]<3)vertices[v]+=5;
   }
 }
 for(const s of sections){
   const u=U(s);
   if(u<minU||u>maxU||(!seg&&!close&&Math.abs(u)>=cut))continue;
   for(const inv of [false,true]){
     const x=u+(inv?3:0),d=inv?7:3,c=inv?0xffac38:0x31edd0;
     const lo=inv?-17:27,hi=inv?48:154;
     if(!close){
       for(const side of [-1,1])piece(x+side*1.65,x+side*1.65+.25,lo,hi,d-.3,d+.15,steel,2);
       tube(x,d,lo,hi,.44,c,3,8);
       tube(x,d,lo,lo+4,1,0x323f4a);tube(x,d,lo+3.2,lo+3.68,1.04,c,3);
       tube(x,d,hi-1,hi,1.6,steel);tube(x,d,hi-1.5,hi-1,1.3,c)
     }
     for(const dev of devices.filter(q=>q.section===s&&q.type===(inv?'IP':'PL'))){
       if(close)continue;
       tube(x,d,dev.z-1.1,dev.z+1.1,1.25,ink);
       tube(x,d,dev.z-.45,dev.z+.45,1.3,c,3);
       piece(x-1.8,x+1.8,dev.z-1.5,dev.z-1,d-1.8,d+1.4,steel,2);
     }
   }
 }
 if(close){
   // Horseshoe-shaped access adit. The door opens into a walkable curved vault.
   const foot=base-3,entry=mid-20;
   function sectionArc(d,r,a){return xyz(entry+r*Math.cos(a),foot+4.1+r*Math.sin(a),d)}
   for(let j=0;j<6;j++){
      const start=7+j*4,last=start+4;
      piece(entry-5,entry+5,foot-.48,foot-.01,start,last,0x647783,1);
      for(const side of [-1,1]){
        const edge=entry+side*4.96;
        piece(edge-.13,edge+.13,foot,foot+4.12,start,last,0x8598a6,1);
        piece(edge-.32,edge+.32,foot,foot+4.12,start,start+.35,steel,2);
        for(const h of [.6,1,1.4])piece(edge-.42,edge+.42,foot+h,foot+h+.14,start,last,h===1?ochre:steel,2);
        const x=entry+side*3.3;
        piece(x-.1,x+.1,foot+.035,foot+.06,start,last-.48,ochre,3);
        piece(edge-.54,edge+.54,foot+2.2,foot+3.6,start+.1,start+.26,lightColor,3)
      }
      for(let k=0;k<20;k++){
        const a=k*Math.PI/20,b=(k+1)*Math.PI/20;
        const arch=(r,d,q)=>sectionArc(d,r,q);
        quad(arch(5,start,a),arch(5,start,b),arch(5,last,b),arch(5,last,a),0x7d9199,1);
        quad(arch(4.72,start,a),arch(4.72,start,b),arch(4.72,start+.35,b),arch(4.72,start+.35,a),steel,2);
        quad(arch(4.72,start,a),arch(4.72,start,b),arch(5,start,b),arch(5,start,a),0xa6b5be,2);
        if(j===0)quad(arch(4.99,start,a),arch(4.99,start,b),xyz(entry+5*Math.cos(b),foot+9.56,start),xyz(entry+5*Math.cos(a),foot+9.56,start),0x74909d,1);
      }
      piece(entry-.6,entry+.6,foot+8.13,foot+8.32,start+.5,start+2.6,lightColor,3);
   }
   piece(entry-5,entry+5,foot,foot+9.2,30.8,31,ink,1);
   for(let j=-1;j<=1;j++){
     const x=entry+2.5*j;
     piece(x-1.15,x+1.15,foot,foot+5.7,29.9,30.8,steel,2);
     piece(x-1,x+1,foot+.15,foot+5.53,29.84,29.91,0x9fb2b6,2);
     piece(x-.84,x+.84,foot+3.2,foot+4.94,29.79,29.85,ink,2);
     for(let k=0;k<4;k++)piece(x-.64+k*.36,x-.49+k*.36,foot+3.65,foot+3.84,29.73,29.81,k===0?0x64f5c8:ochre,3);
     for(let k=0;k<7;k++)piece(x-.8,x+.74,foot+.42+k*.16,foot+.51+k*.16,29.79,29.85,ink,2)
   }
   // Enlarged instructional sensor assembly, independent of unknown survey coordinates.
   const x=mid,y=base-3,d=3.46,inv=chosen.type==='IP',pore=chosen.type==='P';
   const color=inv?0xffbb45:pore?0xc0a6ff:0x51ebd0;
   const cylinder=(a,b,r,k,m=2)=>{
     const shift=!exploded?0:a>=6?.72:a>=.4&&a<3&&b<4?-.20:0;
     tube(x,d,y+a+shift,y+b+shift,r,k,m,40)
   };
   cylinder(0,.25,1.42,steel);cylinder(.25,.38,1.2,ink);
   for(let i=0;i<8;i++)tube(x+1.29*Math.sin(.7854*i),d+1.29*Math.cos(.7854*i),y+.22,y+.37,.086,white,2,6);
   if(!pore){
     cylinder(.34,9.58,.026,white);

     const t=inv?6.92:.42;
     cylinder(t,t+1.5,1.05,steel);cylinder(t+1.5,t+1.67,1.14,white);
     cylinder(t+1.1,t+1.26,1.08,ochre);
     cylinder(t+1.68,t+1.73,.99,0x326f82);
     cylinder(t+1.72,t+2.13,inv?.74:.36,ochre);
     cylinder(inv?.32:9,inv?.78:9.6,.55,steel);
   }else{
     cylinder(.25,3.6,.54,steel);cylinder(3,3.24,.65,ochre)
   }
   for(const side of [-1,1]){
     const l=x+side*(exploded?3.3:1.5);
     piece(l-.14,l+.14,y,y+5.2,d-.15,d+.15,steel,2);
     piece(l-.42,l+.42,y+3.88,y+4.88,d-.5,d+.5,0x253843,2);
     piece(l-.47,l+.47,y+4.52,y+4.62,d-.53,d+.53,color,3);
     piece(l-.4,l+.4,y+3.5,y+3.92,d-.5,d+.5,white,2)
   }
   for(const side of [-1,1]){
     const l=x+side*(exploded?3.3:1.5);
     piece(l-.31,l+.31,y,y+.17,d-.42,d+.42,0xb6bec0,2);
     piece(l-.57,l+.57,y+3.63,y+3.83,d-.54,d+.55,ink,2);
     piece(l-.37,l+.37,y+4.88,y+5.02,d-.38,d+.38,0x526e75,2);
     for(const t of [-1,1])tube(l+t*.32,d-.48,y+4.78,y+4.97,.054,white,2,8);
     for(let j=0;j<15;j++)piece(l-.155,l+.155,y+1.2+j*.127,y+1.225+j*.127,d-.18,d-.15,j%5===0?ochre:ink,2);
   }
   const cabinetStart=vertices.length;
   for(let j=0;j<4;j++)tube(x+1.14+j*.24,d-2.07,y+.12,y+2.22,.067,j===0?ochre:ink,2,8);
   piece(x-1.88,x+1.88,y+3.44,y+3.64,d+.32,d+.69,steel,2);
   piece(x+1.34,x+1.68,y+2.87,y+3.08,d-1.97,d,steel,2);
   piece(x+.88,x+2.32,y+2.1,y+3.36,d-2.56,d-1.5,0x344956,2);
   piece(x+2.321,x+2.34,y+2.53,y+3.25,d-2.45,d-1.61,0x152731);
   for(let j=0;j<4;j++)piece(x+2.342,x+2.37,y+2.66+j*.14,y+2.69+j*.14,d-2.34,d-1.99+j*.054,color,3);
   for(let j=0;j<8;j++)piece(x+1.11,x+2.04,y+2.57+j*.075,y+2.6+j*.075,d-2.59,d-2.56,ink);
   for(let j=0;j<3;j++)piece(x+2.34,x+2.39,y+2.25,y+2.38,d-2.31+j*.24,d-2.19+j*.24,[ochre,white,color][j],3);

   if(exploded){
     const delta=sub(xyz(x+3.4,y,d-4.2),xyz(x+1.6,y,d-2.05));
     for(let j=cabinetStart;j<vertices.length;j+=10){
        vertices[j]+=delta[0];vertices[j+1]+=.48;vertices[j+2]+=delta[2]
     }
   }
 }
 return {data:new Float32Array(vertices),base};
}
function setup3D(canvas){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:true});
 if(!gl)return null;
 const vertex=`#version 300 es
 layout(location=0)in vec3 pos;layout(location=1)in vec3 normal;layout(location=2)in vec4 tint;
 uniform vec3 eye,axisX,axisY,axisZ; uniform vec2 lens;uniform bool sun;
 out vec3 P,N;flat out vec4 C;out vec4 fieldTint;out vec3 uv;
 void main(){
 P=pos;N=normal;C=tint;fieldTint=tint;
 vec3 V=pos-eye;
 float z=dot(V,axisZ);
 vec3 S=normalize(vec3(-0.45,0.88,0.45)),R=normalize(cross(vec3(0,1,0),S)),T=cross(S,R);
 vec3 d=pos-vec3(0,68,0);
 vec3 light=vec3(dot(d,R)/243.,dot(d,T)/236.,-dot(d,S)/315.);
 uv=light*.5+.5;
 gl_Position=sun?vec4(light,1.):vec4(dot(V,axisX)*lens.x,dot(V,axisY)*lens.y,z*1.0001-.16,z);
 }`;
 const frag=`#version 300 es
 precision highp float;
 in vec3 P,N,uv;flat in vec4 C;in vec4 fieldTint;
 uniform bool inside;uniform vec3 eye; uniform sampler2D noiseMap;uniform highp sampler2DShadow shadowMap;
 out vec4 pixel;
 float grain(vec2 k){return texture(noiseMap,k/256.).r-.5;}
 float line(float a){float w=fwidth(a);return 1.-smoothstep(.005,.012+w*.68,abs(fract(a+.5)-.5));}
 void main(){
 float m=C.a;
 vec3 v=normalize(eye-P);vec3 n=dot(N,v)>0.?N:-N;
 vec3 L=normalize(vec3(-.45,.88,.45));
 float diffuse=max(dot(n,L),0.),occ=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)occ+=texture(shadowMap,vec3(uv.xy+vec2(i,j)/2048.,uv.z-.00036-.00095*(1.-diffuse)));
 occ/=9.;
 float radius=length(P.xz-vec2(0,153)),depth=210.-radius;
 float u=atan(P.x,153.-P.z)*210.;
 vec2 st=abs(n.y)>.68?P.xz:vec2(u+depth*.45,P.y);
 float g=grain(st*.6)*.16+grain(st*4.)*.20+grain(st*24.)*.18+grain(st*120.)*.13;
 float seam=0.;
 if(m==1.||m==6.){
   g+=grain(st*vec2(1.3,.087))*.10;
   float vertical=line((u+204.)/16.),horizontal=line(P.y/5.);
   seam=vertical*.24+horizontal*.11;
 }
 if(m==4.){g+=.21*grain(vec2(u*.17,P.y*.6))+.23*grain(P.xz*.38);seam=.12*line((P.y+grain(vec2(u*.08,0.))*2.)/3.);}
 float spec=pow(max(0.,dot(n,normalize(v+L))),m==2.?46.:15.)*(m==2.?.7:.12);
 vec3 lighting=mix(vec3(.16,.22,.29),vec3(.57,.67,.78),n.y*.5+.5);
 lighting+=vec3(.68,.60,.48)*occ*diffuse+vec3(.16,.23,.27)*max(0.,dot(n,normalize(vec3(1.,.25,-.42))));
 float hall=0.;
 for(int i=0;i<5;i++){
   float h=float(int[5](5,29,57,84,120)[i]);
   float dist=length(vec3(mod(u+6.,8.)-4.,P.y-h-5.7,(depth-1.)*.69));
   hall+=smoothstep(h-3.7,h-2.9,P.y)*(1.-smoothstep(h+6.1,h+7.,P.y))*31./(10.+dist*dist);
 }
 if(inside){
    lighting=vec3(.34,.45,.53)+vec3(1.,.82,.65)*hall*.81;
    lighting+=vec3(.46,.63,.77)*max(0.,dot(n,v))*(.72+.24*sin(u*.60));
    lighting+=vec3(.4,.29,.2)*smoothstep(5.2,8.5,depth);
    lighting*=1.-.4*smoothstep(12.,48.,length(eye-P));
 }else if(m>4.5){
    lighting+=vec3(1.,.64,.26)*hall*.88;
 }
 if(m==1.||m==6.)g*=.61;
 vec3 rgb=C.rgb*(lighting*(1.+g-seam))+spec*occ;
 rgb+=.075*pow(1.-max(0.,dot(v,n)),4.)*vec3(.6,.82,1.);
 if(inside){
   if(depth>8.6){
     float lamp=abs(mod(depth-7.,4.)-1.5);
     rgb=C.rgb*(vec3(.44,.57,.71)+vec3(.53,.42,.24)/(1.+lamp*lamp))*(1.+.52*g);
   }
   rgb*=.87;

   rgb*=.83+.17*smoothstep(.1,1.25,abs(depth+2.8));
   if(m==2.)rgb+=.12*pow(abs(n.x),4.);
 }
 if(m==3.)rgb=C.rgb*1.18;
 if(m>8.4){
   float band=(fieldTint.a-9.)*12.5;
   float contour=(1.-smoothstep(.006,.017+fwidth(band)*.5,abs(fract(band+.5)-.5)))*smoothstep(0.003,0.012,fwidth(band));
   float grid=max(line(u/16.),line(P.y/12.));
   float shade=.71+.21*abs(n.z)+.14*max(0.,dot(n,normalize(vec3(-.6,.55,.7))));
   rgb=fieldTint.rgb*shade*(1.-.14*grid-.19*contour);
 }
 pixel=vec4(rgb,1.);
 }`;
 function program(fs){
   const prog=gl.createProgram();
   for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fs]]){
    const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(prog,shader);
   }
   gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));return prog;
 }
 const shadow=program('#version 300 es\nprecision highp float;void main(){}'),main=program(frag);
 const vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
 [3,3,4].forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,i*12)});
 const fb=gl.createFramebuffer(),depth=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,depth);
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,2048,2048);
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 const noise=new Uint8Array(65536);
 for(let i=0;i<65536;i++)noise[i]=Math.round((Math.sin(i*71.27)*87171.13%1+1)%1*255);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noise);gl.generateMipmap(gl.TEXTURE_2D);
 gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
 let count=0;
 function render(cam,w,h,mesh){
  const ratio=Math.min(2,devicePixelRatio,2200/w);
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)}
  if(mesh){
   gl.bufferData(gl.ARRAY_BUFFER,mesh.data,gl.STATIC_DRAW);count=mesh.data.length/10;
   if(mode!=='field'){
   gl.useProgram(shadow);gl.uniform1i(gl.getUniformLocation(shadow,'sun'),1);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,2048,2048);
   gl.clear(gl.DEPTH_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,count);}
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);
  gl.useProgram(main);
  const id=k=>gl.getUniformLocation(main,k);
  gl.uniform1i(id('inside'),mode==='hall'?1:0);gl.uniform1i(id('sun'),0);gl.uniform1i(id('shadowMap'),0);gl.uniform1i(id('noiseMap'),1);
  for(const k of ['eye','axisX','axisY','axisZ'])gl.uniform3fv(id(k),cam[k]);
  gl.uniform2f(id('lens'),2*cam.focal/w,2*cam.focal/h);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES,0,count);
 }
 return {render,gl};
}
