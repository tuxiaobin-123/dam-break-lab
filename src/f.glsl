#version 300 es
precision highp float;
precision highp sampler2D;
in vec3 col,pos,lightUV;
flat in float kind;
uniform sampler2D shadowMap;
uniform vec4 camera,params;
uniform highp int pass;
out vec4 frag;
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){return .61*noise(p)+.26*noise(2.3*p+1.4)+.13*noise(p*6.2);}
float flow(vec2 p,vec2 v,float t){
 float f=fract(t*.83),g=fract(t*.83+.5);
 return mix(fb((p-v*(f-.5)*.36)*vec2(3.3,6.1)),fb((p-v*(g-.5)*.36)*vec2(3.3,6.1)),abs(2.*f-1.));
}
uniform vec4 solar,focus,weather;
uniform sampler2D landColor,landZ,hydroMap;
vec3 sun=vec3(0),eye=vec3(0),rightAxis=vec3(0),up=vec3(0),skyColor=vec3(0);
float night=0.,dusk=0.,cloud=0.,rain=0.,clockTime=0.;
const float PI=3.141593;
float sat(float x){return clamp(x,0.,1.);}
vec3 safe(vec3 x){return x*inversesqrt(max(dot(x,x),1e-20));}
vec3 encodeTone(vec3 c){c=max(c,vec3(0.));return pow(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),vec3(.45455));}
vec3 fresnel(float mu,vec3 f0){return f0+(1.-f0)*pow(1.-sat(mu),5.);}
float geom(float nv,float k){return nv/(nv*(1.-k)+k);}
vec3 microfacet(vec3 albedo,vec3 n,float rough,float metal,float sh){
 vec3 base=pow(max(vec3(.0),albedo),vec3(2.2)),h=safe(eye+sun);
 float nl=sat(dot(n,sun)),nv=max(.01,dot(n,eye)),nh=sat(dot(n,h)),hv=sat(dot(h,eye));
 float a=rough*rough,a2=a*a,d=nh*nh*(a2-1.)+1.,D=a2/(PI*d*d),k=(rough+1.)*(rough+1.)*.125;
 vec3 F=fresnel(hv,mix(vec3(.04),base,metal));
 vec3 spec=D*F*geom(nv,k)*geom(nl,k)/max(.001,4.*nv*nl);
 vec3 diffuse=(1.-metal)*(1.-F)*base/PI;
 vec3 direct=mix(vec3(2.76,2.56,2.32),vec3(4.25,1.65,.51),dusk);
 direct=mix(direct,vec3(.08,.22,.54),night)*mix(1.,.22,cloud);
 vec3 ambient=mix(vec3(.28,.39,.49),vec3(.022,.060,.15),night);
 vec3 radiance=(diffuse+spec)*direct*nl*sh+ambient*(base+.015*metal)*(.73+.27*n.z);
 return radiance;
}
// Orthographic ray marching against the solid geometry color and depth prepass.
vec3 ray(vec3 dir,vec3 source,vec3 fallback,float reach){
 vec3 delta=vec3(dot(dir,rightAxis)/camera.z,dot(dir,up)*camera.w/camera.z,-dot(dir,eye)/70.)*.5;
 vec3 uv=source;float stepLen=.051;
 for(int i=0;i<26;i++){
 if(reach<=.0)break;
 uv+=delta*stepLen;reach-=stepLen;
 if(min(uv.x,uv.y)<.001||max(uv.x,uv.y)>.999)break;
 float dz=(uv.z-texture(landZ,uv.xy).r)*140.;
 if(dz>0.&&dz<max(.24,stepLen*2.8)){
 vec3 a=uv-delta*stepLen,b=uv;
 for(int j=0;j<4;j++){
 vec3 p=(a+b)*.5;if(p.z>texture(landZ,p.xy).r)b=p;else a=p;
 }
 return texture(landColor,b.xy).rgb;
 }
 stepLen*=1.162;
 }
 return fallback;
}
float lamp(vec3 q){return 1./(1.+2.8*dot(q,q));}
float glow(vec3 p){
 vec3 a=vec3(p.x,abs(p.y),p.z);
 return lamp(a-vec3(14.43,1.71,5.15))+lamp(a-vec3(14.,3.84,5.45))+
 lamp(a-vec3(14.5,2.5,3.95))+.84*lamp(p-vec3(6.4,-7.75,4.8))+.84*lamp(p-vec3(33.4,7.6,2.8));
}
float streak(vec2 uv,float size,float rate){
 vec2 p=(uv+vec2(uv.y*.16,0.))*vec2(size,size*.081);
 p.y+=clockTime*rate;
 float seed=hash(vec2(floor(p.x),23.));
 p.y+=seed*56.;
 vec2 q=fract(p);
 float v=hash(floor(p));return step(.82,v)*(1.-smoothstep(.0,.16,abs(q.x-.5)))*(1.-smoothstep(.0,.36,abs(q.y-.5)));
}
// Integrate scattering and transmittance towards the eye in the valley volume.
vec4 atmosphere(vec2 uv){
 vec4 src=texture(landColor,uv);
 if(src.a<.1||params.z>.5)return src;
 vec3 d=vec3(2.*uv-1.,texture(landZ,uv).r*2.-1.);
 vec3 p=focus.xyz+rightAxis*d.x*camera.z+up*(d.y-focus.w)*camera.z/camera.w-eye*d.z*70.;
 if(p.z<-.36)return src;
 float len=clamp((5.2-p.z)/max(.11,eye.z),.0,12.);
 float dl=len/12.,opacity=0.;
 vec3 mist=mix(vec3(.87,.95,.979),vec3(.41,.61,.79),night);
 float lowFog=weather.x;
 for(int i=0;i<12;i++){
 vec3 a=p+eye*(float(i)+.35)*dl;
 vec2 loc=(a.xy+vec2(.0,12.))/vec2(40.,24.);
 if(min(loc.x,loc.y)<0.||max(loc.x,loc.y)>1.)break;
 vec4 f=texture(hydroMap,loc);
 float height=a.z-(f.b*7.083333/max(.03,f.a)-1.);
 float plume=f.g*exp(-max(0.,height)*2.28)*smoothstep(-.35,.06,height);
 float density=.91*plume+.20*lowFog*exp(-abs(a.z-2.)*.54);
 if(density>.001){
 float volume=noise(a.xy*1.2+vec2(a.z*.72-clockTime*.51,a.z*.37-clockTime*.13));
 opacity+=density*dl*(.29+1.2*volume);
 }
 }
 vec3 result=mix(src.rgb,mist,1.-exp(-opacity));
 if(rain>.01){
 vec2 xy=vec2(uv.x,uv.y/camera.w);
 result+=rain*(.36*streak(xy,164.,12.)+.22*streak(xy,248.,16.)+.22*streak(xy,359.,23.))*mist;
 }
 return vec4(result,1.);
}
void main(){
 if(pass==1){frag=vec4(1.);return;}
 float A=camera.x,B=camera.y;
 eye=vec3(sin(A)*cos(B),cos(A)*cos(B),sin(B));rightAxis=vec3(cos(A),-sin(A),0.);up=cross(rightAxis,eye);
 sun=normalize(solar.xyz);night=solar.w;dusk=params.w;cloud=weather.y;rain=weather.z;clockTime=weather.w;
 skyColor=mix(mix(vec3(.59,.81,.97),vec3(1.,.68,.40),dusk),vec3(.06,.135,.29),night);
 vec2 uvScreen=gl_FragCoord.xy/max(vec2(1.),vec2(textureSize(landColor,0)));
 if(pass==3){frag=atmosphere(uvScreen);return;}
 vec3 n=-safe(cross(dFdx(pos),dFdy(pos)));
 float lam=max(dot(n,sun),0.);
 float shade=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
 float z=texture(shadowMap,lightUV.xy+vec2(float(i),float(j))/2048.).r;
 shade+=step(lightUV.z-.00052-.00062*(1.-lam),z)/9.;}
 float t=params.x,x=pos.x,y=pos.y,z=pos.z;
 vec3 c=col;
 vec2 mapUV=(pos.xy+vec2(0.,12.))/vec2(40.,24.);
 vec4 wet=texture(hydroMap,mapUV);
 float moisture=max(wet.r*(1.-smoothstep(.05,.45,pos.z-(wet.b*7.083333/max(.02,wet.a)-1.))*(wet.a>.01?1.:0.)),rain*.82);
 if(kind==3.){
 float band=z+.36*sin(x*.48+y*.75)+.21*sin(x*.29-y*.22)+fb(vec2(x+y,z)*1.3)*.44;
 c*=.75+.34*noise(vec2(x+y,band*9.))+.18*step(.65,fract(band*1.3));
 c*=.41+.59*smoothstep(-2.,1.3,z);
 }
 if(kind==2.){
 vec2 q=vec2(x+y,z);c*=.85+.16*fb(q*18.)+.055*noise(q*2.);
 if(col.g>.52&&col.b>.4)c*=.77+.23*smoothstep(.0,.06,min(fract(q.x*1.8),fract(z*2.6)));
 }
 if(kind==6.||kind==4.){
 vec2 uv=abs(n.z)>.69?pos.xy:vec2(abs(n.x)>abs(n.y)?y:x,z);
 float a=fb(uv*2.1),b=noise(uv*18.),r=.62*a+.38*b;
 float slope=1.-abs(n.z);
 vec3 sand=mix(vec3(.32,.26,.21),vec3(.89,.77,.59),r);
 vec3 moss=mix(vec3(.14,.245,.139),vec3(.58,.64,.255),fb(uv*1.5));
 vec3 rock=mix(vec3(.20,.24,.265),vec3(.62,.6,.52),a);
 rock*=.79+.28*b+.11*sin((z+a*.3)*18.);
 c=mix(sand,moss,smoothstep(.9,1.65,z+r*.52-(x<14.?2.:0.)));
 c=mix(c,rock,smoothstep(.15,.48,slope+a*.11+max(0.,z-4.)*.12));
 c=mix(c,vec3(.84,.92,.965),smoothstep(6.1,7.,z+1.05*a-slope*2.));
 if(kind==4.)c=rock;
 c*=.86+.26*b;
 if(kind==4.){
 float crack=abs(fract(2.8*z+.26*sin(x*5.)+.21*noise(uv*7.))-.5);
 c*=.71+.23*smoothstep(.005,.068,crack)+.15*noise(uv*8.);
 }
 }
 if(kind!=1.){
 float metal=kind==7.?.78:(kind==2.&&col.r>.8&&col.g<.5?.44:.015);
 float rough=kind==7.?.27:(kind==2.?.58:.84);
 if(kind==4.||kind==6.||kind==2.){
 rough=mix(rough,.19,moisture);c*=1.-.32*moisture;
 float gr=kind==4.?.26:.08;
 n=safe(n+gr*vec3(noise(pos.xy*18.)-.5,noise(pos.zy*15.)-.5,.0));
 }
 float fogShadow=cloud*noise(pos.xy*.19+clockTime*.09);
 vec3 lin=microfacet(c,n,rough,metal,shade*(1.-fogShadow));
 float lightOn=sat(night+.55*dusk+.3*cloud);
 if(lightOn>.02)lin+=glow(pos)*lightOn*vec3(1.,.49,.14)*(.16+c*.78);
 if(kind==8.)lin+=vec3(1.,.47,.09)*(.10+lightOn*1.7);
 if(kind==5.)lin+=col*(.5+.62*night);
 c=encodeTone(lin);
 if(kind==9.)c=mix(vec3(.86,.97,1.),vec3(.29,.58,.79),night);
 }else{
 vec2 vel=col.yz;float speed=length(vel),depth=col.x;
 float moving=smoothstep(.1,2.5,speed);
 vec2 p=pos.xy;
 float a=flow(p,vel,t),b=flow(p.yx*1.64,vel.yx,t);
 float w=noise(p*vec2(8.,17.)+a*4.-vel*.22);
 float amp=.075+.43*moving+.24*rain;
 vec3 N=safe(vec3((a-.5)*amp,(b-.5)*amp,1.)+(n-vec3(0.,0.,1.))*.24);
 vec3 R=reflect(-eye,N);
 vec3 refr=refract(-eye,N,.75188);
 float fres=.055+.9*pow(1.-sat(dot(eye,N)),3.);
 vec3 bg=texture(landColor,uvScreen).rgb;
 vec3 coord=vec3(uvScreen,gl_FragCoord.z);
 vec3 reflection=ray(R,coord,skyColor,14.);
 vec3 bed=ray(refr,coord,bg,5.);
 vec3 attenuation=exp(-vec3(3.28,1.54,1.32)*depth/max(.48,-refr.z));
 float fr=speed/sqrt(9.81*max(.03,depth));
 vec3 water=mix(vec3(.015,.64,.64),vec3(.018,.245,.32),smoothstep(.05,2.1,depth));
 water*=mix(vec3(1.),vec3(.16,.38,.61),night)*(.68+.32*shade)*(.86+.23*a);
 c=mix(water,bed,attenuation);
 c+=vec3(.28,.34,.20)*(1.-smoothstep(.0,.59,depth))*pow(1.-abs(2.*a-1.),8.)*(1.-night)*shade;
 float spec=pow(max(0.,dot(R,sun)),142.);
 c=mix(c,reflection,min(.89,fres+.17*(1.-moving)))+vec3(1.,.83,.58)*spec*(1.-cloud)*shade;
 c+=vec3(1.,.54,.12)*night*glow(pos)*(.38+b);
 float foam=smoothstep(.565,.81,.55*a+.33*b+.12*w)*min(1.3,fr*.82);
 foam+=moving*(1.-smoothstep(.015,.115,depth))*(a+.25);
 foam+=wet.g*.85*smoothstep(.33,.74,b*.75+w*.25);
 c=mix(c,mix(vec3(.87,.98,1.),vec3(.24,.46,.64),night),sat(foam)*.89);
 if(abs(n.z)<.15)c=mix(vec3(.018,.18,.235),vec3(.02,.51,.52),smoothstep(0.,3.,z))*(1.-.58*night);
 if(params.z>.5){
 float f=params.z<1.5?clamp(depth/2.5,0.,1.):clamp(speed/6.,0.,1.);
 c=mix(vec3(.08,.12,.42),vec3(.01,.87,.86),smoothstep(.0,.53,f));
 c=mix(c,params.z<1.5?vec3(.91,1.,.75):vec3(1.,.34,.05),smoothstep(.52,1.,f));
 }
 }
 float dist=dot(vec3(20.,0.,2.)-pos,eye);
 if(kind!=1.||params.z<.5)c=mix(c,skyColor,smoothstep(-5.,25.,dist)*(.087+.07*dusk));
 frag=vec4(c,1.);
}
