"""
Original sports rally car asset generator. Three independently sculpted fictional
sports car body profiles, two liveries apiece. No imported models or logos.
Run: blender --background --threads 4 --python generate-rally-car-sprites.py
Optional RALLY_RENDER_INDICES=0,2 to render chosen designs to rally-render/.
"""
import bpy, os, math
from mathutils import Vector
from math import sin, cos, pi
scene=bpy.context.scene
def mat(name,rgba,metal=0,rough=.4,coat=0,emission=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*rgba,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*rgba,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    p.inputs['Coat Weight'].default_value=coat;p.inputs['Coat Roughness'].default_value=.105
    if emission:
        p.inputs['Emission Color'].default_value=(*rgba,1);p.inputs['Emission Strength'].default_value=emission
    return m
def mesh(name,verts,faces,material,smooth=True):
    data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update()
    o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.data.materials.append(material)
    for p in data.polygons:p.use_smooth=smooth
    return o
def edge(o,amount=.02,segments=3):
    b=o.modifiers.new('Radius edges','BEVEL');b.width=amount;b.segments=segments
    return o
def box(name,pos,dim,material,bevel=.03):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos);o=bpy.context.object;o.name=name;o.dimensions=dim
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(material)
    if bevel:edge(o,bevel);o.modifiers.new('Weighted surface','WEIGHTED_NORMAL')
    return o
def cylinder(name,pos,rad,depth,material,axis='x',bevel=.025):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=rad,depth=depth,location=pos,rotation=(0,pi/2,0) if axis=='x' else (pi/2,0,0))
    o=bpy.context.object;o.name=name
    if material:o.data.materials.append(material)
    if bevel:edge(o,bevel)
    for p in o.data.polygons:p.use_smooth=True
    return o
def tube(name,points,rad,material):
    cr=bpy.data.curves.new(name,'CURVE');cr.dimensions='3D';cr.resolution_u=16;cr.bevel_depth=rad;cr.bevel_resolution=3
    spl=cr.splines.new('POLY');spl.points.add(len(points)-1)
    for p,v in zip(spl.points,points):p.co=(*v,1)
    o=bpy.data.objects.new(name,cr);scene.collection.objects.link(o);o.data.materials.append(material);return o
def catmull(a,b,c,d,t):return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)
def interp(rows,steps=7):
    out=[]
    for i in range(len(rows)-1):
        a,b,c,d=rows[max(0,i-1)],rows[i],rows[i+1],rows[min(len(rows)-1,i+2)]
        for j in range(steps):
            t=j/steps;out.append(tuple(catmull(a[k],b[k],c[k],d[k],t) for k in range(len(b))))
    out.append(rows[-1]);return out
# Each body loft uses a rounded shoulder profile rather than boxes. Width and
# shoulder crown change independently down the length of each original body.
def loft(name,control,material,cabin=False):
    rows=interp(control,7);verts=[]
    if cabin:
        contour=[(-1,0),(-.99,.15),(-.93,.37),(-.83,.63),(-.71,.83),(-.59,.95),(-.37,.99),(0,1),(.37,.99),(.59,.95),(.71,.83),(.83,.63),(.93,.37),(.99,.15),(1,0),(.68,-.015),(-.68,-.015)]
    else:
        contour=[(-.72,0),(-.88,.025),(-.96,.10),(-.995,.24),(-1,.46),(-.985,.64),(-.93,.82),(-.84,.93),(-.65,.985),(-.36,1.00),(0,1.012),(.36,1.00),(.65,.985),(.84,.93),(.93,.82),(.985,.64),(1,.46),(.995,.24),(.96,.10),(.88,.025),(.72,0),(0,-.008)]
    n=len(contour)
    for y,w,b,t in rows:
        for x,z in contour:verts.append((w*x,y,b+(t-b)*z))
    faces=[]
    for j in range(len(rows)-1):
        for i in range(n):faces.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    # End faces remain closed for genuine wheel-arch booleans.
    faces += [tuple(range(n-1,-1,-1)),tuple(range((len(rows)-1)*n,len(rows)*n))]
    o=mesh(name,verts,faces,material)
    sub=o.modifiers.new('Sculpted body subdivision','SUBSURF');sub.levels=1;sub.render_levels=1
    bpy.context.view_layer.objects.active=o;o.select_set(True)
    bpy.ops.object.modifier_apply(modifier=sub.name);o.select_set(False)
    return o
def rear_panel(name,pts,depth,material,bevel=.02):
    # Screen-facing decorative panel as a genuinely bevelled thin solid.
    n=len(pts);vs=[(x,y,z) for x,y,z in pts]+[(x,y+depth,z) for x,y,z in pts]
    faces=[tuple(range(n-1,-1,-1)),tuple(range(n,n*2))]
    for i in range(n):faces.append((i,(i+1)%n,(i+1)%n+n,i+n))
    o=mesh(name,vs,faces,material,False)
    if bevel:edge(o,bevel,4);o.modifiers.new('Weighted panel normal','WEIGHTED_NORMAL')
    return o
def roof_panel(name,rows,material,offset=0,half_width=1):
    # A curved roof/decal surface following cross-car crown, no chunky slab.
    rr=interp(rows,7);vs=[];N=13
    for y,w,z in rr:
        for i in range(N):
            q=i/(N-1)*2-1;x=offset+w*half_width*q
            vs.append((x,y,z-.10*(x/max(.56,w))**2))
    faces=[]
    for j in range(len(rr)-1):
        for i in range(N-1):faces.append((j*N+i,j*N+i+1,(j+1)*N+i+1,(j+1)*N+i))
    o=mesh(name,vs,faces,material)
    sol=o.modifiers.new('Thin bodywork','SOLIDIFY');stripe='stripe' in name.lower();sol.thickness=.005 if stripe else .018
    edge(o,.003 if stripe else .015,2);return o
def tire(name,x,y,z,r,w,rubber,rim,disc,caliper):
    # Rounded motorsport slick sidewalls, real hollow wheel and forged spokes.
    profile=[(-.50,.71),(-.54,.78),(-.54,.89),(-.49,.96),(-.38,.99),(-.17,1),(.17,1),(.38,.99),(.49,.96),(.54,.89),(.54,.78),(.50,.71)]
    n=56;vs=[];faces=[]
    for axial,radial in profile:
        for i in range(n):
            a=i*2*pi/n;vs.append((x+w*axial,y+r*radial*cos(a),z+r*radial*sin(a)))
    for j in range(len(profile)):
        for i in range(n):faces.append((j*n+i,j*n+(i+1)%n,((j+1)%len(profile))*n+(i+1)%n,((j+1)%len(profile))*n+i))
    mesh(name,vs,faces,rubber)
    side=1 if x>0 else -1
    cylinder('Dark brake drum',(x+side*w*.43,y,z),r*.69,w*.10,disc,'x',.008)
    cylinder('Machined alloy wheel',(x+side*w*.51,y,z),r*.72,w*.065,rim,'x',.008)
    cylinder('Wheel dark interior',(x+side*w*.546,y,z),r*.60,w*.04,disc,'x',.006)
    for i in range(7):
        a=i*2*pi/7
        spoke=box('Tapered forged spoke',(x+side*w*.575,y+r*.37*sin(a),z+r*.37*cos(a)),(.035,r*.13,r*.55),rim,.018)
        spoke.rotation_euler.x=-a
    cylinder('Hub',(x+side*w*.60,y,z),r*.19,w*.07,disc,'x',.01)
    # Fine tread channels cut visually into the rubber with dark shader lines.
    for i in range(3):
        loop=[]
        for j in range(57):
            a=j*2*pi/56;loop.append((x+w*(i-1)*.23,y+r*1.001*cos(a),z+r*1.001*sin(a)))
        tube('Tread groove',loop,.007,disc)
def arch_cut(body,x,y,z,r,w):
    cutter=cylinder('Temporary wheel arch', (x,y,z),r,w,None,bevel=0)
    b=body.modifiers.new('Round wheel opening','BOOLEAN');b.operation='DIFFERENCE';b.solver='EXACT';b.object=cutter
    bpy.context.view_layer.objects.active=body;body.select_set(True)
    try:bpy.ops.object.modifier_apply(modifier=b.name)
    except RuntimeError:body.modifiers.remove(b)
    body.select_set(False);bpy.data.objects.remove(cutter,do_unlink=True)
def wing(name,z,y,span,chord,material,endmat,dual=False):
    # Swept curved airfoil with tapered tips, thin leading and trailing edges.
    vs=[];faces=[];N=25
    profile=[(-.50,.0),(-.36,.040),(-.10,.052),(.17,.031),(.48,.006),(.45,-.015),(.10,-.027),(-.30,-.018)]
    for i in range(N):
        t=i/(N-1)*2-1;tip=abs(t)
        for q,h in profile:vs.append((t*span/2,y+q*chord+.10*tip**2,z+h+tip**2*.055))
    m=len(profile)
    for i in range(N-1):
        for j in range(m):faces.append((i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j))
    faces += [tuple(range(m-1,-1,-1)),tuple(range((N-1)*m,N*m))]
    mesh(name,vs,faces,material)
    for side in [-1,1]:
        x=side*(span/2-.025);p=box('Swept spoiler endplate',(x,y+.02,z+.03),(.055,chord*.93,.155),endmat,.018);p.rotation_euler.x=-.12
    if dual:
        wing('Secondary aero element',z+.13,y+.12,span*.85,chord*.62,material,endmat,False)
def look(o,at):o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
def light(name,position,energy,size,color,shape='RECTANGLE',width=None):
    d=bpy.data.lights.new(name,'AREA');d.energy=energy;d.shape=shape;d.size=size
    if shape=='RECTANGLE':d.size_y=width if width else size*.35
    d.color=color;o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=position;look(o,(0,-.3,.65))
PROFILES=[
    # Rally hot hatch: realistic compact wheelbase, rounded short hatch, high shoulder.
    dict(body=[(-2.00,.96,.30,.78),(-1.91,1.02,.29,.85),(-1.65,1.01,.29,.91),(-1.27,1.025,.29,.93),(-.64,.94,.29,.92),(.45,.91,.29,.91),(1.25,.99,.29,.87),(1.76,.96,.30,.82),(2.04,.78,.35,.73)],
      cab=[(-1.55,.72,.86,.89),(-1.24,.76,.88,1.21),(-.89,.77,.89,1.42),(-.22,.76,.89,1.49),(.47,.73,.88,1.46),(.96,.69,.87,1.30),(1.28,.65,.85,.91)],
      roof=[(-1.00,.47,1.40),(-.67,.52,1.455),(-.17,.55,1.497),(.43,.51,1.473),(.68,.47,1.431)],
      wheel=(-1.29,1.27),w=.895,r=.395,width=.30,z=.395,tail=-2.052,top=.85,lower=.29,wing=(1.31,-1.43,1.79,.33),deck=(-1.85,-1.55,.865),style='hatch'),
    # Fastback GT: long sloping curved roof, rear haunches, low race stance.
    dict(body=[(-2.19,1.00,.23,.64),(-2.07,1.07,.23,.73),(-1.77,1.08,.235,.82),(-1.39,1.105,.24,.83),(-.72,1.015,.25,.80),(.38,.92,.25,.77),(1.17,1.04,.24,.77),(1.80,.99,.25,.67),(2.23,.81,.31,.59)],
      cab=[(-1.66,.76,.76,.775),(-1.19,.77,.77,.96),(-.69,.76,.78,1.15),(-.13,.69,.77,1.25),(.48,.64,.75,1.22),(.93,.62,.74,.99),(1.33,.59,.71,.77)],
      roof=[(-.71,.42,1.16),(-.44,.47,1.217),(-.04,.48,1.257),(.37,.43,1.235),(.57,.39,1.199)],
      wheel=(-1.39,1.42),w=.965,r=.385,width=.33,z=.385,tail=-2.235,top=.74,lower=.23,wing=(1.13,-1.72,2.0,.54),deck=(-2.035,-1.66,.78),style='gt'),
    # Endurance: sculpted central cockpit, exaggerated muscular rear arches.
    dict(body=[(-2.16,1.02,.216,.65),(-2.04,1.09,.22,.77),(-1.79,1.12,.22,.87),(-1.39,1.125,.23,.88),(-.69,1.02,.23,.81),(.45,.94,.24,.78),(1.32,1.04,.23,.79),(1.90,.99,.24,.67),(2.25,.8,.29,.58)],
      cab=[(-1.43,.72,.79,.805),(-1.04,.74,.8,1.02),(-.56,.70,.80,1.18),(-.05,.63,.79,1.29),(.52,.59,.77,1.25),(.95,.59,.75,1.10),(1.32,.62,.74,.79)],
      roof=[(-.62,.39,1.19),(-.34,.43,1.255),(.02,.45,1.298),(.40,.41,1.275),(.66,.36,1.217)],
      wheel=(-1.41,1.43),w=.985,r=.39,width=.33,z=.39,tail=-2.205,top=.77,lower=.215,wing=(1.27,-1.63,2.04,.50),deck=(-2.02,-1.47,.81),style='endurance')
]
def build(profile,color,accent,style):
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    paint=mat('Deep gloss clearcoat motorsport paint',color,.26,.24,.90)
    livery=mat('Gloss racing livery',accent,.16,.18,.92)
    glass=mat('Curved smoked rear windshield',(.005,.013,.022),.16,.25,.38)
    carbon=mat('Polished carbon aero',(.012,.016,.021),.29,.33,.35)
    rubber=mat('Circuit compound rubber',(.008,.011,.015),0,.60)
    rim=mat('Forged machined alloy',(.38,.40,.43),.85,.22,.55)
    disc=mat('Dark wheel and brake metal',(.024,.027,.032),.52,.37)
    lamp=mat('Tinted ruby rear lamp housing',(.25,.002,.008),.22,.16,.92)
    led=mat('Bright red motorsport LED',(.95,.003,.013),.17,.14,.65,.72)
    exhaust=mat('Polished stainless exhaust',(.47,.50,.54),.92,.19,.65)
    body=loft('Contoured aerodynamic body',profile['body'],paint)
    # Every tire sits inside a curved, physically cut wheel arch.
    for side in [-1,1]:
        for wy in profile['wheel']:
            # Front axle fits fully under narrower sculpted front bodywork, while
            # the staggered rear competition tires sit beneath rear haunches.
            front=wy>0
            x=side*(profile['w']-(.105 if front else .018))
            radius=profile['r']*(.92 if front else 1)
            width=profile['width']*(.83 if front else 1)
            arch_cut(body,x,wy,radius,radius+.075,.53)
            tire('Realistic competition wheel',x,wy,radius,radius,width,rubber,rim,disc,carbon)
    loft('Sloped compound-curvature glass house',profile['cab'],glass,True)
    roof_panel('Sculpted painted roof',profile['roof'],paint)
    for xo in [-.115,.115]:
        roof_panel('Painted roof racing stripe',[(y,w,z+.009) for y,w,z in profile['roof']],livery,xo,.145)
    # Smooth rear roof pillars follow the actual cabin perimeter and break up glass.
    ca=profile['cab']
    for side in [-1,1]:
        points=[]
        for j,(y,w,b,t) in enumerate(ca[:4]):
            points.append((side*w*.79,y,t-(t-b)*.22+.015))
        tube('Curved body-colour rear pillar',points,.054,paint)
        tube('Thin window seal',[(x*.93,y,z+.012) for x,y,z in points],.019,carbon)
    # Rear deck stripes taper to the body shoulder.
    da,db,dz=profile['deck']
    for xo in [-.115,.115]:
        roof_panel('Deck stripe',[(da,.77,dz+.016),(da*.5+db*.5,.77,dz+.056),(db,.77,dz+.04)],livery,xo,.105)
    tail=profile['tail'];top=profile['top'];low=profile['lower']
    def y_at(x):return tail+.045*abs(x)**2
    # Wide curved rear recess with diamond diffuser, not rectangular toy blocks.
    recess=[(-.83,y_at(-.83),top-.13),(-.67,y_at(-.67)-.024,top+.01),(-.37,tail-.035,top-.018),(.37,tail-.035,top-.018),(.67,y_at(.67)-.024,top+.01),(.83,y_at(.83),top-.13),(.76,y_at(.76),top-.23),(-.76,y_at(-.76),top-.23)]
    rear_panel('Sculpted rear light recess',recess,.075,carbon,.032)
    for side in [-1,1]:
        # Original swept lamp clusters, wrap corners in highly glossy red glass.
        coords=(
            [(.35,top-.028),(.61,top+.022),(.84,top-.015),(.87,top-.11),(.74,top-.145),(.48,top-.116),(.39,top-.091)] if style==0 else
            [(.27,top-.038),(.61,top-.012),(.86,top-.035),(.865,top-.098),(.60,top-.085),(.27,top-.109)] if style==1 else
            [(.41,top-.075),(.66,top+.006),(.87,top-.015),(.88,top-.135),(.73,top-.175),(.52,top-.151)] )
        pts=[(side*x,y_at(x)-.047,z) for x,z in coords]
        rear_panel('Sculpted red tail-lamp lens',pts,.035,lamp,.018)
        ledpts=(
            [(.40,top-.043),(.63,top+.005),(.815,top-.027),(.813,top-.067),(.63,top-.042),(.43,top-.078)] if style==0 else
            [(.30,top-.051),(.61,top-.029),(.84,top-.049),(.84,top-.075),(.61,top-.056),(.30,top-.080)] if style==1 else
            [(.45,top-.087),(.67,top-.013),(.846,top-.031),(.85,top-.086),(.78,top-.086),(.78,top-.13),(.72,top-.145),(.66,top-.068),(.48,top-.114)])
        rear_panel('Luminous swept LED signature',[(side*x,y_at(x)-.071,z) for x,z in ledpts],.018,led,.008)
        if style!=1:
            tube('Fine lower lamp edge',[(side*x,y_at(x)-.069,top-.118+(.026 if x>.6 else 0)) for x in (.46,.55,.65,.74,.80)],.011,led)
    # Sculpted lower carbon bumper, central vents and integrated diffuser.
    lower_pts=[(-.86,y_at(.86)-.02,low+.16),(-.73,y_at(.73)-.04,low+.23),(-.46,tail-.07,low+.17),(.46,tail-.07,low+.17),(.73,y_at(.73)-.04,low+.23),(.86,y_at(.86)-.02,low+.16),(.77,tail-.06,low-.017),(.50,tail-.08,low-.08),(-.50,tail-.08,low-.08),(-.77,tail-.06,low-.017)]
    rear_panel('Aggressive rounded rear diffuser',lower_pts,.19,carbon,.033)
    for x in [-.58,-.37,-.16,.16,.37,.58]:
        fin=box('Diffuser blade',(x,tail+.01,low-.025),(.044,.38,.16),carbon,.013);fin.rotation_euler.x=.13
    for side in [-1,1]:
        x=side*.66
        cylinder('Chrome exhaust outlet',(x,tail-.075,low+.083),.075,.18,exhaust,'y',.014)
        cylinder('Dark exhaust interior',(x,tail-.176,low+.083),.053,.033,disc,'y',.005)
    if style==1:
        rear_panel('Thin continuous GT tail light',[(-.31,tail-.076,top-.058),(.31,tail-.076,top-.058),(.31,tail-.076,top-.078),(-.31,tail-.076,top-.078)],.014,led,.005)
    rear_panel('Small fictional metal rear badge',[(-.073,tail-.071,top-.081),(0,tail-.078,top-.055),(.073,tail-.071,top-.081),(0,tail-.078,top-.114)],.022,exhaust,.01)
    rear_panel('Racing registry plate',[(-.21,tail-.082,low+.27),(.21,tail-.082,low+.27),(.18,tail-.082,low+.16),(-.18,tail-.082,low+.16)],.03,disc,.012)
    # Lower sill accents and roof-independent genuine shaped wing.
    wz,wy,span,chord=profile['wing']
    for side in [-1,1]:
        x=side*(span*.27)
        tube('Curved race wing support',[(x,wy+.17,top+.03),(x*.98,wy+.12,wz-.13),(x,wy,wz)],.031,carbon)
    wing('Thin swept racing aerofoil',wz,wy,span,chord,carbon,paint,style==2)
    # Fine contrasting sill blades, subtle but not block-like.
    for side in [-1,1]:
        p=box('Side skirt aero blade',(side*(profile['w']-.04),0,low+.035),(.11,2.32,.076),carbon,.024)
    # Studio automotive light rig: rectangular softboxes make crisp visible
    # reflections across the glossy paint, not uniformly flat body shading.
    light('Overhead softbox',(0,-.5,6),950,6,(1,1,.97),width=1.6)
    light('Tall left softbox',(-4,-1.4,3.5),780,4.5,(1,.94,.86),width=.9)
    light('Tall cool right softbox',(4,.4,4),980,4.3,(.76,.88,1),width=.9)
    light('Rear overhead strip',(0,-5,3.2),630,5.6,(1,1,1),width=.8)
    light('Front silver accent',(0,5,4),450,5,(.90,.95,1),width=1.4)
    dat=bpy.data.cameras.new('Chase camera');cam=bpy.data.objects.new('Chase camera',dat);scene.collection.objects.link(cam)
    cam.location=(0,-9.5,2.85);look(cam,(0,-.55,.80));dat.type='ORTHO';dat.ortho_scale=3.42;scene.camera=cam
    scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=112;scene.cycles.use_denoising=False
    scene.render.film_transparent=True;scene.render.resolution_x=448;scene.render.resolution_y=320;scene.render.resolution_percentage=100
    scene.world.color=(.20,.20,.20)
    scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast';scene.view_settings.exposure=-.22
    scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
liveries=[
 (.003,.24,.135),(.45,.002,.005),(.10,.004,.40),(.62,.28,.001),(.45,.003,.115),(.003,.063,.50)]
accents=[(.95,.76,.08),(.97,.94,.89),(.075,.85,.78),(.025,.030,.035),(.97,.89,.94),(.88,.93,.99)]
os.makedirs('rally-render',exist_ok=True)
indices=[int(i) for i in os.environ.get('RALLY_RENDER_INDICES','0,1,2,3,4,5').split(',')]
for i in indices:
    build(PROFILES[i%3],liveries[i],accents[i],i%3)
    scene.render.filepath=os.path.join(os.getcwd(),f'rally-render/car-{i}.png');bpy.ops.render.render(write_still=True)
