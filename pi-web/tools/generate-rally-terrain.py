# Original procedural 3D canyon landscapes and sandstone rock props.
# Optional developer asset source: run in an empty output directory using Blender in background mode.
# Production reads the compressed transparent WebP in moon-rally-terrain-assets.mjs.
import bpy, math, random, os
from mathutils import Vector
from math import sin,cos,pi
scene=bpy.context.scene
def clear():
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat_rock(name,palette,scale=1):
    m=bpy.data.materials.new(name);m.use_nodes=True
    nt=m.node_tree;nodes=nt.nodes;links=nt.links;p=nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value=.78
    geo=nodes.new('ShaderNodeNewGeometry')
    sep=nodes.new('ShaderNodeSeparateXYZ');links.new(geo.outputs['Position'],sep.inputs[0])
    noise=nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=.84*scale;noise.inputs['Detail'].default_value=4.2;noise.inputs['Roughness'].default_value=.68;links.new(geo.outputs['Position'],noise.inputs['Vector'])
    wave=nodes.new('ShaderNodeMath');wave.operation='MULTIPLY';wave.inputs[1].default_value=1.12*scale;links.new(sep.outputs['Z'],wave.inputs[0])
    drift=nodes.new('ShaderNodeMath');drift.operation='MULTIPLY';drift.inputs[1].default_value=2.6;links.new(noise.outputs['Fac'],drift.inputs[0])
    blend=nodes.new('ShaderNodeMath');blend.operation='ADD';links.new(wave.outputs[0],blend.inputs[0]);links.new(drift.outputs[0],blend.inputs[1])
    stripe=nodes.new('ShaderNodeMath');stripe.operation='SINE';links.new(blend.outputs[0],stripe.inputs[0])
    remap=nodes.new('ShaderNodeMath');remap.operation='MULTIPLY_ADD';remap.inputs[1].default_value=.5;remap.inputs[2].default_value=.5;links.new(stripe.outputs[0],remap.inputs[0])
    ramp=nodes.new('ShaderNodeValToRGB');ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
    for i,(pos,color) in enumerate([(0,palette[0]),(.22,palette[1]),(.55,palette[2]),(.81,palette[1]),(1,palette[0])]):
        e=ramp.color_ramp.elements[0] if i==0 else ramp.color_ramp.elements.new(pos);e.position=pos;e.color=(*color,1)
    links.new(remap.outputs[0],ramp.inputs['Fac']);links.new(ramp.outputs['Color'],p.inputs['Base Color'])
    bumpnoise=nodes.new('ShaderNodeTexNoise');bumpnoise.inputs['Scale'].default_value=3.1*scale;bumpnoise.inputs['Detail'].default_value=5;bumpnoise.inputs['Roughness'].default_value=.68;links.new(geo.outputs['Position'],bumpnoise.inputs['Vector'])
    bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.58;bump.inputs['Distance'].default_value=.16/scale;links.new(bumpnoise.outputs['Fac'],bump.inputs['Height']);links.new(bump.outputs[0],p.inputs['Normal'])
    return m
def mesa(name,x,y,wx,wy,h,seed,mat):
    r=random.Random(seed);n=46;theta=r.uniform(0,2*pi)
    rings=[(0,1.28),(.07,1.06),(.21,.86),(.36,.62),(.48,.54),(.58,.49),(.78,.52),(.91,.44),(.97,.39),(1,.27)]
    irregular=[.13*sin(i*2*pi/n*5+theta)+.09*cos(i*2*pi/n*9+theta*2)+r.uniform(-.15,.15) for i in range(n)]
    top=[r.uniform(-.035,.035) for _ in range(n)];vs=[];faces=[]
    for j,(z,s) in enumerate(rings):
        for i in range(n):
            a=i*2*pi/n
            drift=.05*sin(j*.8+i*.9+theta)+.035*r.uniform(-1,1)
            edge=max(.22,s*(1+irregular[i]+drift))
            px=x+wx*edge*cos(a)+wx*.07*sin(z*3+theta)
            py=y+wy*edge*sin(a)+wy*.055*cos(z*3+theta)
            pz=h*(z+top[i]*min(1,j/4)+.016*r.uniform(-1,1))
            vs.append((px,py,pz))
    for j in range(len(rings)-1):
        for i in range(n):faces.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    faces.append(tuple((len(rings)-1)*n+i for i in range(n)))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(vs,[],faces);mesh.update()
    ob=bpy.data.objects.new(name,mesh);scene.collection.objects.link(ob);ob.data.materials.append(mat)
    for p in mesh.polygons:p.use_smooth=True
    bevel=ob.modifiers.new('Eroded edges','BEVEL');bevel.width=.12;bevel.segments=2
    return ob
def rock(name,pos,scale,seed,mat):
    r=random.Random(seed)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=1,location=pos)
    o=bpy.context.object;o.name=name
    for v in o.data.vertices:
        fac=1+r.uniform(-.19,.18)+.12*sin(v.co.x*9+seed)
        v.co*=fac
        # Flatten base and irregular fractured silhouettes.
        if v.co.z<-.58:v.co.z=-.58+r.uniform(-.02,.025)
    o.scale=scale;o.rotation_euler.z=r.uniform(0,pi)
    o.data.materials.append(mat)
    for p in o.data.polygons:p.use_smooth=True
    return o
def look(obj,target):obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
def camera(pos,target,ortho=None,lens=28):
    dat=bpy.data.cameras.new('Camera');o=bpy.data.objects.new('Camera',dat);scene.collection.objects.link(o)
    o.location=pos;look(o,target);dat.lens=lens
    if ortho:dat.type='ORTHO';dat.ortho_scale=ortho
    scene.camera=o
def light(name,kind,pos,at,energy,color,size=5):
    d=bpy.data.lights.new(name,kind);d.energy=energy;d.color=color
    if kind=='AREA':d.shape='DISK';d.size=size
    elif kind=='SUN':d.angle=.15
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=pos;look(o,at)
def setup(w,h,samples=24):
    scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=samples;scene.cycles.use_denoising=False
    scene.render.resolution_x=w;scene.render.resolution_y=h;scene.render.resolution_percentage=100
    scene.render.film_transparent=True
    scene.view_settings.view_transform='AgX'
    scene.world.color=(.28,.28,.28)
    scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
def render(path):
    scene.render.filepath=os.path.join(os.getcwd(),path);bpy.ops.render.render(write_still=True)
palettes=[
    [(.20,.067,.033),(.43,.18,.085),(.64,.33,.15)],
    [(.18,.075,.034),(.45,.24,.105),(.70,.43,.19)],
    [(.065,.068,.10),(.17,.13,.19),(.28,.23,.31)]
]
for k,colors in enumerate(palettes):
    clear();r=random.Random(809+k*53);m=mat_rock('Layered sandstone',colors)
    # Three rows of irregular eroded plateau cliffs. Open center is a distant saddle.
    for j in range(3):
        y=78+j*38
        for i in range(14):
            x=(i-6.5)*17.8+r.uniform(-6,6)
            wx=r.uniform(9,20);wy=r.uniform(9,19)
            h=r.uniform(12,27)+(j*4)
            if abs(x)<16:h*=.47
            mesa(f'Mesa-{j}-{i}',x,y+r.uniform(-9,9),wx,wy,h,1000*k+99*j+i,m)
        for i in range(4):
            x=(-1 if i%2 else 1)*(27+12*i)+r.uniform(-2,2)
            mesa(f'Spire-{j}-{i}',x,y-16+r.uniform(-3,3),r.uniform(4,9),r.uniform(5,8),r.uniform(13,20),500+j*11+i,m)
    camera((0,-40,8),(0,104,16),lens=27)
    light('Warm sun','SUN',(-35,-35,50),(0,20,0),2.4 if k!=2 else .65,(1,.78,.60) if k!=2 else (.52,.70,1))
    light('Sky fill','SUN',(50,0,65),(0,30,0),.75 if k!=2 else .45,(.53,.73,1))
    setup(1050,330,20);render(f'canyon-{k}.png')
    # Two individual prop meshes, softly lit, transparent and cropped in packaging.
    for j in range(2):
        clear();m=mat_rock('Rock sandstone',colors,3.2)
        rock('Weathered rock',(0,0,.48),(1.4,.9,1.1),k*53+j*19+8,m)
        rock('Fractured companion',(.66,.15,.22),(.68,.72,.55),k*53+j*19+11,m)
        if j:rock('Small fragment',(-.7,-.14,.17),(.75,.58,.46),k*53+j*19+13,m)
        camera((3.2,-7,3.5),(0,0,.65),ortho=4.2)
        light('Sun','AREA',(-3,-4,5),(0,0,.3),650 if k!=2 else 200,(1,.77,.62) if k!=2 else (.60,.73,1),4)
        light('Fill','AREA',(3,1,5),(0,0,0),370 if k!=2 else 120,(.64,.79,1),3)
        setup(220,165,32);render(f'rock-{k}-{j}.png')
