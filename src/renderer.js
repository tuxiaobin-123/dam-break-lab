const $=s=>document.getElementById(s);
let idx=65,playing=false,auto=false,loop=false,position=idx,last=0,yaw=.41,tilt=.65,zoom=1,cx=20,cy=0,cz=2,job,busy=true;
const canvas=$('world'),gl=canvas.getContext('webgl2',{alpha:true,antialias:false,preserveDrawingBuffer:true});
let program,ground,dam,water,shadow,previous=-1;
function makeProgram(fs){
 let p=gl.createProgram();
 for(let [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fs]]){
 let s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s)}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p
}
function mesh(data){
 let o={vao:gl.createVertexArray(),vbo:gl.createBuffer(),count:data.length/7};gl.bindVertexArray(o.vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,o.vbo);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
 for(let j=0;j<3;j++){gl.vertexAttribPointer(j,j===2?1:3,gl.FLOAT,false,28,j*12);gl.enableVertexAttribArray(j)}
 return o
}
function renderMesh(o){gl.bindVertexArray(o.vao);gl.drawArrays(gl.TRIANGLES,0,o.count)}
let dry,wet,depthFbo,drops,fieldTex,placeholder,lastSun='',skyHour=9.5,clock=0,cycle=false,wind=false;
function texUnit(i,id){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,id)}
function makeTex(w,h,d=false){
 let id=gl.createTexture();texUnit(0,id);
 gl.texImage2D(gl.TEXTURE_2D,0,d?gl.DEPTH_COMPONENT24:gl.RGBA8,w,h,0,d?gl.DEPTH_COMPONENT:gl.RGBA,d?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,null);
 for(let p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,d?gl.NEAREST:gl.LINEAR);
 for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
 return id
}
function target(w,h,depthOnly=false){
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
 const depth=makeTex(w,h,true);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
 let rgb=null;
 if(depthOnly){gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)}
 else{rgb=makeTex(w,h);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,rgb,0)}
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('framebuffer');
 return {fb,depth,rgb,w,h}
}
function freeTarget(t){if(t){gl.deleteFramebuffer(t.fb);gl.deleteTexture(t.rgb);gl.deleteTexture(t.depth)}}
function setup(){
 if(program){for(let o of [ground,dam,water,drops]){gl.deleteVertexArray(o.vao);gl.deleteBuffer(o.vbo)}
 freeTarget(depthFbo);gl.deleteProgram(program);gl.deleteTexture(fieldTex);gl.deleteTexture(placeholder)}
 build();ground=mesh(new Float32Array(base));base=[];dam=mesh(gateMesh());
 water=mesh(new Float32Array());drops=mesh(new Float32Array());
 depthFbo=target(2048,2048,true);placeholder=makeTex(1,1);fieldTex=makeTex(current.nx,current.ny);
 program=makeProgram(fragment);gl.useProgram(program);previous=-1;lastSun='';
 ['shadowMap','landColor','landZ','hydroMap'].forEach((key,i)=>gl.uniform1i(gl.getUniformLocation(program,key),i))
}
function setMesh(o,v){gl.bindBuffer(gl.ARRAY_BUFFER,o.vbo);gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);o.count=v.length/7}
function renderScene(f,cw,ch,rad,mode){
 const config=[[0,0,0],[.82,.29,0],[.16,.76,0],[.45,.88,.88]][$('climate').selectedIndex];
 const a=(skyHour-6)*Math.PI/12,day=Math.sin(a),night=clamp((.13-day)/.36,0,1);
 const vec=(k,...v)=>gl.uniform4f(gl.getUniformLocation(program,k),...v);
 vec('camera',yaw,tilt,rad,cw/ch);vec('focus',cx,cy,cz,0);
 vec('solar',-.90*Math.cos(a),.46,Math.max(.19,day),night);
 vec('params',f.t,f.area,mode,clamp(1.12-Math.abs(day)*1.6,0,1)*(1-night));
 vec('weather',...config,clock);
 if(!dry||dry.w!==cw||dry.h!==ch){freeTarget(dry);freeTarget(wet);dry=target(cw,ch);wet=target(cw,ch)}
 gl.enable(gl.DEPTH_TEST);
 const use=(p,out,w,h)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,out);gl.viewport(0,0,w,h);gl.uniform1i(gl.getUniformLocation(program,'pass'),p)};
 texUnit(0,placeholder);texUnit(1,placeholder);texUnit(2,placeholder);texUnit(3,fieldTex);
 if(previous!==idx){
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,current.nx,current.ny,0,gl.RGBA,gl.UNSIGNED_BYTE,field(f));
 setMesh(water,waterMesh(f));setMesh(drops,droplets(f));previous=idx
 }
 const stamp=skyHour+'_'+(idx===0);
 if(lastSun!==stamp){
 use(1,depthFbo.fb,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT);renderMesh(ground);if(!idx)renderMesh(dam);
 lastSun=stamp
 }
 texUnit(0,depthFbo.depth);use(2,dry.fb,cw,ch);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 renderMesh(ground);if(!idx)renderMesh(dam);
 gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,wet.fb);gl.blitFramebuffer(0,0,cw,ch,0,0,cw,ch,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
 use(0,wet.fb,cw,ch);texUnit(1,dry.rgb);texUnit(2,dry.depth);renderMesh(water);
 if(mode===0&&drops.count)renderMesh(drops);
 use(3,null,cw,ch);gl.disable(gl.DEPTH_TEST);texUnit(1,wet.rgb);texUnit(2,wet.depth);gl.bindVertexArray(null);
 gl.drawArrays(gl.TRIANGLES,0,3)
}
