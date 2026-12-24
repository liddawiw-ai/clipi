"""Original, reproducible 3D spaceship assets for the fictional arcade game.
Run: blender -b -t 4 -P pi-web/tools/render-sky-guardian-sprites.py -- /tmp/guardian-art
Output: four transparent square PNG masters. Convert to WebP for the game.
"""
import bpy, math, os, sys
from mathutils import Vector

OUT=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/guardian-art'
os.makedirs(OUT,exist_ok=True)

def material(name,color,metal=0.6,rough=.3,emission=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    n=m.node_tree.nodes.get('Principled BSDF')
    n.inputs['Base Color'].default_value=(*color,1)
    n.inputs['Metallic'].default_value=metal;n.inputs['Roughness'].default_value=rough
    if emission:
        n.inputs['Emission Color'].default_value=(*color,1);n.inputs['Emission Strength'].default_value=emission
    return m

def finish(obj,mat,bevel=.045):
    obj.data.materials.append(mat)
    if bevel:
        b=obj.modifiers.new('Machined edges','BEVEL');b.width=bevel;b.segments=3
        b.affect='EDGES'
        mod=obj.modifiers.new('Weighted normals','WEIGHTED_NORMAL');mod.keep_sharp=True
    return obj

def cub(loc,dim,mat,bevel=.045,angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    obj=bpy.context.object;obj.scale=dim
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);obj.rotation_euler[2]=angle
    return finish(obj,mat,bevel)

def prism(points,z,depth,mat,bevel=.06):
    verts=[(x,y,z-depth/2) for x,y in points]+[(x,y,z+depth/2) for x,y in points]
    N=len(points);faces=[tuple(range(N-1,-1,-1)),tuple(range(N,2*N))]
    faces += [(i,(i+1)%N,(i+1)%N+N,i+N) for i in range(N)]
    mesh=bpy.data.meshes.new('armor mesh');mesh.from_pydata(verts,[],faces);mesh.update()
    obj=bpy.data.objects.new('armor plate',mesh);bpy.context.collection.objects.link(obj)
    return finish(obj,mat,bevel)

def mirrored(points,z,d,mat,b=.05):
    for side in (-1,1):
        prism([(side*x,y) for x,y in (points if side==1 else points[::-1])],z,d,mat,b)

def cyl(loc,r,depth,mat,rot=(0,0,0),sides=24,bevel=.025):
    bpy.ops.mesh.primitive_cylinder_add(vertices=sides,radius=r,depth=depth,location=loc,rotation=rot)
    return finish(bpy.context.object,mat,bevel)

def setup(boss):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene;scene.render.engine='CYCLES'
    scene.cycles.samples=40;scene.cycles.use_denoising=False;scene.render.film_transparent=True
    scene.render.resolution_x=448 if boss else 256;scene.render.resolution_y=448 if boss else 256
    scene.render.resolution_percentage=100;scene.render.image_settings.color_mode='RGBA'
    scene.view_settings.view_transform='AgX'
    scene.world=bpy.data.worlds.new('Cool ambient reflections');scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.12,.18,.22,1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.48
    bpy.ops.object.camera_add(location=(0,-4.8,12))
    cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,.15))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO';cam.data.ortho_scale=9.4 if boss else 5.5;scene.camera=cam
    for loc,energy,size,col in [((-4,-4,7),1000,5,(.75,.88,1)),((4,1,5),1300,4,(1,.65,.43)),((0,5,5),900,3,(.45,.75,1)),((1,-5,3),450,3,(1,.88,.75))]:
        bpy.ops.object.light_add(type='AREA',location=loc)
        l=bpy.context.object;l.data.energy=energy;l.data.shape='DISK';l.data.size=size;l.data.color=col
        l.rotation_euler=(Vector((0,0,0))-l.location).to_track_quat('-Z','Y').to_euler()
    return scene


def aircraft(name,dark_color,teal_color,steel_color,energy_color,canopy_color,wing,wing_panel,hero=False):
    scene=setup(True);scene.camera.data.ortho_scale=8.8
    scene.render.resolution_x=512 if hero else 384;scene.render.resolution_y=scene.render.resolution_x
    dark=material("Polished midnight ceramic",dark_color,.7,.21)
    teal=material("Jade accent",teal_color,.65,.20)
    steel=material("Brushed aluminum",steel_color,.88,.21)
    carbon=material("Carbon",(.015,.025,.035),.55,.32)
    optic=material("Canopy optic",(.025,.15,.23),.7,.10)
    emiss=material("Aurora energy",energy_color,.15,.18,3)
    glasslight=material("Canopy glow",canopy_color,.35,.18,1.2)
    prism([(-.65,-2.6),(.65,-2.6),(.94,-1.28),(.77,.55),(.41,2.35),(0,3.15),(-.41,2.35),(-.77,.55),(-.94,-1.28)],0,.62,carbon,.13)
    prism([(-.52,-2.47),(.52,-2.47),(.77,-1.17),(.64,.46),(.34,2.28),(0,3.02),(-.34,2.28),(-.64,.46),(-.77,-1.17)],.32,.35,steel,.09)
    prism([(-.33,-2.32),(.33,-2.32),(.46,-1.05),(.38,1.20),(.22,2.16),(0,2.78),(-.22,2.16),(-.38,1.2),(-.46,-1.05)],.54,.18,dark,.06)
    mirrored(wing,-.08,.24,steel,.10)
    mirrored(wing_panel,.10,.13,dark,.06)
    mirrored([(1.05,-.12),(1.56,-.50),(2.95,-1.53),(1.83,-1.28)],.19,.06,teal,.03)
    mirrored([(.56,-1.40),(1.35,-1.82),(1.57,-2.77),(.98,-2.47),(.59,-2.24)],.12,.18,steel,.07)
    mirrored([(.6,-1.5),(.97,-1.76),(1.26,-2.49),(.81,-2.22)],.27,.06,dark,.02)
    prism([(-.43,-.75),(.43,-.75),(.47,.44),(.30,1.11),(0,1.48),(-.30,1.11),(-.47,.44)],.68,.44,optic,.14)
    prism([(-.27,-.60),(.27,-.60),(.31,.37),(.17,.86),(0,1.02),(-.17,.86),(-.31,.37)],.91,.07,glasslight,.06)
    for side in [-1,1]:
        cub((side*.44,-1.79,.18),(.55,1.10,.44),dark,.13)
        cyl((side*.44,-2.32,.18),.21,.34,steel,(math.pi/2,0,0))
        cyl((side*.44,-2.48,.18),.151,.065,emiss,(math.pi/2,0,0))
        cub((side*1.85,-1.12,.18),(.62,.075,.08),emiss,.02,-side*.54)
        for i in range(4): cub((side*(1.04+i*.12),-.70-i*.12,.25),(.17,.035,.025),carbon,.012,-side*.55)
        cub((side*.56,-.93,.49),(.09,.60,.045),teal,.03)
        cub((side*.23,2.05,.56),(.05,.25,.025),emiss,.012)
    scene.render.filepath=os.path.join(OUT,name+'.png');bpy.ops.render.render(write_still=True)

def dreadnought():
    scene=setup(True);scene.camera.data.ortho_scale=10.7
    scene.render.resolution_x=640;scene.render.resolution_y=640;scene.cycles.samples=48
    obsidian=material("Obsidian ceramic",(.018,.026,.040),.68,.25)
    red=material("Crimson alloy",(.30,.018,.045),.72,.24)
    steel=material("Milled edge",(.21,.27,.34),.85,.24)
    black=material("Deep hull",(.012,.018,.025),.5,.31)
    amber=material("Fire core",(1,.15,.035),.15,.20,3.2)
    scarlet=material("Crimson optic",(1,.045,.1),.2,.20,2.3)
    prism([(-.82,2.10),(.82,2.10),(1.26,.83),(1.03,-.75),(.47,-2.02),(0,-2.56),(-.47,-2.02),(-1.03,-.75),(-1.26,.83)],0,.66,obsidian,.18)
    prism([(-.70,1.84),(.70,1.84),(1.03,.72),(.81,-.67),(.28,-1.92),(0,-2.24),(-.28,-1.92),(-.81,-.67),(-1.03,.72)],.42,.38,red,.11)
    mirrored([(1.05,1.47),(2.0,2.27),(3.31,1.95),(4.68,.65),(4.96,-.85),(3.67,-.63),(3.11,-1.95),(2.42,-.86),(1.1,-.8)],-.03,.44,obsidian,.13)
    mirrored([(1.3,1.35),(2.12,2.04),(3.11,1.72),(4.42,.55),(4.63,-.52),(3.51,-.34),(2.96,-1.54),(2.29,-.61),(1.44,-.47)],.28,.22,red,.09)
    mirrored([(1.44,1.34),(2.25,1.91),(3.0,1.55),(3.54,.78),(2.59,.52),(2.15,-.34),(1.51,-.11)],.48,.23,steel,.08)
    mirrored([(1.62,1.19),(2.28,1.64),(2.85,1.39),(3.15,.90),(2.50,.76),(2.00,.14),(1.62,.28)],.65,.12,black,.05)
    mirrored([(2.03,1.35),(2.37,1.52),(2.65,1.3),(2.81,1.14),(2.39,1.09),(2.04,.66),(1.85,.72)],.74,.06,scarlet,.025)
    mirrored([(3.34,1.11),(4.22,.48),(4.45,-.23),(3.78,-.02),(3.37,-.41),(3.10,.0)],.45,.12,steel,.05)
    mirrored([(3.47,.74),(4.02,.45),(4.14,.11),(3.75,.28),(3.40,.08)],.56,.045,scarlet,.021)
    prism([(-.79,.75),(0,1.48),(.79,.75),(.83,-.08),(.43,-.66),(0,-.98),(-.43,-.66),(-.83,-.08)],.65,.47,steel,.12)
    prism([(-.64,.7),(0,1.25),(.64,.7),(.69,-.07),(.31,-.51),(0,-.71),(-.31,-.51),(-.69,-.07)],.94,.20,black,.06)
    prism([(-.49,.47),(0,.82),(.49,.47),(.35,.04),(0,-.17),(-.35,.04)],1.08,.16,scarlet,.08)
    prism([(-.23,.32),(0,.54),(.23,.32),(0,.02)],1.19,.07,amber,.03)
    mirrored([(.24,-.53),(.60,-.27),(.67,-.80),(.33,-1.45),(.19,-1.0)],.71,.16,steel,.04)
    for side in [-1,1]:
        for i in range(5):cub((side*(1.3+i*.13),.44-i*.11,.67),(.07,.30,.055),black,.015,-side*.46)
        for i in range(3):cub((side*(2.53+i*.18),.47-i*.12,.57),(.06,.21,.043),amber,.013,-side*.43)
        for x,y in [(3.31,.54),(3.80,.17),(2.84,-.45),(1.32,.81)]:cyl((side*x,y,.45),.05,.035,steel,sides=10)
        cyl((side*1.22,1.64,.31),.24,.42,obsidian,(math.pi/2,0,0))
        cyl((side*1.22,1.86,.31),.17,.05,scarlet,(math.pi/2,0,0))
    scene.render.filepath=os.path.join(OUT,'boss.png');bpy.ops.render.render(write_still=True)

aircraft('hero',(.025,.065,.11),(.018,.30,.33),(.43,.53,.57),(.12,1,.64),(.07,.75,1),[(.56,.88),(.88,.56),(3.22,-1.63),(3.50,-2.10),(1.62,-1.79),(.62,-2.18)],[(.75,.47),(1.2,.05),(3.16,-1.63),(3.27,-1.79),(1.74,-1.44),(.95,-1.80)],True)
aircraft('crimson',(.23,.025,.045),(.48,.14,.025),(.53,.34,.18),(1,.26,.10),(.97,.35,.15),[(.56,.88),(.94,.66),(2.80,-.65),(3.40,-1.45),(3.02,-1.74),(1.80,-1.43),(.62,-2.18)],[(.75,.47),(1.3,.12),(2.96,-1.26),(2.82,-1.45),(1.55,-1.21),(.95,-1.80)])
aircraft('phantom',(.035,.035,.095),(.20,.12,.40),(.25,.32,.47),(.58,.39,1),(.52,.38,1),[(.56,1.09),(1.25,.68),(3.47,-.55),(3.68,-1.39),(2.5,-2.12),(1.23,-1.78),(.62,-2.39)],[(.75,.70),(1.4,.26),(3.2,-.58),(3.41,-1.30),(2.42,-1.77),(1.15,-1.56)])
aircraft('gold',(.27,.14,.025),(.37,.20,.04),(.67,.47,.18),(1,.78,.25),(1,.75,.30),[(.56,1.06),(1.15,1.43),(2.12,.68),(3.39,-1.27),(2.51,-1.86),(1.48,-1.36),(.62,-2.18)],[(.75,.90),(1.15,1.10),(1.94,.38),(2.99,-1.12),(2.36,-1.51),(1.31,-1.15)])
aircraft('bat',(.22,.027,.022),(.42,.07,.035),(.40,.36,.34),(1,.15,.08),(.95,.30,.12),[(.56,1.14),(.92,.68),(2.57,.05),(3.30,-.47),(2.78,-1.81),(1.46,-1.62),(.62,-2.23)],[(.75,.75),(1.30,.40),(2.74,-.32),(2.75,-.84),(2.16,-1.35),(1.12,-1.33)])
aircraft('glitch',(.16,.035,.22),(.34,.11,.45),(.43,.40,.54),(.8,.22,1),(.76,.32,1),[(.56,1.17),(1.11,.88),(2.11,.93),(3.20,-.11),(3.44,-1.67),(2.59,-1.60),(1.65,-1.33),(.62,-2.19)],[(.75,.8),(1.25,.64),(1.90,.62),(2.96,-.23),(3.08,-1.40),(1.42,-1.20)])
aircraft('fuzz',(.11,.15,.18),(.24,.22,.10),(.50,.54,.59),(1,.76,.14),(.96,.68,.18),[(.56,.88),(.85,.65),(3.16,-.32),(3.53,-1.32),(2.74,-2.15),(1.40,-1.70),(.62,-2.25)],[(.75,.51),(1.27,.26),(2.95,-.33),(3.23,-1.26),(2.60,-1.81),(1.35,-1.51)])
dreadnought()
