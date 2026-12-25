"""Original, reproducible Clipi Arena pre-rendered art. Blender 4.3.
Run: blender -b --factory-startup -t 7 -P pi-web/tools/generate-arena-realistic.py -- /tmp/arena-renders
No imported meshes, proprietary models, textures, or game assets.
"""
import bpy, math, random, sys, os, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
from math import sin, cos, pi, sqrt
OUT=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/arena-renders'
os.makedirs(OUT,exist_ok=True)
random.seed(1812)
SC=bpy.context.scene
SC.render.engine='CYCLES'
SC.cycles.samples=80; SC.cycles.use_denoising=False
SC.cycles.max_bounces=4;SC.cycles.diffuse_bounces=2;SC.cycles.glossy_bounces=2
SC.render.film_transparent=True;SC.render.image_settings.file_format='PNG';SC.render.image_settings.color_mode='RGBA'
SC.render.resolution_percentage=100;SC.render.threads_mode='FIXED';SC.render.threads=7
SC.view_settings.view_transform='AgX';SC.view_settings.look='AgX - Medium High Contrast'
SC.world.use_nodes=True;SC.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.57,.68,.78,1);SC.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.37

def clean():
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def rgba(rgb):return tuple(rgb)+(1,)
def mat(name,col,rough=.75,metal=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=rgba(col);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    m.diffuse_color=rgba(col);return m
def texture(name,colors,scale=20,bump=.08,rough=.8,detail=4,dist=.018):
    m=mat(name,colors[len(colors)//2],rough);n=m.node_tree.nodes;l=m.node_tree.links;p=n.get('Principled BSDF')
    co=n.new('ShaderNodeTexCoord');noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=scale;noise.inputs['Detail'].default_value=detail;noise.inputs['Roughness'].default_value=.378
    l.new(co.outputs['Generated'],noise.inputs['Vector'])
    ramp=n.new('ShaderNodeValToRGB');cr=ramp.color_ramp;cr.elements.remove(cr.elements[1])
    for i,cl in enumerate(colors):
        pos=.18+.68*i/max(1,len(colors)-1)
        el=cr.elements[0] if i==0 else cr.elements.new(pos)
        el.position=pos;el.color=rgba(cl)
    l.new(noise.outputs['Fac'],ramp.inputs['Fac']);l.new(ramp.outputs['Color'],p.inputs['Base Color'])
    micro=n.new('ShaderNodeTexNoise');micro.inputs['Scale'].default_value=145;micro.inputs['Detail'].default_value=2;l.new(co.outputs['Generated'],micro.inputs['Vector'])
    b=n.new('ShaderNodeBump');b.inputs['Strength'].default_value=bump;b.inputs['Distance'].default_value=dist;l.new(micro.outputs['Fac'],b.inputs['Height']);l.new(b.outputs['Normal'],p.inputs['Normal'])
    return m
def objmat(o,m):
    if m:o.data.materials.append(m)
    return o
def smooth(o):
    if o.type=='MESH':
        for p in o.data.polygons:p.use_smooth=True
    return o
def parent(o,p):
    if p:o.parent=p
    return o
def mesh(name,verts,faces,m,p=None,smooth_mesh=True):
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
    objmat(o,m);parent(o,p)
    return smooth(o) if smooth_mesh else o
def sphere(name,loc,scale,m,p=None,segments=20,rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=loc);o=bpy.context.object;o.name=name;o.scale=scale;objmat(o,m);parent(o,p);smooth(o);return o
def cube(name,loc,size,m,p=None,bevel=.008,rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        mod=o.modifiers.new('Rounded seams','BEVEL');mod.width=bevel;mod.segments=2
        o.modifiers.new('Weighted surface normals','WEIGHTED_NORMAL')
    if rot:o.rotation_euler=rot
    objmat(o,m);parent(o,p);return o
def ring(name,rings,m,p=None,N=28):
    verts=[];faces=[]
    for z,rx,ry,cx,cy in rings:
        for i in range(N):
            a=2*pi*i/N;verts.append((cx+rx*cos(a),cy+ry*sin(a),z))
    for j in range(len(rings)-1):
        for i in range(N):faces.append((j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i))
    faces.append(tuple(range(N-1,-1,-1)));faces.append(tuple((len(rings)-1)*N+i for i in range(N)))
    return mesh(name,verts,faces,m,p)
def limb(name,r1,r2,m,p=None):
    return ring(name,[(0,r1*.72,r1*.72,0,0),(.08,r1,r1,0,0),(.45,(r1+r2)*.55,(r1+r2)*.53,0,0),(.86,r2,r2,0,0),(1,r2*.78,r2*.78,0,0)],m,p,18)
def aim_limb(o,a,b):
    a=Vector(a);d=Vector(b)-a;o.location=a;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();o.scale=(1,1,d.length)
def cylinder(name,a,b,r1,r2,m,p=None,N=12):
    o=ring(name,[(0,r1,r1,0,0),(1,r2,r2,0,0)],m,p,N);aim_limb(o,a,b);return o
def point(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def lighting(target=(0,0,1),elev=4.5,dist=5,scale=2.22,res=(160,192)):
    bpy.ops.object.camera_add(location=(0,-dist,elev));cam=bpy.context.object;point(cam,target);cam.data.type='ORTHO';cam.data.ortho_scale=scale;SC.camera=cam
    def light(name,typ,loc,power,color,size):
        data=bpy.data.lights.new(name,typ);data.energy=power;data.color=color
        if typ=='AREA':data.shape='DISK';data.size=size
        o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);o.location=loc;point(o,target)
    light('Soft daylight','AREA',(-3,-4,7),800,(1,.91,.79),4.2)
    light('Sky bounce','AREA',(4,-1,5),340,(.66,.80,1),4)
    light('Back rim','AREA',(0,4,4),380,(.94,.97,1),3)
    SC.render.resolution_x,SC.render.resolution_y=res
    return cam
def anchor():
    p=world_to_camera_view(SC,SC.camera,Vector((0,0,0)))
    return [round(p.x*SC.render.resolution_x,2),round((1-p.y)*SC.render.resolution_y,2)]
def render(path):
    SC.render.filepath=os.path.join(OUT,path);bpy.ops.render.render(write_still=True)

# Human character, anatomically proportioned with an underlying joint chain,
# fabric bump and camouflage, fitted helmet, vest, utility pockets, straps.
def soldier():
    clean()
    camo=texture('Olive field cloth',[(.046,.054,.025),(.095,.105,.052),(.19,.195,.101),(.29,.27,.13),(.105,.13,.055)],8,.22,.88,3,.009)
    pants=texture('Dark field trousers',[(.035,.047,.025),(.075,.093,.04),(.155,.18,.073),(.21,.2,.102),(.09,.11,.06)],10,.19,.88,4,.009)
    camo.node_tree.nodes.get('Color Ramp').color_ramp.interpolation='EASE';pants.node_tree.nodes.get('Color Ramp').color_ramp.interpolation='EASE'
    armor=texture('Olive nylon padded vest',[(.018,.027,.018),(.034,.052,.025),(.072,.095,.041),(.11,.13,.06)],12,.17,.82,3,.007)
    strap=texture('Webbing straps',[(.022,.028,.025),(.038,.047,.035),(.071,.080,.057)],30,.23,.9,2,.004)
    boot=texture('Leather ankle boots',[(.022,.024,.022),(.038,.044,.037),(.07,.078,.059)],18,.15,.72,3,.005)
    rubber=mat('Grip soles',(.018,.022,.02),.9); buckle=mat('Dark buckles',(.11,.13,.12),.45,.35)
    skin=mat('Face skin',(.51,.29,.174),.63);darkskin=mat('Facial contours',(.24,.135,.082),.65)
    helmet=texture('Weathered composite helmet',[(.027,.035,.024),(.046,.059,.037),(.075,.096,.053),(.115,.127,.077)],17,.09,.65,3,.006)
    black=mat('Gloves and tinted visor',(.025,.032,.028),.45)
    pack=texture('Worn canvas daypack',[(.05,.064,.04),(.105,.128,.074),(.16,.18,.104)],14,.15,.84,3,.005)
    root=bpy.data.objects.new('Adult soldier animation root',None);bpy.context.collection.objects.link(root)
    # Pelvis and fitted upper body. 1.83 m nominal, realistically long legs.
    ring('Hip and uniform seat',[(.84,.12,.087,0,.015),(.92,.145,.103,0,0),(1.01,.133,.092,0,0)],pants,root)
    ring('Uniform torso',[(.96,.128,.09,0,0),(1.02,.119,.084,0,0),(1.13,.142,.092,0,0),(1.28,.171,.105,0,-.003),(1.42,.19,.099,0,0),(1.49,.153,.084,0,.008),(1.51,.093,.069,0,0)],camo,root)
    ring('Contoured protective vest',[(1.01,.126,.111,0,0),(1.095,.138,.119,0,0),(1.26,.164,.127,0,-.005),(1.39,.17,.115,0,0),(1.46,.13,.103,0,0)],armor,root)
    cube('Front chest plate',(0,-.114,1.275),(.235,.058,.245),armor,root,.022)
    for x in [-.075,0,.075]:
        cube('Utility vest pouch',(x,-.143,1.086),(.064,.064,.113),pack,root,.009)
        cube('Utility pouch flap',(x,-.182,1.121),(.062,.009,.035),strap,root,.004)
        cube('Utility pouch closure seam',(x,-.19,1.106),(.045,.007,.007),buckle,root,.001)
    for x in [-.107,.107]:
        cube('Chest shoulder harness',(x,-.101,1.403),(.038,.026,.161),strap,root,.005,rot=(.18,0,0))
        cube('Lateral buckle',(x,-.126,1.26),(.030,.024,.031),buckle,root,.003)
        cube('Vest side pouch',(x*1.36,.015,1.123),(.067,.105,.135),armor,root,.012)
    # Narrow visible belt, backpack with seams and two straps.
    ring('Waist belt',[(.968,.137,.103,0,0),(1.003,.136,.103,0,0)],strap,root)
    cube('Belt clasp',(0,-.109,.986),(.046,.017,.029),buckle,root,.004)
    cube('Canvas backpack',(0,.132,1.26),(.216,.133,.31),pack,root,.037)
    cube('Backpack lower pocket',(0,.196,1.18),(.172,.036,.12),armor,root,.017)
    for x in [-.065,.065]:
        cube('Pack compression strap',(x,.216,1.27),(.021,.01,.27),strap,root,.003)
        for zz in [1.19,1.23,1.27,1.31]:cube('Backpack stitched webbing',(x,.224,zz),(.042,.006,.011),strap,root,.002)
    ring('Neck',[(1.49,.05,.047,0,0),(1.565,.05,.045,0,-.002)],skin,root,20)
    ring('Anatomical head and cheek contour',[(1.566,.036,.041,0,-.018),(1.59,.060,.058,0,-.020),(1.624,.079,.073,0,-.01),(1.665,.083,.083,0,-.004),(1.705,.076,.079,0,0),(1.752,.048,.050,0,.006),(1.767,.013,.020,0,.006)],skin,root,36)
    sphere('Lower jaw and chin',(0,-.043,1.602),(.058,.048,.042),skin,root,28,16)
    sphere('Nose bridge',(0,-.087,1.650),(.015,.023,.025),skin,root,24,14)
    sphere('Nose tip',(0,-.105,1.64),(.019,.015,.012),skin,root,20,12)
    lip=mat('Natural muted lip color',(.29,.124,.083),.64)
    sphere('Lips',(0,-.084,1.605),(.029,.009,.0065),lip,root,20,10)
    for x in [-.083,.083]:sphere('Ear',(x,-.008,1.653),(.014,.017,.028),skin,root,12,8)
    for x in [-.034,.034]:
        sphere('Eye socket',(x,-.076,1.671),(.024,.012,.012),darkskin,root,20,10)
        sphere('Eye sclera',(x,-.086,1.674),(.016,.007,.006),mat('Natural warm sclera',(.43,.40,.31),.55),root,18,10)
        sphere('Eye iris',(x,-.092,1.674),(.0055,.0035,.0053),black,root,14,8)
        sphere('Eyebrow ridge',(x,-.080,1.687),(.022,.008,.006),darkskin,root,20,10)
    # Broad helmet dome with authentic-looking composite shape, rim, chin strap;
    # original generic fictional tactical attire without insignia.
    ring('Helmet shell',[(1.68,.101,.102,0,-.008),(1.70,.107,.111,0,-.005),(1.75,.103,.105,0,0),(1.795,.079,.083,0,.002),(1.826,.038,.045,0,.006),(1.835,.005,.007,0,.006)],helmet,root,36)
    ring('Helmet lower trim',[(1.688,.105,.108,0,-.006),(1.704,.108,.111,0,-.005)],strap,root,34)
    cube('Front helmet mount',(0,-.113,1.737),(.05,.023,.046),buckle,root,.007)
    for x in [-.09,.09]:
        cylinder('Chin strap',(x,-.012,1.698),(x*.55,-.044,1.587),.008,.008,strap,root,10)
        cube('Helmet side attachments',(x,-.003,1.706),(.024,.048,.035),buckle,root,.005)
        for y in [-.039,.037]:sphere('Helmet rivet',(x*1.13,y,1.711),(.005,.006,.006),buckle,root,12,8)
    # Jointed arms and legs with separate shoulder/hip, sleeves, elbow/knee
    # pads, forearms, gloves and sculpted boots.
    actors=[]
    for i,side in enumerate([-1,1]):
        uleg=limb('Thigh cloth',.078,.048,pants,root);lleg=limb('Shin cloth',.049,.034,pants,root)
        knee=sphere('Knee reinforcement',(0,0,0),(.050,.028,.061),armor,root,18,12)
        thighp=cube('Cargo pocket',(0,0,0),(.07,.045,.104),pants,root,.011)
        # Full foot and ankle based boot rather than a sphere.
        foot=bpy.data.objects.new('Boot transform',None);bpy.context.collection.objects.link(foot);parent(foot,root)
        cube('Ankle leather',(0,0,.045),(.092,.111,.12),boot,foot,.020)
        cube('Boot forebody',(0,-.058,.017),(.103,.176,.066),boot,foot,.027)
        cube('Boot grip outsole',(0,-.054,-.01),(.105,.184,.021),rubber,foot,.008)
        for z in [.025,.048,.067]:cube('Boot seams',(0,-.059,z),(.057,.009,.009),strap,foot,.003)
        uarm=limb('Upper uniform sleeve',.052,.037,camo,root);larm=limb('Fore uniform sleeve',.037,.027,camo,root)
        shoulder=sphere('Shoulder jacket',(0,0,0),(.060,.060,.064),camo,root,20,12)
        elbow=sphere('Elbow seam',(0,0,0),(.033,.031,.036),armor,root,16,10)
        glove=sphere('Gloved human fist',(0,0,0),(.032,.039,.039),black,root,20,12)
        thumb=sphere('Thumb glove',(0,0,0),(.016,.024,.020),black,root,14,10)
        actors.append((side,uleg,lleg,knee,thighp,foot,uarm,larm,shoulder,elbow,glove,thumb))
    def ik(hip,foot):
        h=Vector(hip);f=Vector(foot);d=f-h;dist=max(.001,min(.91,d.length));unit=d.normalized()
        L=.465;M=.455
        along=(L*L-M*M+dist*dist)/(2*dist)
        off=sqrt(max(0,L*L-along*along))
        # knees bend forward (toward the anterior -Y axis)
        bend=Vector((0,-1,0));bend=(bend-unit*bend.dot(unit)).normalized()
        return h+unit*along+bend*off
    # Stylized, non-functional, original generic game prop silhouette. It
    # visually follows the raised hands; the authoritative game determines
    # whether the character actually has an equipped item.
    prop=mat('Abstract gunmetal game prop',(.036,.045,.044),.40,.28)
    gun=[cube('Fictional game prop body',(0,-.266,1.272),(.16,.105,.065),prop,root,.011),
         cube('Fictional game prop nose',(.10,-.294,1.27),(.13,.04,.044),prop,root,.010),
         cube('Fictional game prop accent',(-.024,-.32,1.285),(.106,.012,.021),buckle,root,.004),
         cube('Fictional game prop lower silhouette',(.001,-.260,1.225),(.050,.042,.060),prop,root,.008)]
    def pose(phase,angle,armed=False):
        for o in gun:o.hide_render=not armed
        run=phase is not None;t=phase if run else 0
        root.rotation_euler.z=angle
        # Small natural shifts without cartoon bounce.
        bob=(.017*cos(2*t) if run else 0)
        root.location=(.012*sin(t) if run else 0,0,bob)
        for side,uleg,lleg,kneec,thighp,foot,ua,la,shoulder,elbowc,glove,thumb in actors:
            stride=side*cos(t) if run else 0
            lift=max(0,side*sin(t))*.17 if run else 0
            hip=(side*.079,0,.94)
            ankle=(side*.075,(-stride*.26 if run else -.012*side),.059+lift-bob)
            knee=ik(hip,ankle)
            aim_limb(uleg,hip,knee);aim_limb(lleg,knee,ankle)
            kneec.location=knee+Vector((0,-.042,0))
            thighp.location=((hip[0]+knee.x)/2+side*.067,(hip[1]+knee.y)/2,(hip[2]+knee.z)/2);thighp.rotation_euler=(0,side*.12,0)
            foot.location=(ankle[0],ankle[1],ankle[2]-.025);foot.rotation_euler=(.16*side*sin(t) if run else 0,0,side*.05)
            sh=Vector((side*.184,0,1.412))
            if armed:
                # Both arms raised in an abstract game-ready pose; lower body
                # remains fully animated. The weapon sprite is separate.
                elbow=Vector((side*.218,-.095,1.20))
                hand=Vector((side*.065,-.245,1.255))
            else:
                swing=side*cos(t)*.20 if run else 0
                elbow=Vector((side*.223,swing,1.19))
                hand=Vector((side*.19,swing*1.35-.08,1.035+(abs(swing)*.42 if run else 0)))
            aim_limb(ua,sh,elbow);aim_limb(la,elbow,hand)
            shoulder.location=sh;elbowc.location=elbow;glove.location=hand;thumb.location=hand+Vector((-side*.021,-.012,.007))
    return root,pose

def make_soldiers(meta):
    root,pose=soldier();cam=lighting((0,0,.88),elev=4.82,dist=5,scale=2.18,res=(216,270))
    # 8 orientations × six-frame natural run + neutral idle. Armed silhouette
    # uses distinct arm pose but same clothes. 2 ready sets make it genuine.
    for armed in [False,True]:
        for direction in range(8):
            for frame in range(7):
                phase=None if frame==0 else (frame-1)*2*pi/6
                pose(phase,direction*pi/4,armed)
                name=f'soldier-{int(armed)}-{direction}-{frame}.png'
                render(name)
                meta[name]={'anchor':anchor(),'kind':'soldier'}
                if os.environ.get('ARENA_PREVIEW')=='1' and direction==0 and frame==0:return

def branch(a,b,r1,r2,bark):
    return cylinder('Tapered natural branch',a,b,r1,r2,bark,None,13)
def foliage_cluster(specs,mats,name='Canopy leaves'):
    # Individual small leaves (not cartoon circles); one batched mesh, varied
    # sizes, surface angles and shaded green material indices.
    verts=[];faces=[];mi=[]
    for center,radii,N,leafsize in specs:
        cx,cy,cz=center;rx,ry,rz=radii
        for j in range(N):
            while True:
                x,y,z=(random.uniform(-1,1) for k in range(3))
                if x*x+y*y+z*z<=1:break
            x=cx+x*rx;y=cy+y*ry;z=cz+z*rz
            v=Vector((x,y,z));a=random.uniform(0,2*pi);decl=random.uniform(-.7,.7)
            axis=Vector((cos(a),sin(a),decl)).normalized();ortho=axis.cross(Vector((0,0,1))).normalized()
            if ortho.length<.1:ortho=Vector((1,0,0))
            ortho.rotate(__import__('mathutils').Quaternion(axis,random.uniform(-.6,.6)))
            ln=leafsize*random.uniform(.65,1.3);wd=ln*random.uniform(.34,.62);normal=axis.cross(ortho).normalized()
            pts=[v-axis*ln/2,v+ortho*wd/2-axis*ln*.08+normal*.013,v+axis*ln/2,v-ortho*wd/2-axis*ln*.08+normal*.013,v+axis*.05*ln+normal*.018]
            off=len(verts);verts.extend([tuple(p) for p in pts])
            faces.extend([(off,off+1,off+4),(off+1,off+2,off+4),(off+2,off+3,off+4),(off+3,off,off+4)])
            k=random.randrange(len(mats));mi.extend([k]*4)
    o=mesh(name,verts,faces,None,None,False)
    for m in mats:o.data.materials.append(m)
    for p,k in zip(o.data.polygons,mi):p.material_index=k
    return o
def tree(kind):
    clean();random.seed(800+kind)
    bark=texture('Tree bark',[(.039,.025,.013),(.115,.07,.035),(.22,.142,.073),(.36,.247,.135)],21,.52,.9,6,.055)
    greens=[(.017,.045,.013),(.030,.093,.024),(.052,.143,.029),(.082,.196,.038),(.13,.258,.061),(.19,.309,.091)] if kind!=2 else [(.027,.06,.027),(.043,.11,.053),(.081,.17,.071),(.145,.227,.097),(.18,.27,.134)]
    mats=[texture('Sunlit leaf '+str(i),[tuple(x*.65 for x in g),g,tuple(min(1,x*1.38) for x in g)],9,.08,.64,2,.004) for i,g in enumerate(greens)]
    for m in mats:
        bsdf=m.node_tree.nodes.get('Principled BSDF');bsdf.inputs['Subsurface Weight'].default_value=.025
    specs=[]
    if kind==1:
        # Layered coastal pine, tapered trunk and densely grouped needle sprays.
        branch((0,0,0),(0,.018,3.52),.147,.026,bark)
        for tier,z in enumerate([.80,1.23,1.66,2.04,2.42,2.72,3.0,3.25]):
            width=1.19*(1-z/4.1)+.24
            for j in range(7):
                a=j*2*pi/7+tier*.61+random.uniform(-.12,.12);dx=cos(a);dy=sin(a)
                tip=(dx*width,dy*width,z+.12);orig=(0,0,z)
                branch(orig,tip,.043,.012,bark)
                for frac in [.32,.57,.82,1]:
                    center=(tip[0]*frac+random.uniform(-.07,.07),tip[1]*frac+random.uniform(-.07,.07),z+.13+(1-frac)*.07)
                    rad=.28*(1-.37*frac)*(1-z/5.7)
                    specs.append((center,(rad*1.36,rad*1.36,rad*.75),225,.073))
        specs.append(((0,0,3.40),(.29,.29,.35),620,.076))
    else:
        # Crooked trunk and branched crown. Mature deciduous and olive forms.
        h=3.20 if kind==0 else 2.79
        branch((0,0,0),(.045,-.07,.72),.18,.14,bark)
        branch((.045,-.07,.72),(-.13,.03,1.48),.14,.10,bark)
        branch((-.13,.03,1.48),(-.02,.12,h-.42),.095,.024,bark)
        for j in range(10):
            a=j*pi*2/10+random.uniform(-.25,.25);dx,dy=cos(a),sin(a)
            l=random.uniform(.88,1.33) if kind==0 else random.uniform(.90,1.45)
            z=random.uniform(1.1,2.1)
            end=(dx*l,dy*l,h-random.uniform(.28,.80))
            b0=(-.07,.03,z);b1=(dx*l*.46,dy*l*.46,(z+end[2])*.52)
            branch(b0,b1,.075,.043,bark);branch(b1,end,.043,.014,bark)
            for k in range(3):
                a2=a+(k-1)*.65
                tip=(end[0]+cos(a2)*.35,end[1]+sin(a2)*.35,end[2]+random.uniform(.08,.45))
                branch(end,tip,.012,.004,bark)
                specs.append((tip,(random.uniform(.34,.49),random.uniform(.35,.50),random.uniform(.30,.44)),470 if kind==0 else 325,.11 if kind==0 else .094))
        for j in range(7):
            a=j*2*pi/7;specs.append(((cos(a)*.60,sin(a)*.60,h-.14+random.uniform(-.13,.2)),(.50,.48,.42),570,.109))
        specs.append(((0,0,h+.06),(.48,.48,.46),710,.112))
    foliage_cluster(specs,mats)
    # Low exposed roots at base in real-looking, irregular trunks.
    for j in range(5):
        a=j*2*pi/5+.4;branch((0,0,.15),(cos(a)*.27,sin(a)*.27,.015),.075,.018,bark)
    lighting((0,0,1.59 if kind!=2 else 1.39),elev=9,dist=6.2,scale=5.25,res=(320,320))
def rock(kind):
    clean();random.seed(901+kind)
    cs=[[(.056,.067,.068),(.14,.15,.15),(.26,.27,.25),(.41,.42,.38)],[(.070,.063,.051),(.15,.14,.113),(.32,.29,.235),(.48,.445,.37)],[(.10,.105,.097),(.22,.23,.21),(.37,.39,.34),(.52,.52,.455)]][kind]
    stone=texture('Natural fractured stone',cs,8,.57,.87,7,.050)
    # Tiny natural dark mineral fissures across the fractured gray surface.
    nodes=stone.node_tree.nodes;links=stone.node_tree.links;shader=nodes.get('Principled BSDF')
    base=shader.inputs['Base Color'].links[0].from_socket
    co=nodes.new('ShaderNodeTexCoord');warp=nodes.new('ShaderNodeTexNoise');warp.inputs['Scale'].default_value=6.3;warp.inputs['Detail'].default_value=5;links.new(co.outputs['Generated'],warp.inputs['Vector'])
    scalev=nodes.new('ShaderNodeVectorMath');scalev.operation='SCALE';scalev.inputs[3].default_value=.32;links.new(warp.outputs['Color'],scalev.inputs[0])
    add=nodes.new('ShaderNodeVectorMath');add.operation='ADD';links.new(co.outputs['Generated'],add.inputs[0]);links.new(scalev.outputs[0],add.inputs[1])
    vor=nodes.new('ShaderNodeTexVoronoi');vor.feature='DISTANCE_TO_EDGE';vor.inputs['Scale'].default_value=3.6;links.new(add.outputs[0],vor.inputs['Vector'])
    mask=nodes.new('ShaderNodeValToRGB');mask.color_ramp.elements[0].position=.004;mask.color_ramp.elements[0].color=(.11,.10,.08,1);mask.color_ramp.elements[1].position=.026;mask.color_ramp.elements[1].color=(1,1,1,1)
    links.new(vor.outputs['Distance'],mask.inputs['Fac']);mul=nodes.new('ShaderNodeMixRGB');mul.blend_type='MULTIPLY';mul.inputs[0].default_value=.30;links.new(base,mul.inputs[1]);links.new(mask.outputs['Color'],mul.inputs[2]);links.new(mul.outputs[0],shader.inputs['Base Color'])
    moss=texture('Weathered moss',[(.04,.065,.015),(.1,.14,.035),(.18,.225,.07)],18,.42,.9,3,.015)
    def boulder(loc,scale):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=1,location=loc);o=bpy.context.object
        for v in o.data.vertices:
            q=v.co;w=1+.13*sin(7*q.x+4*q.z)+.06*cos(11*q.y+3*q.z)+random.uniform(-.07,.07)
            q*=w;q.z=max(q.z,-.65);q.x+=.035*sin(18*q.z+7*q.y);q.y+=.025*sin(15*q.z+8*q.x)
            v.co=(q.x*scale[0],q.y*scale[1],q.z*scale[2])
        o.rotation_euler.z=random.uniform(0,2*pi);objmat(o,stone)
        # Selected facets create believable cracks and granular roughness.
        for p in o.data.polygons:p.use_smooth=True
    boulder((0,0,.47),(.88,.64,.64))
    if kind==2:
        boulder((.67,.18,.16),(.37,.28,.26));boulder((-.62,-.14,.17),(.32,.25,.25))
    lighting((0,0,.44),elev=8,dist=6,scale=2.25,res=(300,300))

def roof_mesh_tiles(kind,roof_mats,length=2.55,half=1.0,eave=1.16,ridge=1.69):
    # A tiled pitched roof, hundreds of individual visible overlapping tile
    # facets batched into a single mesh with subtle material variations.
    verts=[];faces=[];indices=[]
    for side in [-1,1]:
        # Slope extends from ridge near y=0 to eave ±half.
        for row in range(11):
            ya=(row/11)*half;yb=((row+1.13)/11)*half
            offset=.055*(row%2)
            for j in range(23):
                xa=-length/2+j*length/23+offset;xb=min(length/2,xa+length/23*.94)
                if xa>=length/2:continue
                xa=max(-length/2,xa)
                za=ridge-(ridge-eave)*ya/half+.013
                zb=ridge-(ridge-eave)*min(yb,half+.03)/half+.012
                midx=(xa+xb)/2;raiseZ=.013
                off=len(verts);verts.extend([(xa,side*ya,za),(midx,side*ya,za+raiseZ),(xb,side*ya,za),
                    (xa,side*yb,zb),(midx,side*yb,zb+raiseZ),(xb,side*yb,zb)])
                fs=[(off,off+1,off+4,off+3),(off+1,off+2,off+5,off+4)]
                if side==-1:fs=[tuple(reversed(f)) for f in fs]
                faces.extend(fs);k=random.randrange(len(roof_mats));indices.extend([k,k])
    o=mesh('Weathered detailed roof tiles',verts,faces,None,None,False)
    for m in roof_mats:o.data.materials.append(m)
    for p,k in zip(o.data.polygons,indices):p.material_index=k
    return o
def house(kind):
    clean();random.seed(1001+kind)
    wallcs=[[(.17,.16,.13),(.37,.33,.24),(.57,.51,.39)],[(.24,.24,.22),(.46,.47,.41),(.68,.66,.57)],[(.12,.105,.065),(.28,.24,.16),(.44,.40,.27)]][kind]
    plaster=texture('Weathered exterior plaster',wallcs,8,.44,.84,6,.07)
    foundation=texture('Coarse stone foundation',[(.07,.073,.063),(.18,.19,.16),(.30,.31,.27),(.43,.42,.35)],24,.65,.91,5,.04)
    wood=texture('Weathered wooden frames and shutters',[(.04,.025,.014),(.13,.08,.04),(.24,.16,.08)],16,.35,.85,5,.025)
    trim=texture('Faded stone window trim',[(.22,.18,.13),(.44,.40,.32),(.62,.57,.46)],19,.22,.87,3,.015)
    glass=mat('Dark glass panes',(.055,.105,.13),.26,.12)
    roofcolors=[
       [(.11,.052,.027),(.19,.082,.04),(.26,.11,.045),(.33,.14,.058),(.21,.105,.058)],
       [(.065,.079,.085),(.105,.129,.14),(.14,.16,.17),(.18,.195,.205),(.09,.102,.112)],
       [(.08,.10,.061),(.105,.13,.075),(.16,.17,.108),(.21,.205,.12),(.12,.13,.087)]][kind]
    roof_mats=[texture('Roof tile '+str(i),[tuple(v*.65 for v in col),col,tuple(v*1.35 for v in col)],19,.24,.82,3,.015) for i,col in enumerate(roofcolors)]
    roofbase=roof_mats[1]
    cube('Stone foundation',(0,0,.116),(2.43,1.81,.23),foundation,None,.027)
    cube('Masonry walls',(0,0,.675),(2.36,1.73,1.10),plaster,None,.019)
    # True gables: raised center ridge and roof walls on ends.
    for x in [-1.18,1.18]:
        mesh('Gable end',[(x,-.865,1.20),(x,.865,1.20),(x,0,1.69)],[(0,1,2)],plaster,None,False)
    # Two solid pitched roof planes supporting tile geometry.
    for side in [-1,1]:
        verts=[(-1.30,0,1.67),(1.30,0,1.67),(1.30,side,1.14),(-1.30,side,1.14)]
        mesh('Roof decking',verts,[(0,1,2,3)] if side<0 else [(3,2,1,0)],roofbase,None,False)
        cube('Wooden roof fascia',(0,side*.985,1.133),(2.6,.058,.10),wood,None,.006)
        for x in [-1.29,1.29]:
            cylinder('Gable edge trim',(x,0,1.69),(x,side*1.0,1.14),.025,.025,wood,None,10)
    roof_mesh_tiles(kind,roof_mats,2.60,1.005,1.155,1.69)
    cylinder('Sealed ridge cap',(-1.3,0,1.70),(1.3,0,1.70),.044,.044,roof_mats[2],None,14)
    # Windows / door have recessed glazing, stone trim and sills.
    for x in [-.69,.68]:
        cube('Stone window surround',(x,-.879,.79),(.40,.06,.49),trim,None,.015)
        cube('Recessed dark window',(x,-.918,.79),(.31,.023,.39),glass,None,.006)
        cube('Vertical window mullion',(x,-.936,.79),(.026,.02,.38),wood,None,.002)
        cube('Horizontal window mullion',(x,-.938,.79),(.30,.02,.025),wood,None,.002)
        cube('Sill',(x,-.944,.55),(.44,.095,.055),trim,None,.007)
        # Back walls retain correct window volumes for oblique view.
        cube('Rear window',(x,.878,.79),(.29,.026,.36),glass,None,.006)
    cube('Front entrance frame',(0,-.881,.477),(.43,.06,.87),trim,None,.01)
    cube('Carved wood front door',(0,-.924,.477),(.35,.045,.80),wood,None,.009)
    for x in [-.111,0,.111]:cube('Vertical timber board',(x,-.953,.48),(.006,.008,.75),foundation,None,.002)
    cube('Door step',(0,-1.017,.06),(.54,.33,.12),foundation,None,.014)
    sphere('Brass latch',(.115,-.96,.47),(.019,.012,.019),mat('Bronzed latch',(.24,.17,.055),.45,.5),None,12,8)
    # Chimney masonry with weathered cap.
    cube('Stone chimney',(.82,.25,1.73),(.23,.23,.61),foundation,None,.015)
    cube('Chimney flashing',(.82,.25,1.47),(.30,.30,.035),roofbase,None,.003)
    cube('Chimney cap',(.82,.25,2.04),(.28,.28,.075),foundation,None,.006)
    cube('Chimney soot',(.82,.25,2.082),(.155,.155,.012),wood,None,.001)
    lighting((0,0,.83),elev=8.7,dist=6.6,scale=3.45,res=(300,300))

def pickup(kind):
    clean()
    colors=[(.24,.13,.05),(.17,.135,.055),(.17,.15,.09),(.055,.20,.23),(.38,.055,.045)]
    material=texture('Original supply case',[(colors[kind][0]*.4,colors[kind][1]*.4,colors[kind][2]*.4),colors[kind],tuple(min(1,v*1.5) for v in colors[kind])],15,.13,.74,4,.01)
    gr=mat('Dark reinforced edges',(.027,.032,.035),.61)
    gold=mat('Warm utility material',(.45,.30,.12),.62)
    white=mat('Marking paint',(.69,.71,.62),.69)
    blue=mat('Protective plate accent',(.10,.4,.46),.55)
    if kind<3:
        # Distinct fictional game supply silhouettes without any modeled
        # functioning real-world weapons or mechanisms.
        sizes=[(.54,.42,.12),(.79,.39,.12),(.97,.34,.12)]
        w,d,h=sizes[kind]
        cube('Equipment case',(0,0,.085),(w,d,.15),material,None,.035)
        for x in [-w*.33,w*.33]:cube('Protective case band',(x,0,.159),(.055,d,.029),gr,None,.006)
        cube('Abstract item silhouette',(0,0,.17),(w*.62,.07,.025),gold,None,.007)
        cube('Distinct icon marking',(-w*.16,-.045,.17),(.064,.095,.026),gold,None,.005)
    elif kind==3:
        ring('Protective vest plate',[(.045,.24,.17,0,0),(.13,.28,.20,0,0),(.17,.25,.18,0,0)],material,None,24)
        cube('Protective case stripe',(0,0,.175),(.24,.10,.025),blue,None,.01)
    else:
        cube('Canvas medical pouch',(0,0,.09),(.51,.39,.18),material,None,.045)
        cube('Medical mark backing',(0,0,.187),(.24,.24,.012),gr,None,.014)
        cube('Medical mark horizontal',(0,0,.20),(.19,.052,.010),white,None,.003)
        cube('Medical mark vertical',(0,0,.20),(.052,.19,.010),white,None,.003)
        for x in [-.175,.175]:cube('Canvas pouch strap',(x,0,.17),(.041,.38,.02),gr,None,.008)
    lighting((0,0,.12),elev=6,dist=4,scale=1.18,res=(112,112))

def make_props(meta):
    for category,maker in [('tree',tree),('rock',rock),('house',house)]:
        for i in range(3):
            maker(i);name=f'{category}-{i}.png';render(name);meta[name]={'anchor':anchor(),'kind':category}
    for i in range(5):
        pickup(i);name=f'pickup-{i}.png';render(name);meta[name]={'anchor':anchor(),'kind':'pickup'}

if __name__=='__main__':
    meta={}
    mode=os.environ.get('ARENA_ART_MODE','all')
    if mode in ['soldiers','all']:make_soldiers(meta)
    if mode in ['props','all'] and os.environ.get('ARENA_PREVIEW')!='1':make_props(meta)
    target=os.path.join(OUT,'meta-'+mode+'.json')
    with open(target,'w') as f:json.dump(meta,f,indent=2)
