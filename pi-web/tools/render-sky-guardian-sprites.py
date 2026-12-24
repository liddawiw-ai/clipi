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

def drone(kind):
    scene=setup(False)
    colors={'bat':(.42,.09,.035),'fuzz':(.23,.25,.31),'glitch':(.2,.09,.30)}
    glows={'bat':(1,.21,.055),'fuzz':(1,.75,.08),'glitch':(.82,.14,1)}
    hull=material('Ceramic alloy',colors[kind],.72,.25)
    silver=material('Machined titanium',(.40,.48,.51),.86,.24)
    black=material('Carbon black',(.021,.032,.045),.48,.31)
    vent=material('Dark steel',(.075,.11,.14),.9,.27)
    emiss=material('Energy',glows[kind],.2,.23,2.1)
    glass=material('Cockpit optic',(.018,.047,.08),.65,.12)
    # Main vehicle form, aerodynamic nose points screen-bottom.
    prism([(-.72,1.33),(.72,1.33),(1.05,.63),(.73,-.65),(0,-1.65),(-.73,-.65),(-1.05,.63)],0,.52,black,.12)
    prism([(-.57,1.25),(.57,1.25),(.80,.53),(.53,-.58),(0,-1.45),(-.53,-.58),(-.8,.53)],.29,.22,hull,.08)
    prism([(-.40,.95),(.4,.95),(.52,.28),(.28,-.30),(0,-.54),(-.28,-.3),(-.52,.28)],.49,.26,silver,.07)
    prism([(-.33,.74),(.33,.74),(.36,.22),(.23,-.04),(-.23,-.04),(-.36,.22)],.67,.15,glass,.06)
    cub((0,.1,.76),(.55,.11,.045),emiss,.012)
    if kind=='bat':
        wing=[(.67,1.10),(1.42,1.02),(2.17,.29),(2.34,-.48),(1.75,-.20),(1.45,-.98),(.92,-.57)]
    elif kind=='fuzz':
        wing=[(.65,1.13),(1.47,1.38),(2.08,.79),(2.10,-.62),(1.50,-1.05),(.84,-.6)]
    else:
        wing=[(.64,1.15),(1.20,1.60),(1.72,1.1),(2.30,1.25),(2.12,.20),(2.35,-.45),(1.60,-.99),(.72,-.57)]
    mirrored(wing,.02,.33,silver,.10)
    mirrored([(.8,.83),(1.55,.82),(1.84,.27),(1.62,-.34),(1.12,-.34)],.25,.18,hull,.07)
    mirrored([(.92,.55),(1.47,.56),(1.63,.30),(1.45,.18),(1.05,.21)],.38,.08,black,.026)
    for side in (-1,1):
        for i in range(4):cub((side*(1.10+i*.10),.45,.45),(.048,.17,.045),silver,.012,side*.22)
        cub((side*1.40,-.18,.41),(.47,.075,.04),emiss,.013,side*.14)
        for x,y in [(1.50,.73),(1.6,-.23),(.36,-.58)]:
            cyl((side*x,y,.39),.048,.04,vent,sides=10)
        cub((side*.75,1.04,.23),(.42,.79,.36),vent,.07)
        cyl((side*.75,1.46,.23),.15,.30,silver,(math.pi/2,0,0))
        cyl((side*.75,1.62,.23),.101,.035,emiss,(math.pi/2,0,0))
        cub((side*.28,-.78,.39),(.15,.27,.055),silver,.023,side*.23)
    scene.render.filepath=os.path.join(OUT,kind+'.png');bpy.ops.render.render(write_still=True)

def boss():
    scene=setup(True)
    hull=material('Crimson obsidian armor',(.24,.035,.06),.76,.28)
    silver=material('Titanium frame',(.32,.38,.43),.88,.25)
    black=material('Carbon body',(.022,.032,.042),.62,.32)
    vent=material('Steel details',(.065,.085,.12),.9,.29)
    red=material('Crimson engine', (1,.045,.1),.16,.25,2.7)
    amber=material('Amber core',(1,.38,.07),.14,.24,1.9)
    glass=material('Deep purple cockpit',(.055,.018,.075),.70,.14)
    # Curved, broad dreadnought with layered central spine and articulated wings.
    prism([(-1.1,2.5),(1.1,2.5),(1.45,.93),(1.27,-.95),(0,-2.55),(-1.27,-.95),(-1.45,.93)],0,.70,black,.16)
    prism([(-.87,2.25),(.87,2.25),(1.17,.94),(.93,-.72),(0,-2.15),(-.93,-.72),(-1.17,.94)],.43,.42,hull,.12)
    prism([(-.78,1.82),(.78,1.82),(.92,.65),(.58,-.15),(0,-.6),(-.58,-.15),(-.92,.65)],.77,.33,silver,.09)
    prism([(-.56,1.69),(.56,1.69),(.67,.77),(.32,.36),(-.32,.36),(-.67,.77)],.99,.19,glass,.08)
    cub((0,.56,1.11),(.90,.15,.045),red,.02)
    # Large sculpted engine bays and tapered wings with beveled geometry.
    mirrored([(1,1.75),(2.15,2.68),(3.55,1.9),(4.12,.42),(3.47,-.36),(3.12,-1.55),(2.22,-1.10),(1.30,-.60)],.0,.55,silver,.18)
    mirrored([(1.35,1.66),(2.25,2.25),(3.23,1.66),(3.71,.51),(3.13,-.26),(2.78,-1.13),(2.21,-.73),(1.59,-.38)],.4,.31,hull,.12)
    mirrored([(1.52,1.45),(2.10,1.97),(2.77,1.44),(2.68,.17),(2.22,-.54),(1.68,-.17)],.64,.31,black,.09)
    mirrored([(2.87,1.18),(3.22,1.35),(3.57,.48),(3.23,.0),(2.92,.19)],.67,.13,silver,.07)
    mirrored([(2.94,.83),(3.23,.97),(3.37,.47),(3.14,.14)],.77,.065,red,.025)
    for side in (-1,1):
        for i in range(6):
            cub((side*(1.78+i*.13),1.20-i*.06,.84),(.065,.34,.06),silver,.016,side*.28)
        for i in range(3):
            cub((side*(2.13+i*.17),-.05+i*.02,.81),(.095,.44,.05),amber,.016,side*.17)
        for x,y in [(2.75,1.55),(3.02,.8),(2.69,-.5),(1.7,.0),(1.4,1.4)]:
            cyl((side*x,y,.65),.066,.04,vent,sides=12)
        cub((side*2.10,1.65,.1),(.69,1.30,.57),black,.12,side*.14)
        cyl((side*2.14,2.29,.14),.25,.47,silver,(math.pi/2,0,0))
        cyl((side*2.14,2.53,.14),.18,.05,red,(math.pi/2,0,0))
        cub((side*.78,-1.18,.60),(.29,.78,.26),silver,.07,side*.32)
        cub((side*.77,-1.35,.78),(.09,.29,.04),amber,.01,side*.32)
    # Central core visible behind armored ribs.
    cyl((0,-.70,.65),.42,.18,silver,sides=12)
    cyl((0,-.70,.76),.31,.08,amber,sides=12)
    for side in (-1,1):
        for i in range(3):cub((side*(.43+i*.13),-.55+i*.26,.69),(.09,.22,.12),vent,.018)
    scene.render.filepath=os.path.join(OUT,'boss.png');bpy.ops.render.render(write_still=True)

for kind in ('bat','fuzz','glitch'): drone(kind)
boss()
