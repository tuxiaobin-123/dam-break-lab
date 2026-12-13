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
function sky(){
 let h=skyHour,m=Math.floor(h*60)%60;
 $('solarTime').textContent=String(Math.floor(h)%24).padStart(2,'0')+':'+String(m).padStart(2,'0');
 $('sun').value=h;
 let day=Math.sin((h-6)*Math.PI/12);
 let col=day<-.14?'#182841':day<.34?'#604b47':'#264659';
 $('zone').style.setProperty('--sky',col)
}
function toggleCycle(active){cycle=active;$('cycle').classList.toggle('on',cycle);$('cycle').textContent=cycle?'停驻':'昼夜'}
$('cycle').onclick=()=>toggleCycle(!cycle);
$('sun').oninput=()=>{toggleCycle(false);skyHour=+$('sun').value;sky();display()};
$('climate').onchange=()=>{wind=$('climate').selectedIndex!==0;display()};
$('rainNight').onclick=()=>{
 toggleCycle(false);$('color').selectedIndex=0;skyHour=19.45;$('climate').selectedIndex=3;wind=true;sky();view('home')
};
$('reflect').onclick=()=>{
 toggleCycle(false);skyHour=17.95;$('climate').selectedIndex=0;wind=false;$('color').selectedIndex=0;sky();seek(0);view('reservoir')
};
function fallback(f){
 let c=$('map');c.hidden=false;c.width=current.nx;c.height=current.ny;
 let p=c.getContext('2d'),colors=p.createImageData(c.width,c.height),d=colors.data;
 for(let i=0;i<current.z.length;i++){
 let a=clamp(current.z[i]/6,0,1),h=f.D[3*i],v=Math.hypot(f.D[3*i+1],f.D[3*i+2]);
 let b=h<cut?[168-78*a,149-35*a,115+10*a]:$('color').selectedIndex===2?[v*40,205,250-v*31]:[15,210-51*h,208-30*h];
 d.set([...b,255],4*i)
 }
 p.putImageData(colors,0,0);$('caption').textContent='当前浏览器未启用 WebGL 2 · 二维俯视';
}
function display(){
 if(!current)return;
 let f=current.frames[idx],mode=$('color').selectedIndex;
 $('timeLabel').textContent=f.t.toFixed(2)+' s';$('time').value=idx;
 $('area').innerHTML=f.area.toFixed(1)+' <em>m²</em>';
 $('front').innerHTML=f.front.toFixed(2)+' <em>m</em>';
 $('wall').textContent=f.front>=40?'已到下游边界':'移坝处 x = 14 m';
 $('speed').innerHTML=f.speed.toFixed(2)+' <em>m/s</em>';
 let er=Math.abs(f.volume/current.stats.V-1);
 $('drift').textContent=er<1e-15?'< 1e-15':er.toExponential(1);
 $('bar').hidden=!mode;$('unit').textContent=mode===1?'2.5+ m':'6+ m/s';
 $('swatch').style.background='linear-gradient(90deg,#141f6b,#03dedb,'+(mode===1?'#e6ffbf':'#ff570d')+')';
 let chart=$('curve'),w=chart.clientWidth,h=chart.clientHeight,p=chart.getContext('2d');
 chart.width=w*2;chart.height=h*2;p.scale(2,2);p.font='11px system-ui';
 const x=i=>5+i*(w-12)/K,top=Math.max(1,...current.frames.map(f=>f.area)),y=i=>h-8-current.frames[i].area/top*(h-31);
 p.fillStyle='#9fbcca';p.fillText('下游淹没面积　'+f.area.toFixed(1)+' m²',4,12);
 for(let j=0;j<=6;j++){p.fillStyle='#22424e';p.fillRect(x(j*20),19,1,h-24)}
 for(let k of [K,idx]){
 p.beginPath();for(let i=0;i<=k;i++)p.lineTo(x(i),y(i));
 p.lineWidth=2;p.strokeStyle=k===idx?'#5aebd0':'#427080';p.stroke();p.lineTo(x(k),h-6);p.lineTo(x(0),h-6);p.fillStyle=k===idx?'#3be5cb27':'#2a5b692a';p.fill()
 }
 p.fillStyle='#64e9d5';p.beginPath();p.arc(x(idx),y(idx),3.6,0,7);p.fill();
 if(!program){fallback(f);return}
 let ratio=Math.min(2,+$('quality').value,3840/Math.max(1,canvas.clientWidth),Math.sqrt(4300000/Math.max(1,canvas.clientWidth*canvas.clientHeight))),cw=Math.max(1,Math.round(canvas.clientWidth*ratio)),ch=Math.max(1,Math.round(canvas.clientHeight*ratio));
 if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
 let aspect=cw/ch,a=Math.abs(Math.sin(yaw)),b=Math.abs(Math.cos(yaw));
 let rad=Math.max(23.4,aspect*((20*a+12*b)*Math.sin(tilt)+5.1*Math.cos(tilt)))*1.045/zoom;
 renderScene(f,cw,ch,rad,mode)
}
function play(on){playing=on;position=idx;$('run').textContent=on?'Ⅱ 暂停':'▶ 播放'}
function show(d){
 let rebuild=!current||current.island!==d.island;current=d;previous=-1;
 if(rebuild&&gl)try{setup()}catch(e){program=null;console.warn(e)}
 $('loading').hidden=true;busy=false;display();
 if(!program){
 $('map').style.objectFit='contain';$('map').style.padding='64px 0';$('model').textContent='二维水深平面';
 document.querySelectorAll('nav button,#sun,#cycle,#climate,#reflect,#rainNight,#quality,#plus,#minus').forEach(e=>e.disabled=true)
 }
}
function load(){
 play(false);busy=true;$('loading').hidden=false;$('loading').textContent='正在计算水流…';
 let args=[+$('grid').value,+$('level').value,!$('island').selectedIndex];
 if(job)job.terminate();
 let local=()=>setTimeout(()=>show(simulate(...args)),20);
 try{
 let link=URL.createObjectURL(new Blob([source,'\nonmessage=e=>{let result=simulate(...e.data,"",n=>postMessage(n));postMessage(result,[result.z.buffer,...result.frames.map(f=>f.D.buffer)])}'],{type:'text/javascript'}));
 job=new Worker(link);job.onmessage=e=>{if(typeof e.data==='number')$('loading').textContent='正在求解二维浅水方程　'+Math.round(100*e.data/K)+'%';else{URL.revokeObjectURL(link);job.terminate();show(e.data)}};
 job.onerror=()=>{job.terminate();URL.revokeObjectURL(link);local()};job.postMessage(args)
 }catch(e){local()}
}
function view(v){
 auto=v==='fly';for(let s of ['fly','home','gateView','fork','topView','reservoir'])$(s).classList.toggle('on',s===v);
 if(v!=='manual'){
 [yaw,tilt,zoom,cx,cy,cz]=({home:[.41,.65,1,20,0,2],reservoir:[-1.15,.37,3.38,12.7,0,3.69],fly:[yaw,.68,1,20,0,2],gateView:[.89,.58,2.18,15.3,0,2.6],fork:[.21,.94,1.95,25.7,-.5,1.35],topView:[0,Math.PI/2,1,20,0,2]})[v]
 }
 display()
}
function animate(now){
 let dt=Math.min(140,now-last);last=now;let old=idx;
 if(!busy&&playing){position+=dt*.02*+$('rate').value;if(position>=K){if(loop)position%=K;else{idx=K;play(false)}}idx=Math.floor(position)}
 if(auto&&!busy){yaw+=dt*.00024;tilt=.66+.17*Math.sin(yaw*2)}
 if(!busy&&$('old').hidden!==false){
 if(cycle){skyHour=(skyHour+dt*.0006)%24;sky()}
 if((wind&&program)||playing)clock+=dt*.001;
 if(auto||cycle||(wind&&program)||idx!==old)display()
 }
 requestAnimationFrame(animate)
}
function seek(i){idx=clamp(Math.round(i),0,K);play(false);display()}
$('run').onclick=()=>{if(idx===K)idx=0;play(!playing);display()};
$('loop').onclick=()=>{$('loop').classList.toggle('on',loop=!loop)};
$('time').oninput=()=>seek(+$('time').value);$('zero').onclick=()=>seek(0);
$('curve').onclick=e=>seek((e.offsetX-5)*K/($('curve').clientWidth-12));
for(let key of ['fly','home','gateView','fork','topView','reservoir'])$(key).onclick=()=>view(key==='fly'&&auto?'manual':key);
for(let key of ['quality','color'])$(key).onchange=display;
for(let key of ['island','grid','level'])$(key).onchange=load;
function magnify(v){zoom=clamp(zoom*v,.7,4);display()}
$('plus').onclick=()=>magnify(1.22);$('minus').onclick=()=>magnify(1/1.22);
canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.001))};canvas.ondblclick=()=>view('home');
let px,py;
canvas.onpointerdown=e=>{view('manual');canvas.setPointerCapture(e.pointerId);px=e.clientX;py=e.clientY};
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){yaw+=(e.clientX-px)*.007;tilt=clamp(tilt+(e.clientY-py)*.006,.15,Math.PI/2);px=e.clientX;py=e.clientY;display()}};
$('full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen()};
$('settings').onclick=()=>{
 if(!current)return;play(false);let {stats:s,level,nx,ny}=current;
 $('report').textContent='本次计算使用 '+nx+' × '+ny+' 网格，上游初始水位 '+level+' m，初始体积 '+s.V.toFixed(3)+' m³。共 '+s.steps+' 步，121 帧中最大相对水量偏差 '+s.drift.toExponential(2)+'。计算中最小水深 '+s.min.toFixed(4)+' m。';
 $('stats').innerHTML=checks.slice(2,6).map(r=>'<tr><td>'+(r.island?'有岛':'无主岛')+'</td><td>'+r.res*40+' × '+r.res*24+'</td><td>'+r.samples[3].front.toFixed(2)+' m</td><td>'+r.samples[3].area.toFixed(2)+' m²</td></tr>').join('');
 $('check').textContent='静水试验的最大伪流速为 '+checks[0].peak.toExponential(2)+' m/s。平床对称试验的最大横向速度为 '+checks[1].lat+' m/s。不同网格的波前位置仍有差异。V1.1 的 Ritter 基准只检验独立的一维工况。';
 $('verify').showModal()
};
$('ok').onclick=()=>$('verify').close();
$('legacyBtn').onclick=()=>{play(false);auto=false;$('fly').classList.remove('on');$('old').hidden=false;if(!$('legacy').srcdoc)$('legacy').srcdoc=new TextDecoder().decode(Uint8Array.from(atob(original),s=>s.charCodeAt(0)))};
$('back').onclick=()=>{$('old').hidden=true;display()};
function download(name,url){let a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)}
function save(data,name){
 download('Valley_'+current.nx+'_'+current.level+'_'+(current.island?'island':'clear')+'_'+name+'.csv',URL.createObjectURL(new Blob([data],{type:'text/csv'})))
}
$('saveSeries').onclick=()=>save('t_s,volume_m3,area_m2,front_m,max_speed_ms,max_h_m\n'+current.frames.map(f=>[f.t,f.volume,f.area,f.front,f.speed,f.hmax].join(',')).join('\n'),'series');
$('csv').onclick=()=>{
 if(!current||busy)return;let {dx,nx,z,frames}=current,{t,D}=frames[idx];
 let lines=['t_s,x_m,y_m,bed_m,h_m,u_ms,v_ms,wet'];
 for(let i=0;i<z.length;i++)lines.push([t,dx*(i%nx+.5),dx*(Math.floor(i/nx)+.5)-12,z[i],D[i*3],D[i*3+1],D[i*3+2],+(D[i*3]>=cut)].join(','));
 save(lines.join('\n'),'frame'+idx)
};
$('snap').onclick=()=>{
 if(!current)return;let src=program?canvas:$('map'),e=document.createElement('canvas');e.width=src.width;e.height=src.height;let c=e.getContext('2d');c.fillStyle='#102330';c.fillRect(0,0,e.width,e.height);c.drawImage(src,0,0);c.fillStyle='#fff';c.font='bold '+e.width*.016+'px sans-serif';c.fillText('DamBreak Lab    /    2D SWE    •    '+current.frames[idx].t.toFixed(2)+' s',e.width*.025,e.height*.085);e.toBlob(b=>download('Valley_'+idx+'.png',URL.createObjectURL(b)))
};
window.onresize=display;
window.onkeydown=e=>{if(!$('old').hidden||$('verify').open||e.target.matches('input,select,button'))return;if(e.code==='Space'){e.preventDefault();$('run').click()}else if(e.code==='ArrowRight')seek(idx+1);else if(e.code==='ArrowLeft')seek(idx-1)};
sky();load();requestAnimationFrame(animate)
