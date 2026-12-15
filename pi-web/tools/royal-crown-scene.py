"""Render the original Clipi Emerald Crown. Use Blender in background mode.

Set CLIPI_CROWN_FRAMES to a writable directory, run this script with Blender,
then pass the resulting frame directory to royal-crown-package.py.
"""
import bpy, math, os, random
from mathutils import Vector
from pathlib import Path

OUT=Path(os.environ.get('CLIPI_CROWN_FRAMES','royal-crown-frames'))
OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=28
scene.cycles.use_denoising=False
scene.cycles.max_bounces=3
scene.cycles.diffuse_bounces=1
scene.cycles.glossy_bounces=2
scene.render.resolution_x=264
scene.render.resolution_y=368
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA'
scene.render.film_transparent=True
scene.render.fps=16
scene.frame_start,scene.frame_end=1,98
scene.view_settings.view_transform='AgX'
scene.world.use_nodes=True
world=scene.world.node_tree.nodes.get('Background')
world.inputs['Color'].default_value=(.24,.28,.33,1)
world.inputs['Strength'].default_value=.54

def material(name,color,metal=0,rough=.34,emission=0):
    mat=bpy.data.materials.new(name);mat.use_nodes=True
    m=mat.node_tree.nodes.get('Principled BSDF')
    m.inputs['Base Color'].default_value=(*color,1)
    m.inputs['Metallic'].default_value=metal
    m.inputs['Roughness'].default_value=rough
    if emission:
        m.inputs['Emission Color'].default_value=(*color,1)
        m.inputs['Emission Strength'].default_value=emission
    return mat

gold=material('Champagne gold',(.81,.44,.113),.78,.265)
bright=material('Polished edge',(1,.70,.30),.62,.21)
patina=material('Deep brass',(.38,.145,.035),.69,.34)
jade=material('Deep emerald',(.018,.30,.186),.35,.24)
jade2=material('Jade enamel',(.028,.15,.142),.55,.25)
dark=material('Basalt',(.028,.045,.062),.41,.32)
jade_light=material('Emerald light',(.05,.85,.49),.15,.28,1.3)
champagne=material('Warm sparkle',(1,.62,.21),.1,.25,2.5)

def root(name):
    ob=bpy.data.objects.new(name,None)
    scene.collection.objects.link(ob)
    return ob

def finish(ob,mat,parent=None):
    ob.data.materials.append(mat)
    ob.parent=parent
    return ob

def cylinder(name,parent,p,r,d,ma,r2=None,vertices=64):
    if r2 is None:bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=d,location=p)
    else:bpy.ops.mesh.primitive_cone_add(vertices=vertices,radius1=r,radius2=r2,depth=d,location=p)
    o=bpy.context.object;o.name=name
    mod=o.modifiers.new('Polished corners','BEVEL');mod.width=min(.025,d*.15);mod.segments=2
    o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return finish(o,ma,parent)

def cube(name,parent,p,dimensions,ma,width=.035):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p)
    o=bpy.context.object;o.name=name;o.scale=dimensions
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    mod=o.modifiers.new('Edge','BEVEL');mod.width=width;mod.segments=3
    o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return finish(o,ma,parent)

def ring(name,parent,p,r,t,ma):
    bpy.ops.mesh.primitive_torus_add(major_segments=64,minor_segments=12,location=p,major_radius=r,minor_radius=t)
    bpy.context.object.name=name
    return finish(bpy.context.object,ma,parent)

def gem(name,parent,p,dimensions,ma):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1,location=p)
    o=bpy.context.object;o.name=name;o.scale=dimensions
    return finish(o,ma,parent)

def tube(name,parent,coords,thickness,ma):
    curve=bpy.data.curves.new(name,'CURVE');curve.dimensions='3D';curve.resolution_u=12
    curve.bevel_depth=thickness;curve.bevel_resolution=2
    seg=curve.splines.new('POLY');seg.points.add(len(coords)-1)
    for p,coord in zip(seg.points,coords):p.co=(*coord,1)
    ob=bpy.data.objects.new(name,curve);scene.collection.objects.link(ob)
    return finish(ob,ma,parent)

crown=root('Crown')
terminal=root('Basalt and inlay')
cylinder('Octagonal plinth',terminal,(0,0,.06),1.44,.17,dark,1.32,8)
cylinder('Polished brass foot',terminal,(0,0,.17),1.31,.07,patina,1.25,8)
cylinder('Green engraved stone',terminal,(0,0,.24),1.24,.09,jade2,1.17,8)
ring('Fine inner inlay',terminal,(0,0,.291),.93,.015,bright)
ring('Outer inlay',terminal,(0,0,.29),1.09,.011,gold)
for j in range(12):
    a=j*math.tau/12
    cube('Twelve faceted markers',terminal,(1.01*math.sin(a),1.01*math.cos(a),.294),(.038,.038,.013),jade_light,.005)

# Create a curved crown shell with five individually carved peaks.
count=120
peaks=[1.02,.75,.58,.58,.75]
verts=[]; polys=[]
for i in range(count):
    a=math.tau*i/count
    phase=i/count*5+.5
    j=math.floor(phase)
    u=phase%1
    peak=max(0,1-abs(u-.5)*2)**1.7*peaks[j%5]
    height=.31+peak
    radius=1.06+peak*.075
    x,y=math.sin(a),-math.cos(a)
    verts.extend([(1.01*x,1.01*y,.02),(radius*x,radius*y,height),((radius-.077)*x,(radius-.077)*y,height-.018),(.933*x,.933*y,.02)])
for i in range(count):
    a=i*4;b=((i+1)%count)*4
    for k in range(4):
        polys.append((a+k,b+k,b+(k+1)%4,a+(k+1)%4))
mesh=bpy.data.meshes.new('Carved crown shell');mesh.from_pydata(verts,[],polys);mesh.update()
shell=bpy.data.objects.new('Five-point crown',mesh);scene.collection.objects.link(shell)
finish(shell,gold,crown);shell.data.materials.append(patina);shell.data.materials.append(bright)
for poly in mesh.polygons: poly.material_index=2 if poly.index%4==1 else 1 if poly.index%4==2 else 0
edge=shell.modifiers.new('Polished crest','BEVEL');edge.width=.018;edge.segments=2
shell.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
ring('Base molding',crown,(0,0,.028),1.006,.048,bright)
ring('Enamel band lower edge',crown,(0,0,.117),1.025,.021,jade)
ring('Beaded inner edge',crown,(0,0,.192),1.034,.022,bright)
for i in range(20):
    a=i*math.tau/20
    gem('Inset emerald',crown,(1.037*math.sin(a),-1.037*math.cos(a),.145),(.060,.060,.066),jade if i%2 else jade_light)
for j,h in enumerate(peaks):
    a=j*math.tau/5
    r=1.07+h*.075
    gem('Crest setting',crown,(r*math.sin(a),-r*math.cos(a),.34+h),(.091,.091,.067),bright)
    gem('Onyx-green crest jewel',crown,(r*math.sin(a),-r*math.cos(a),.44+h),(.069,.069,.098),jade)
gem('Center jewel setting',crown,(0,-1.079,.525),(.259,.085,.281),patina)
gem('Center jewel frame',crown,(0,-1.142,.525),(.225,.09,.24),bright)
gem('Emerald signet',crown,(0,-1.208,.525),(.172,.121,.185),jade)
for side in (-1,1):
    tube('Vine engraving',crown,[(0.16*side,-1.086,.31),(.27*side,-1.033,.25),(.39*side,-.994,.28),(.49*side,-.943,.36)],.017,patina)

left=root('Left gate'); right=root('Right gate')
for direction,g in [(-1,left),(1,right)]:
    x=1.39*direction
    for z,wide in [(.20,.30),(1.93,.26)]:
        cube('Gate collar',g,(x,0,z),(wide,.32,.145),gold)
    cube('Jade column',g,(x,0,1.10),(.198,.21,1.69),jade2)
    cube('Narrow gold inlay',g,(x,-.119,1.1),(.034,.024,1.54),bright,.008)
    cube('Jade gate lamp',g,(x,-.15,1.77),(.087,.092,.13),jade_light,.023)
    tube('Chamfered lintel',g,[(x,0,1.96),(x*.92,0,2.21),(x*.74,0,2.45),(x*.47,0,2.59),(x*.19,0,2.65)],.052,gold)
    tube('Thin edge of lintel',g,[(x-.09*direction,-.05,1.97),(x*.88,-.05,2.18),(x*.70,-.05,2.37),(x*.45,-.05,2.52),(x*.16,-.05,2.58)],.014,bright)
    gem('Crownstone tip',g,(x*.18,0,2.65),(.071,.079,.11),jade)

rng=random.Random(879)
sparkles=[]
for i in range(24):
    theta=rng.random()*math.tau
    z=rng.uniform(.32,2.54)
    r=rng.uniform(.88,1.64)
    size=rng.uniform(.014,.032)
    particle=gem('Warm motes',None,(r*math.cos(theta),r*math.sin(theta),z),(size,size,size*1.6),champagne if i%3 else jade_light)
    sparkles.append((particle,theta,z,r,size,i))

def aim(ob,target):
    ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()

bpy.ops.object.camera_add(location=(3.1,-10,5.1))
cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=5.03
aim(cam,(0,0,1.31));scene.camera=cam

def panel(name,loc,power,color,size):
    bpy.ops.object.light_add(type='AREA',location=loc)
    o=bpy.context.object;o.name=name;o.data.energy=power;o.data.color=color;o.data.shape='DISK';o.data.size=size
    aim(o,(0,0,1))
panel('Warm key',(-3.4,-4.9,6.4),660,(1,.78,.48),4.7)
panel('Cool fill',(4,-4,3.1),530,(.49,.79,1),4.0)
panel('Mint rim',(0,2.7,4.8),700,(.34,1,.73),3.6)
panel('Neutral reflector',(0,-1.5,6.6),290,(1,.97,.84),2.0)

def keyed(ob,t,location,scale,turn=0):
    ob.location=location; ob.scale=(scale,)*3;ob.rotation_euler.z=turn
    for key in ['location','scale','rotation_euler']:ob.keyframe_insert(data_path=key,frame=t)

for frame,scale,z,ang in [(1,.001,.44,-.9),(13,.45,.55,-.65),(30,1.01,1.02,-.24),(50,1.08,.91,.15),(77,1.03,.91,.45),(89,.89,.88,.59),(98,.001,1.21,.82)]:
    keyed(crown,frame,(0,0,z),scale,ang)
for frame,scale,z in [(1,.001,.13),(14,1.04,0),(31,1,0),(79,1,0),(88,.86,0),(98,.001,.18)]:
    keyed(terminal,frame,(0,0,z),scale,-.195)
for direction,g in [(-1,left),(1,right)]:
    for frame,spread,scale in [(1,.36,.001),(16,.03,.78),(28,0,.98),(48,.11,1),(77,.14,.99),(90,.32,.69),(98,.50,.001)]:
        keyed(g,frame,(direction*spread,.21,0),scale,0)
for o,theta,z,r,s,i in sparkles:
    for frame,offset,factor in [(1,0,0),(16,.08,.12),(32,.3,.95),(55,.69,1),(82,1.10,.54),(98,1.39,0)]:
        a=theta+offset*(.86+i%4*.09)
        p=(r*math.cos(a),r*math.sin(a),z+offset*.28)
        o.location=p;o.scale=(s*max(.001,factor),s*max(.001,factor),s*max(.001,factor)*1.7)
        o.keyframe_insert(data_path='location',frame=frame);o.keyframe_insert(data_path='scale',frame=frame)

scene.render.filepath=str(OUT/'crown-')
if os.environ.get('CLIPI_CROWN_STILL'):
    scene.frame_set(55)
    scene.render.filepath=str(OUT/'test.png')
    bpy.ops.render.render(write_still=True)
else:
    bpy.ops.render.render(animation=True)
