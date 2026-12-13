"""Blender 4.3+ Cycles renderer. Input is the lab's exported geometry."""
import bpy,os,sys,numpy as np,math,json
from mathutils import Vector
from pathlib import Path
root=Path(os.environ.get('LAB_DATA','build')).resolve()
scene=bpy.context.scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=int(os.environ.get('SPP','8'))
scene.cycles.use_denoising=False
scene.cycles.max_bounces=2
scene.cycles.diffuse_bounces=1
scene.cycles.glossy_bounces=1
scene.cycles.transmission_bounces=2
scene.cycles.use_adaptive_sampling=False
scene.render.use_persistent_data=True
scene.render.resolution_x=int(os.environ.get('WIDTH','1280'))
scene.render.resolution_y=scene.render.resolution_x*9//16
scene.render.resolution_percentage=100
scene.render.film_transparent=False
scene.render.image_settings.file_format='PNG'
scene.render.fps=24
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
world=bpy.data.worlds.new('Alpine skylight');scene.world=world;world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.41,.58,.81,1)
world.node_tree.nodes['Background'].inputs[1].default_value=.82
def light(name,kind,loc,energy,col,sz):
 L=bpy.data.lights.new(name,kind);L.energy=energy;L.color=col
 obj=bpy.data.objects.new(name,L);scene.collection.objects.link(obj);obj.location=loc
 obj.rotation_euler=(Vector((20,0,1))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
 if kind=='SUN':L.angle=sz
 else:L.shape='DISK';L.size=sz
light('Amber key','SUN',(2,7,15),4.1,(1,.81,.53),.12)
light('Rim light','AREA',(29,-18,21),3200,(.48,.8,1),17)
def material(name,rough=.7,metal=0,color=None):
 m=bpy.data.materials.new(name);m.use_nodes=True
 n=m.node_tree.nodes;l=m.node_tree.links
 p=n.get('Principled BSDF')
 p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if color:p.inputs['Base Color'].default_value=(*color,1)
 else:
  a=n.new('ShaderNodeVertexColor');a.layer_name='Tint';a.location=(-310,155);l.new(a.outputs[0],p.inputs[0])
 return m,p
rock,_=material('Stratified valley')
steel,_=material('Painted steel',.32,.33)
lamp,p=material('Warm glazing',.16,.08,(1,.51,.11));p.inputs['Emission Color'].default_value=(1,.41,.12,1);p.inputs['Emission Strength'].default_value=2.3
spray,sp=material('Aerated spray',.31,.02,(.67,.87,.95))
sp.inputs['Emission Color'].default_value=(.5,.79,1,1)
sp.inputs['Emission Strength'].default_value=.36
water,p=material('River | depth and Froude tint',.19,.12)
p.inputs['IOR'].default_value=1.333
p.inputs['Coat Weight'].default_value=.38
p.inputs['Coat Roughness'].default_value=.09
p.inputs['Transmission Weight'].default_value=.09
n=water.node_tree.nodes;l=water.node_tree.links
tex=n.new('ShaderNodeTexNoise');tex.location=(-690,-210);tex.inputs['Scale'].default_value=5.;tex.inputs['Detail'].default_value=3
coord=n.new('ShaderNodeTexCoord');coord.location=(-900,-210)
l.new(coord.outputs['Object'],tex.inputs[0])
bump=n.new('ShaderNodeBump');bump.location=(-320,-260)
bump.inputs['Strength'].default_value=.38;bump.inputs['Distance'].default_value=.046
l.new(tex.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs[0],p.inputs['Normal'])
flo,_=material('Gallery plinth',.72,0,(.015,.033,.05))
bpy.ops.mesh.primitive_plane_add(size=600,location=(20,0,-2.18));floor=bpy.context.object;floor.name='Slate backdrop';floor.data.materials.append(flo)
def obj(name,source,dynamic=False):
 a=np.fromfile(root/source,np.float32).reshape(-1,7)
 verts=np.ascontiguousarray(a[:,:3]);colors=a[:,3:6].copy();kind=a[:,6];mat=np.zeros(len(a)//3,np.int32)
 if dynamic:
  # The web renderer is double-sided. Orient the top faces consistently
  # before smoothing shared normals. Preserve all elevations and cell values.
  t=verts.reshape(-1,3,3)
  down=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])[:,2]<0
  t[down]=t[down,::-1]
  c=colors.reshape(-1,3,3);c[down]=c[down,::-1]
  h,u,v=colors.T;speed=np.hypot(u,v)
  foam=np.clip((speed/(np.sqrt(np.maximum(.05,h)*9.81))-.65)*.135,0,.48)*np.clip((.84-h)*1.5,0,1)
  deep=np.clip(h*.68,.0,1)
  colors=np.array([.008+.008*deep,.355-.29*deep,.341-.18*deep]).T
  colors+=(np.array([.87,.97,1.])-colors)*foam[:,None]
  colors=np.float32(colors)
 else:
  colors=colors**2.2
  x,y,z=verts.T
  grass=np.column_stack((.157+.065*np.sin(x*1.1),.26+.079*np.sin(y*1.4),.055+.036*np.sin(z)))
  color=np.where((z<1.4)[:,None],[.54,.36,.207],grass)
  color=np.where((z>4.42)[:,None],[.245,.249,.241],color)
  color=np.where((z>6.7)[:,None],[.86,.9,.95],color)
  colors[kind==6]=color[kind==6]
  colors[kind==4]=[.231,.206,.169]
  colors[kind==3]*=(.6+.25*np.sin(6.1*z[kind==3]+np.sin(x[kind==3])))[:,None]
  mat[np.isin(kind[::3],[7,2])]=1;mat[np.isin(kind[::3],[5,8])]=2
 me=bpy.data.meshes.new(name)
 indices=np.arange(len(a),dtype='i')
 if dynamic:
  verts,indices=np.unique(verts,axis=0,return_inverse=True)
  indices=indices.astype('i').ravel()
  drops=np.fromfile(root/source.replace('mesh/','mesh/spr'),np.float32).reshape(-1,7)
  indices=np.r_[indices,np.arange(len(drops),dtype='i')+len(verts)]
  verts=np.vstack((verts,drops[:,:3]))
  colors=np.vstack((colors,drops[:,3:6]))
  mat=np.r_[mat,np.ones(len(drops)//3,dtype='i')]
 me.vertices.add(len(verts));me.vertices.foreach_set('co',verts.ravel())
 me.loops.add(len(indices));me.loops.foreach_set('vertex_index',indices)
 me.polygons.add(len(mat));me.polygons.foreach_set('loop_start',np.arange(0,len(indices),3,dtype='i'))
 me.update()
 attr=me.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='CORNER')
 attr.data.foreach_set('color',np.column_stack((colors,np.ones(len(indices),dtype='f'))).astype('f').ravel())
 if dynamic:
  me.materials.append(water);me.materials.append(spray)
  me.polygons.foreach_set('material_index',mat)
  me.polygons.foreach_set('use_smooth',mat==0)
 else:
  for m in [rock,steel,lamp]:me.materials.append(m)
  me.polygons.foreach_set('material_index',mat)
 o=bpy.data.objects.new(name,me);scene.collection.objects.link(o)
 return o
ground=obj('Valley • infrastructure','base.bin');gate=obj('Gate','gate.bin')
cam=bpy.data.cameras.new('35 mm');camera=bpy.data.objects.new('Camera',cam);scene.collection.objects.link(camera);scene.camera=camera
def view(loc,aim,lens):
 camera.location=loc;camera.rotation_euler=(Vector(aim)-Vector(loc)).to_track_quat('-Z','Y').to_euler();cam.lens=lens;cam.clip_end=400
def shot(k):
 if k<32:view((29-k*.14,15-k*.14,10.8+k*.08),(14+k*.071,0,2.25),36)
 elif k<82:view((35-(k-32)*.18,12,14+(k-32)*.08),(21+(k-32)*.15,0,1.03),31)
 else:view((23+(k-82)*.54,36,39-(k-82)*.26),(20,0,1.35),30)
def draw(k):
 gate.hide_render=k!=0
 ob=obj('Flow %03d'%k,'mesh/%s.bin'%k,True);shot(k)
 scene.render.filepath=str(Path('frames/%03d.png'%k).resolve());bpy.ops.render.render(write_still=True)
 bpy.data.meshes.remove(ob.data,do_unlink=True)
def keyvis(o,frame,hidden):
 for key in ('hide_render','hide_viewport'):
  setattr(o,key,hidden);o.keyframe_insert(data_path=key,frame=frame)
def save_project(out):
 scene.frame_start=1;scene.frame_end=121;scene.render.fps=12
 scene.render.use_persistent_data=False
 keyvis(gate,1,False);keyvis(gate,2,True)
 for k in range(121):
  ob=obj('Flow %03d | %.2f s'%(k,k/20),'mesh/%s.bin'%k,True)
  ob['time_seconds']=k/20
  if k:keyvis(ob,1,True)
  keyvis(ob,k+1,False)
  if k<120:keyvis(ob,k+2,True)
  shot(k)
  camera.keyframe_insert(data_path='location',frame=k+1)
  camera.keyframe_insert(data_path='rotation_euler',frame=k+1)
  cam.keyframe_insert(data_path='lens',frame=k+1)
 for k,label in [(1,'01  RELEASE'),(33,'02  BIFURCATION'),(83,'03  VALLEY')]:
  scene.timeline_markers.new(label,frame=k)
 scene.frame_set(65)
 scene.render.filepath='//renders/'
 for screen in bpy.data.screens:
  for area in screen.areas:
   if area.type=='VIEW_3D':
    view3=area.spaces.active;view3.region_3d.view_perspective='CAMERA'
    view3.overlay.show_overlays=False;view3.shading.color_type='VERTEX'
 scene['model']='2D Rusanov finite volumes | 160 x 96 | no friction | 1.18x vertical display'
 scene['notice']='Time = (frame - 1) * 0.05 s. Scene playback at 12 fps. Educational use.'
 bpy.ops.wm.save_as_mainfile(filepath=str(Path(out).resolve()),compress=True)
if __name__=='__main__':
 args=sys.argv[sys.argv.index('--')+1:]
 if args[0]=='blend':save_project(args[1])
 elif args[0]=='top':
  gate.hide_render=True
  obj('Flow 060','mesh/60.bin',True)
  camera.location=(24.8,0,35)
  camera.rotation_euler=(0,0,math.pi/2)
  cam.type='ORTHO'
  cam.ortho_scale=25.2
  scene.render.resolution_x=720
  scene.render.resolution_y=810
  scene.render.filepath=str(Path(args[1]).resolve())
  bpy.ops.render.render(write_still=True)
 else:
  Path('frames').mkdir(exist_ok=True)
  for k in (range(121) if args[0]=='all' else map(int,args)):draw(k)
