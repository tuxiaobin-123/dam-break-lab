let current;
function land(x,y){return terrain(x,y,current.island)*S}
function stoneAt(x,y,z,w,h,k){
 let c=rgb(k),a=rand()*6,r=[],s=[];
 for(let i=0;i<6;i++){
 let v=a+i*1.047198,d=w*(.66+.43*rand());
 r.push([x+d*Math.cos(v),y+d*Math.sin(v),z-h*.64]);
 s.push([x+d*.68*Math.cos(v),y+d*.6*Math.sin(v),z+h*(.55+rand()*.38)])
 }
 for(let i=0;i<6;i++){let j=(i+1)%6;quad(r[i],r[j],s[j],s[i],c,k>0xf00000?0:4);tri(s[i],s[j],[x,y,z+h],c,k>0xf00000?0:4)}
}
function forest(x,y,z,h){
 let a=rand(),tint=a<.16?0xff9626:a<.22?0xffce56:a<.42?0x53734a:a<.71?0x295c48:0x24524b;
 cone(x,y,z-.14,h*.043,.8*h,0x643b20,4);
 if(a<.22){stoneAt(x,y,z+.53*h,h*.34,h*.52,tint);stoneAt(x+h*.2,y,z+.48*h,h*.17,h*.37,tint);return}
 for(let i=0;i<5;i++)cone(x,y,z+h*(.11+i*.153),h*(.23-i*.031),h*(.47-.023*i),tint,7)
}
function build(){
 seed=425;buffer=base=[];
 const steel=0x374b58,white=0xddd4bb,orange=0xff661c;
 let prev=[],nx=200,ny=120;
 for(let j=0;j<=ny;j++){
 let row=[];
 for(let i=0;i<=nx;i++){
 let x=i/5,y=j/5-12,z=land(x,y),p=[x,y,z];
 row.push(p);
 if(i&&j){
 let a=prev[i-1],b=prev[i],c=row[i-1];
 let k=rgb(0xffffff);
 tri(a,b,p,k,6);tri(a,c,p,k,6);
 }
 function wall(l){quad(l,p,[x,y,-1.72],[l[0],l[1],-1.72],rgb(0x816351),3)}
 if(j&&(!i||i===nx))wall(prev[i]);if(i&&(!j||j===ny))wall(row[i-1]);
 }prev=row
 }
 box(20,0,-1.95,40.05,24.05,.23,0x253644);
 box(20,0,-1.78,40.05,24.05,.032,0xc28843);
 for(let i=0;i<4700;i++){
 let x=.31+39.38*rand(),y=23.32*rand()-11.66,z=land(x,y);
 if(Math.abs(x-X)<2.36&&Math.abs(y)<7.3||Math.hypot(x-6.4,y+7.75)<1.55||Math.hypot(x-33.4,y-7.6)<1.66)continue;
 let a=Math.abs(land(x+.25,y)-z)+Math.abs(land(x,y+.25)-z);
 if(z>(x<X?3.77:1.43)&&z<6.55&&a<.59&&rand()<.52+.19*Math.sin(y*1.8+x)){
 let h=(.43+1.33*rand()**1.4)*(y>0?.78:1);
 forest(x,y,z-.085,h)
 }else if(z>.47&&rand()<.72){
 let w=.06+rand()**2*.26;
 stoneAt(x,y,z-.045,w,w*(.5+rand()),rand()<.55?0x888071:0x5a6565)
 }
 }
 if(current.island){
 for(let i=0;i<15;i++){
 let x=24.7+rand()*1.3,y=-1.3+rand()*.92;
 forest(x,y,land(x,y)-.1,.46+.51*rand())
 }
 }
 for(let side of [-1,1]){
 for(let j=0;j<3;j++){
 let y=side*(3.94+.96*j);
 box(X,y,-.1,2.5,.97,4.3,0xb6b7a8);
 box(X+.83,y,.05,1.37,.23,4.18,white);
 box(X,y,4.37,2.59,.99,.15,white)
 }
 let y=side*3.98;
 box(X,y,4.37,1.56,.94,1.56,white);box(X,y,5.45,1.63,1,.25,steel);box(X,y,5.76,1.83,1.16,.16,orange);
 box(X+.797,y,4.38,.04,.48,.96,0x324353);
 for(let j=0;j<5;j++)box(X+.83,y,4.52+j*.155,.08,.51,.032,0x9da6a3);
 rod([X+.54,y,5.9],[X+.54,y,6.53],.038,steel);
 box(X+.54,y,6.48,.11,.11,.12,0xff4523,5)
 }
 box(X,0,4.14,1.18,7.1,.16,steel);box(X,0,4.29,1.22,7.12,.07,0xb1a88e);
 for(let s of [-1,1]){
 let x=X+s*.56;
 for(let z of [4.34,4.9])box(x,0,z,.085,7.13,.08,orange);
 for(let i=0;i<14;i++)rod([x,-3.5+i*.5,4.36+i%2*.54],[x,-3+i*.5,4.9-i%2*.54],.038,orange);
 }
 for(let i=0;i<3;i++){let y=(i-1)*2.2;box(X,y,4.37,.69,.88,.32,0xe29824);box(X,y,4.68,.74,.94,.06,0xffbd31)}
 for(let [x,y] of [[6.4,-7.75],[33.4,7.6]]){
 let z=land(x,y)+.38;
 box(x,y,0,2.55,1.85,z,0x828682);box(x,y,z,1.94,1.3,.92,0xe8dfc3);
 box(x,y,z+.41,1.99,1.32,.35,0x234352);
 box(x,y,z+.93,2.18,1.54,.16,orange);
 for(let i=-2;i<=2;i++)box(x+i*.36,y+.67,z+.35,.04,.05,.48,white);
 rod([x+.64,y,z+1],[x+.64,y,z+1.95],.022,steel)
 }
 
 for(let s of [-1,1]){
 let y=s*3.84;
 for(let j=0;j<5;j++){
 let u=X+1.36+j*.48;
 box(u,y,.0,.55,.8,4.15-j*.77,0xb2aea1);
 box(u+.025,y,4.15-j*.77,.57,.86,.075,0xe5e0cc)
 }
 for(let j=0;j<9;j++)box(X+1.52,s*3.504,.25+j*.43,.19,.045,.065,0xffb328,5);
 for(let j=0;j<5;j++){
 let y=s*(3.61+j*.55);
 box(X+1.28,y,.15,.16,.075,4.02,0xff9c28);
 for(let z=1;z<4.1;z+=.61)box(X+1.31,y,z,.075,.15,.06,steel)
 }
 y=s*3.98;
 for(let j=0;j<11;j++)box(X-.65+.13*j,y,5.94,.075,.93,.03,0x954313);
 for(let m of [-.35,.35])rod([X+.94,y+m,4.37],[X+.94,y+m,5.74],.047,orange);
 // ladders, roof lighting and guard rails
 for(let z=4.36;z<5.75;z+=.13)rod([X+.94,y-.35,z],[X+.94,y+.35,z],.022,0xc6cfd0);
 for(let k=0;k<4;k++){
 let y1=s*(3.5+k*.78);
 rod([X-1.08,y1,4.3],[X-1.08,y1,4.95],.026,0xffa424)
 }
 rod([X-1.08,s*3.5,4.93],[X-1.08,s*5.85,4.93],.031,orange)
 }
 for(let i=0;i<12;i++)box(X-.15,-3.3+.6*i,4.365,.037,.33,.022,0xfff4cd);
 let last=null;
 for(let x of [2.6,9.2,15.4,22.2,29.6,36.2]){
 let y=-7,z=land(x,y)+2.22;
 rod([x,y,z-2.65],[x,y,z],.054,0x3d3c36);box(x,y,z-.09,.09,1.09,.065,steel);
 for(let s of [-.43,.43]){
 box(x,y+s,z-.03,.08,.08,.16,0xd3dfcf);
 if(last){let [a,b]=last;function at(i){let u=i/10;return [a+u*(x-a),y+s,b+(z-b)*u+.13-1.26*u*(1-u)]}
 for(let i=0;i<10;i++)rod(at(i),at(i+1),.014,0x2c3334)}
 }
 last=[x,z]
 }
 // Bridge services, guardrails, lamps, mullions, steps and masonry.
 for(let s of [-1,1]){
 let y=s*3.98;
 box(X,y,4.28,2.55,.97,.14,white);
 for(let a of [-1,1]){
 let x=X+a*.825;
 for(let n=-2;n<3;n++){
 let yy=y+n*.174;box(x,yy,5.49,.025,.129,.18,0xffc579,8)
 }
 for(let n=-3;n<4;n++)box(X+n*.226,y+a*.505,5.49,.177,.022,.18,0xffe0ac,8)
 }
 for(let k=0;k<5;k++){
 let u=X+1.36+k*.48;
 for(let h=.24;h<4-k*.77;h+=.44)box(u+.276,s*3.84,h,.014,.81,.02,0x737772);
 }
 for(let m of [-1,1]){
 let xx=X+m*1.19;
 for(let j=0;j<10;j++)box(xx,s*(3.6+j*.286),4.5,.038,.038,.41,0x3d5056,7);
 for(let z of [4.72,4.88])box(xx,s*4.88,z,.044,2.81,.034,0xbac7cb,7)
 }
 for(let i=0;i<14;i++)box(X+s*.59,-3.5+i*.5,4.38+i%2*.54,.068,.1,.11,0x485357,7);
 for(let j of [1.68,3.19]){
 let dx=s*.44;box(X+dx,s*j,4.31,.055,.055,.95,0x343a48,7);
 box(X+dx,s*j,5.16,.18,.16,.16,0xffbf60,8);
 box(X+dx,s*j,5.32,.27,.25,.046,0x49525a,7)
 }
 for(let j=0;j<3;j++){let yy=s*(1.15*j+.45);box(X+.62,yy,4.18,.054,.38,.06,0xffdc90,8)}
 }
 for(let [x,y] of [[6.4,-7.75],[33.4,7.6]]){
 let z=land(x,y)+.38;
 for(let s of [-1,1]){
 for(let j=-2;j<=2;j++)box(x+j*.36,y+s*.677,z+.42,.288,.03,.285,0xffce8c,8);
 for(let j=-1;j<=1;j++)box(x+s*.999,y+j*.37,z+.42,.032,.31,.29,0xffc274,8)
 }
 for(let j=0;j<16;j++)box(x-1+j*.132,y,z+1.085,.027,1.54,.026,0x9b361a,7);
 for(let j=0;j<6;j++){box(x+.3,y+.75+.103*j,z-.091*j-.085,.65,.135,.1,0xb5b2a2)}
 box(x-.54,y+.1,z+1.09,.48,.75,.23,0xb9bcb3,7);
 for(let j=0;j<6;j++)box(x-.54,y-.19+.111*j,z+1.32,.37,.054,.032,0x313a46,7)
 }
 // Angular boulders with tapered facets and split strata.
 for(let i=0;i<700;i++){
 let x=.45+rand()*39.1,y=-11.52+23.04*rand(),z=land(x,y);
 if(z<(x<14?3.84:.56)||z>7.2||Math.abs(x-X)<2.1&&Math.abs(y)<6.6)continue;
 let w=.087+rand()**3*.36,angle=rand()*6.28,ring=null;
 for(let j=0;j<=3;j++){
 let layer=[];
 for(let k=0;k<7;k++){
 let a=angle+k*.8976,r=w*[1,.94,.7,.4][j]*(.81+.31*rand());
 layer.push([x+r*Math.cos(a)+j*w*.1,y+.78*r*Math.sin(a),z+w*([-.76,.09,.52,.77][j]+.17*rand())])
 }
 for(let k=0;k<7;k++){
 let q=(k+1)%7;if(ring)quad(layer[k],layer[q],ring[q],ring[k],rgb(0x937760),4);
 if(j===3)tri(layer[k],layer[q],[x+w*.3,y,z+w*.98],rgb(0xb6a38b),4)
 }
 ring=layer
 }
 }

}
function gateMesh(){
 buffer=[];
 box(X,0,.0,.33,7,4.16,0x374c56);
 for(let s of [-1,1]){
 for(let j=0;j<8;j++)box(X+s*.19,j-3.5,.01,.09,.08,4.11,0x2e4048);
 for(let j=0;j<5;j++)box(X+s*.19,0,.1+j*.9,.1,7,.115,0xf17832)
 }
 return new Float32Array(buffer)
}
