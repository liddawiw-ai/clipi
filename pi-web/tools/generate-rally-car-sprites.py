# Optional developer-only source model for the six original competition car renders.
# Run from pi-web with Blender background mode; production uses pre-rendered WebP data.
import bpy, math, os
from mathutils import Vector
from math import sin,cos,pi
scene=bpy.context.scene
def material(name,rgba,metal=0,rough=.4):
    m=bpy.data.materials.new(name);m.diffuse_color=(*rgba,1);m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*rgba,1)
    b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough
    return m
def cube(name,pos,scale,mat,bevel=.04):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos);o=bpy.context.object;o.name=name;o.dimensions=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(mat)
    if bevel:
        m=o.modifiers.new('Rounded edge','BEVEL');m.width=bevel;m.segments=3
        m=o.modifiers.new('Weighted shading','WEIGHTED_NORMAL')
    return o
def cylinder(name,pos,rad,depth,mat,axis='x'):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=rad,depth=depth,location=pos,rotation=(0,pi/2,0) if axis=='x' else (pi/2,0,0))
    o=bpy.context.object;o.name=name;o.data.materials.append(mat)
    m=o.modifiers.new('Rounded edge','BEVEL');m.width=.04;m.segments=3
    for p in o.data.polygons:p.use_smooth=True
    return o
def rings(name,sections,mat,bevel=.04):
    # Cross-sections: y, half-width, bottom height, shoulder height, shoulder half-width.
    vs=[]
    for y,w,b,t,s in sections:
        vs += [(-w*.86,y,b),(-w,y,b+.12),(-w,y,t-.15),(-s,y,t),(s,y,t),(w,y,t-.15),(w,y,b+.12),(w*.86,y,b)]
    fs=[]
    for k in range(len(sections)-1):
        for j in range(8):fs.append((8*k+j,8*k+(j+1)%8,8*(k+1)+(j+1)%8,8*(k+1)+j))
    fs += [tuple(range(7,-1,-1)),tuple(range((len(sections)-1)*8,len(sections)*8))]
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(vs,[],fs);mesh.update();o=bpy.data.objects.new(name,mesh);scene.collection.objects.link(o);o.data.materials.append(mat)
    mod=o.modifiers.new('Rounded edges','BEVEL');mod.width=bevel;mod.segments=3;mod=o.modifiers.new('Weighted shading','WEIGHTED_NORMAL')
    return o
def look(o,at):o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
def light(name,position,power,size,color):
    dat=bpy.data.lights.new(name,'AREA');dat.energy=power;dat.shape='DISK';dat.size=size;dat.color=color
    obj=bpy.data.objects.new(name,dat);scene.collection.objects.link(obj);obj.location=position;look(obj,(0,0,.7))
def build(style,color,accent):
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    paint=material('Paint',color,.6,.24);trim=material('Racing livery',accent,.28,.3)
    glass=material('Tinted laminated glass',(.025,.06,.09),.45,.18)
    black=material('Rubber',(.014,.016,.019),0,.65);carbon=material('Carbon fibre',(.025,.028,.035),.15,.38)
    alloy=material('Alloy',(.28,.31,.36),.8,.23);red=material('Tail lamps',(.8,.012,.034),.28,.18)
    emit=red.node_tree.nodes.get('Principled BSDF');emit.inputs['Emission Color'].default_value=(1,.015,.025,1);emit.inputs['Emission Strength'].default_value=.8
    raid=style==2;gt=style==1
    w=1.08 if raid else 1.04 if gt else .99
    top=1.02 if raid else .80 if gt else .88
    bottom=.44 if raid else .32
    for x in (-w*.94,w*.94):
        for y in (-1.35,1.32):
            cylinder('Wide competition tire',(x,y,.42),.41 if not raid else .48,.34,black)
            sign=1 if x>0 else -1
            cylinder('Brake rotor',(x+sign*.17,y,.42),.27,.04,alloy)
            cylinder('Wheel hub',(x+sign*.20,y,.42),.105,.055,carbon)
            for i in range(5):
                t=i*2*pi/5
                spoke=cube('Forged wheel spoke',(x+sign*.20,y+sin(t)*.17,.42+cos(t)*.17),(.04,.08,.29),alloy,.018)
                spoke.rotation_euler.x=-t
    rings('Sculpted body',[(-2.04,w*.89,bottom,top-.03,w*.79),(-1.76,w,bottom,top,w*.93),(-1.34,w*1.07,bottom,top+.035,w*.93),(-.38,w,bottom,top+.01,w*.90),(.83,w,bottom,top,w*.89),(1.6,w*1.01,bottom,top-.035,w*.85),(1.98,w*.91,bottom+.04,top-.13,w*.76)],paint,.10)
    cabTop=1.77 if raid else 1.38 if gt else 1.58
    rear=-1.04 if gt else -1.36
    rings('Cabin glass',[(rear,w*.73,top-.04,top+.03,w*.70),(rear+.52,w*.69,top-.02,cabTop-.08,w*.52),(.57,w*.64,top-.02,cabTop-.08,w*.50),(1.19,w*.71,top-.03,top+.01,w*.68)],glass,.045)
    rings('Painted roof',[(rear+.40,w*.56,cabTop-.12,cabTop,w*.50),(.57,w*.55,cabTop-.12,cabTop,w*.49)],paint,.05)
    # Thick pillars and side skirts, stripe and bodywork livery.
    for x in [-w*.67,w*.67]:
        pillar=cube('Rear pillar',(x,rear+.27,(top+cabTop)/2),(.10,.085,cabTop-top+.08),paint,.024)
        pillar.rotation_euler.x=-.50
    for x in [-w*.96,w*.96]:
        cube('Rally side skirt',(x,0,bottom+.06),(.14,2.5,.16),carbon,.035)
    for x in [-.13,.13]:
        cube('Roof stripes',(x,.04,cabTop+.012),(.16,.84,.025),trim,.012)
        cube('Rear deck stripes',(x,-1.77,top+.022),(.16,.40,.025),trim,.01)
    cube('Tail panel',(0,-2.035,top-.22),(1.64,.07,.26),carbon,.045)
    for x in [-.67,.67]:
        cube('Recessed LED tail lamp',(x,-2.084,top-.18),(.45,.075,.145),red,.035)
        cube('Inner tail lamp',(x,-2.125,top-.167),(.33,.026,.035),red,.009)
        cylinder('Chrome exhaust',(x,-2.085,bottom+.055),.09,.20,alloy,'y')
        cylinder('Exhaust inner',(x,-2.19,bottom+.055),.064,.022,carbon,'y')
    cube('Rear badge',(0,-2.087,top-.17),(.15,.03,.058),alloy,.012)
    cube('Number recess',(0,-2.092,top-.30),(.45,.035,.12),alloy,.018)
    cube('Carbon splitter',(0,-2.01,bottom-.05),(1.83,.42,.14),carbon,.05)
    for x in [-.53,-.27,0,.27,.53]:
        cube('Diffuser fin',(x,-2.13,bottom-.05),(.05,.32,.18),carbon,.015)
    wingZ=cabTop-.25 if not raid else top+.43
    for x in [-.60,.60]:cube('Wing mounts',(x,-1.68,(top+wingZ)/2),(.10,.18,wingZ-top+.10),carbon,.025)
    wing=cube('Aerodynamic spoiler',(0,-1.72,wingZ),(2.00,.48,.105),carbon,.035);wing.rotation_euler.x=.10
    for x in [-.99,.99]:cube('Wing end plate',(x,-1.72,wingZ),(.075,.54,.20),paint,.025)
    if raid:
        cube('Roof light bar',(0,.54,cabTop+.09),(1.30,.20,.14),carbon,.03)
        for x in [-.48,-.16,.16,.48]:cube('Roof LEDs',(x,.67,cabTop+.09),(.24,.05,.09),alloy,.02)
    light('Warm rim',(-4,-4,6),1400,4,(1,.84,.68));light('Sky key',(3,1,7),1900,5,(.62,.79,1));light('Rear fill',(0,-6,3),800,4,(1,.98,.95))
    dat=bpy.data.cameras.new('Camera');cam=bpy.data.objects.new('Camera',dat);scene.collection.objects.link(cam);cam.location=(.0,-9,3.9);look(cam,(0,-.34,.86));dat.type='ORTHO';dat.ortho_scale=3.8;scene.camera=cam
    scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=48;scene.cycles.use_denoising=False;scene.render.film_transparent=True
    scene.render.resolution_x=320;scene.render.resolution_y=224;scene.render.resolution_percentage=100
    scene.world.color=(.35,.35,.35)
    scene.view_settings.view_transform='AgX'
colors=[(0,(.025,.32,.29),(.9,.45,.05)),(1,(.48,.035,.018),(.9,.60,.07)),(2,(.13,.12,.42),(.45,.77,.72)),(0,(.65,.34,.025),(.85,.68,.25)),(1,(.34,.045,.43),(.85,.40,.66)),(2,(.025,.14,.48),(.70,.84,.96))]
os.makedirs("rally-render",exist_ok=True)
for idx,(style,color,trim) in enumerate(colors):
    build(style,color,trim)
    scene.render.filepath=os.path.join(os.getcwd(),f'rally-render/car-{idx}.png')
    bpy.ops.render.render(write_still=True)
