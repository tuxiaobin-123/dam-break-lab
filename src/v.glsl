#version 300 es
precision highp float;
layout(location=0) in vec3 p;
layout(location=1) in vec3 color;
layout(location=2) in float mat;
uniform vec4 camera,focus;
uniform vec4 solar;
uniform highp int pass;
out vec3 col,pos,lightUV;
flat out float kind;
void main(){
 col=color;kind=mat;pos=p;
 if(pass==3){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);return;}
 vec3 s=p-vec3(20.,0.,1.);
 vec3 sun=normalize(solar.xyz),r=normalize(vec3(sun.y,-sun.x,0.)),u=cross(r,sun);
 vec3 light=vec3(dot(s,r)/25.,dot(s,u)/25.,-dot(s,sun)/42.);
 lightUV=light*.5+.5;
 float a=camera.x,b=camera.y;
 vec3 v=vec3(sin(a)*cos(b),cos(a)*cos(b),sin(b)),h=vec3(cos(a),-sin(a),0.);
 vec3 d=p-focus.xyz;
 gl_Position=pass==1?vec4(light,1.):vec4(dot(d,h)/camera.z,dot(d,cross(h,v))*camera.w/camera.z+focus.w,-dot(d,v)/70.,1.);
}