"""Pack original Blender renders and reproducible high-detail terrain textures.
Usage: python pi-web/tools/pack-arena-realistic.py /tmp/arena-renders pi-web/assets/arena
Requires Pillow, NumPy, SciPy. No downloaded materials or images.
"""
from PIL import Image,ImageDraw,ImageFilter
import numpy as np, os, sys, json, random, math
from scipy.ndimage import gaussian_filter
rend=sys.argv[1];out=sys.argv[2];os.makedirs(out,exist_ok=True)
m0=json.load(open(os.path.join(rend,'meta-all.json')))
propsmeta=os.path.join(rend,'meta-props.json')
if os.path.isfile(propsmeta) and os.stat(propsmeta).st_mtime>os.stat(os.path.join(rend,'meta-all.json')).st_mtime:m0.update(json.load(open(propsmeta)))
def load(name):return Image.open(os.path.join(rend,name)).convert('RGBA')
def bbox(im):
    a=im.getchannel('A').point(lambda x:255 if x>14 else 0);b=a.getbbox();assert b
    return(max(0,b[0]-3),max(0,b[1]-3),min(im.width,b[2]+3),min(im.height,b[3]+3))
# Eight directions across, 7 states vertically, armed set below unarmed.
frames=[f'soldier-{armed}-{direction}-{frame}.png' for armed in range(2) for frame in range(7) for direction in range(8)]
bs=[bbox(load(name)) for name in frames]
bound=(min(b[0] for b in bs),min(b[1] for b in bs),max(b[2] for b in bs),max(b[3] for b in bs))
cw,ch=bound[2]-bound[0],bound[3]-bound[1]
atlas=Image.new('RGBA',(cw*8,ch*14))
for i,name in enumerate(frames):
    im=load(name).crop(bound);atlas.alpha_composite(im,(i%8*cw,i//8*ch))
atlas.save(os.path.join(out,'arena-realistic-soldiers.webp'),format='WEBP',quality=93,method=6,alpha_quality=100)
a=m0[frames[0]]['anchor']
meta={'soldier':{'cellW':cw,'cellH':ch,'anchorX':a[0]-bound[0],'anchorY':a[1]-bound[1],'directions':8,'frames':7,'rows':14},'props':{}}
names=[f'{kind}-{i}.png' for kind in ['tree','rock','house'] for i in range(3)]+[f'pickup-{i}.png' for i in range(5)]
pbs=[bbox(load(name)) for name in names]
pw=max(b[2]-b[0] for b in pbs)+4;ph=max(b[3]-b[1] for b in pbs)+4
props=Image.new('RGBA',(pw*4,ph*4))
for i,name in enumerate(names):
    im=load(name).crop(pbs[i]);x=i%4*pw+2;y=i//4*ph+2;props.alpha_composite(im,(x,y))
    ax,ay=m0[name]['anchor'];b=pbs[i]
    meta['props'][name[:-4]]={'x':x,'y':y,'w':im.width,'h':im.height,'ax':round(ax-b[0],3),'ay':round(ay-b[1],3)}
props.save(os.path.join(out,'arena-realistic-props.webp'),format='WEBP',quality=91,method=6,alpha_quality=100)

# Layered periodic fractal noise and individual blades / grains. These are
# original raster textures generated with seeded numerical art, not flat
# color fill or externally borrowed photos. Periodic sampling makes seamless
# repetition on low-memory mobile texture atlases.
S=512
rng=np.random.default_rng(287654);random.seed(287654)
def noise(sig):
    v=gaussian_filter(rng.normal(0,1,(S,S)),sig,mode='wrap')
    return np.clip(v/(v.std()*3)+.50,0,1)
def blend(a,b,t):return np.array(a)[None,None,:]*(1-t[:,:,None])+np.array(b)[None,None,:]*t[:,:,None]
def image_noise(low,high,scales,weights):
    t=sum(noise(s)*w for s,w in zip(scales,weights));t=np.clip(t,0,1)
    data=blend(low,high,t)+rng.normal(0,2.1,(S,S,1))
    return Image.fromarray(np.clip(data,0,255).astype('uint8'),'RGB'),t
grass,t=image_noise((41,57,29),(126,139,79),[35,12,4,1.1,.35],[.36,.24,.22,.12,.06]);d=ImageDraw.Draw(grass,'RGB')
# Grass tufts and variation in foliage color, fine leaf blades with shadows.
for i in range(44000):
    x=random.randrange(S);y=random.randrange(S);intensity=t[y,x]
    ln=random.uniform(1.0,5.0) if random.random()>.9 else random.uniform(.7,2.8)
    a=random.uniform(-math.pi,math.pi);dx=math.cos(a)*ln;dy=math.sin(a)*ln
    base=grass.getpixel((x,y));v=random.uniform(.70,1.27);col=tuple(int(max(0,min(255,c*v+(8 if j==1 else 0)))) for j,c in enumerate(base))
    if i%5==0:
        d.line((x+1,y+1,x+1+dx,y+1+dy),tuple(int(c*.77) for c in base),width=1)
    d.line((x,y,x+dx,y+dy),col,width=1)
# Scattered very fine dead leaves, small yellow weeds and exposed soil specks.
for i in range(520):
    x=random.randrange(S);y=random.randrange(S);r=random.choice([1,1,2]);v=random.randint(0,30)
    color=random.choice([(100+v,88+v//2,53),(132+v,138+v//2,72),(77+v,78+v,45),(161,149,90)])
    d.ellipse((x,y,x+r,y+r*.5+1),fill=color)
grass=grass.filter(ImageFilter.GaussianBlur(.25))

dirt,t=image_noise((75,65,49),(165,149,113),[26,9,3,.8,.25],[.32,.26,.22,.15,.05]);d=ImageDraw.Draw(dirt)
for i in range(12000):
    x=random.randrange(S);y=random.randrange(S);v=random.randrange(35,80);r=random.choice([.5,.6,.9,1.2,1.5,2.0])
    k=float(t[y,x]);base=dirt.getpixel((x,y))
    if random.random()<.72:
        d.ellipse((x-.2,y+.7,x+r+1,y+r*.6+1),fill=tuple(max(0,c-18) for c in base))
        d.ellipse((x,y,x+r,y+r*.65),fill=tuple(int(min(255,c+v*.24)) for c in base))
    else:
        d.ellipse((x,y,x+r*.8,y+r*.7),fill=tuple(max(0,c-int(v*.43)) for c in base))
dirt=dirt.filter(ImageFilter.GaussianBlur(.20))
sand,t=image_noise((142,129,93),(218,205,166),[30,13,3,.55],[.39,.27,.22,.12]);d=ImageDraw.Draw(sand)
for i in range(12000):
    x=random.randrange(S);y=random.randrange(S);base=sand.getpixel((x,y));v=random.randint(-18,21)
    d.point((x,y),fill=tuple(int(max(0,min(255,c+v))) for c in base))
# Ocean uses real-looking layered water ripples and coherent light caustics.
Y,X=np.mgrid[0:S,0:S].astype(float);warp=(noise(19)-.5)*26
ripples=np.sin((X+.7*Y+warp)*.081)*np.sin((.28*X-Y+warp)*.095)
caustic=np.power(np.clip(ripples*.5+.5,0,1),6)
ocean_t=np.clip(noise(30)*.60+noise(10)*.16+noise(2)*.08+caustic*.21,0,1)
ocean=Image.fromarray(np.clip(blend((16,54,63),(50,107,111),ocean_t)+rng.normal(0,1.3,(S,S,1)),0,255).astype('uint8'),'RGB')
tiles=Image.new('RGB',(S*2,S*2));tiles.paste(grass,(0,0));tiles.paste(dirt,(S,0));tiles.paste(sand,(0,S));tiles.paste(ocean,(S,S))
tiles.save(os.path.join(out,'arena-realistic-ground.webp'),format='WEBP',quality=88,method=6)
meta['ground']={'tile':S}
with open(os.path.join(out,'arena-realistic-atlas.json'),'w') as f:json.dump(meta,f,separators=(',',':'))
print(json.dumps(meta['soldier']))
print('Asset bytes:',{f:os.path.getsize(os.path.join(out,f)) for f in ['arena-realistic-soldiers.webp','arena-realistic-props.webp','arena-realistic-ground.webp','arena-realistic-atlas.json']})
# Developer asset board, not a mock gameplay screenshot: confirms the original
# art and material details before integrating the actual renderer.
board=Image.new('RGB',(1000,680),(28,42,39));draw=ImageDraw.Draw(board)
draw.text((22,18),'CLIPI ARENA  •  ORIGINAL PRE-RENDERED 3D ASSETS',fill=(230,230,214),font_size=20)
for k,(name,x,y,w,h) in enumerate([(frames[0],32,62,150,235),('soldier-0-2-3.png',190,62,150,235),('soldier-1-5-4.png',348,62,150,235),('tree-0.png',515,58,225,249),('tree-1.png',750,58,225,249),('rock-0.png',25,335,185,165),('rock-2.png',220,335,185,165),('house-0.png',416,320,265,195),('house-1.png',700,320,265,195)]):
    im=load(name).crop(bbox(load(name)));im.thumbnail((w,h),Image.Resampling.LANCZOS)
    # Upscale characters within the board for clear inspection only.
    q=min(w/im.width,h/im.height)
    if q>1:im=im.resize((round(im.width*q),round(im.height*q)),Image.Resampling.LANCZOS)
    board.paste(im,(x+(w-im.width)//2,y+(h-im.height)//2),im)
for i,(tile,label) in enumerate(zip([grass,dirt,sand,ocean],['FIELD','GRAVEL','SAND','WATER'])):
    x=20+i*245;board.paste(tile.resize((230,130)),(x,532));draw.text((x+8,540),label,fill='white',font_size=13)
board.save(os.path.join(rend,'asset-preview.png'))
# Lobby illustration uses the same original surfaces and 3D props, composed
# into an overhead island rather than unrelated cartoon/vector art.
W,H=720,328
def tiled(tex,size):
    layer=Image.new('RGB',(W,H));tex=tex.resize((size,size),Image.Resampling.LANCZOS)
    for y in range(0,H,size):
        for x in range(0,W,size):layer.paste(tex,(x,y))
    return layer
def coast_mask(rx,ry):
    mask=Image.new('L',(W,H));pts=[]
    for k in range(200):
        a=k*2*math.pi/200;w=1+.018*math.cos(9*a)+.009*math.sin(17*a)
        pts.append((W/2+rx*w*math.cos(a),H/2+ry*w*math.sin(a)))
    ImageDraw.Draw(mask).polygon(pts,fill=255);return mask
hero=tiled(ocean,330)
hero.paste(tiled(sand,202),(0,0),coast_mask(310,142))
hero.paste(tiled(grass,238),(0,0),coast_mask(294,126))
roads=Image.new('L',(W,H));dr=ImageDraw.Draw(roads)
routes=[[(95,161),(190,128),(295,157),(395,96),(490,113),(590,176)],[(190,238),(266,210),(295,157),(368,198),(490,241)],[(370,53),(395,96),(368,198),(395,268)]]
for route in routes:dr.line(route,fill=255,width=11,joint='curve')
hero.paste(tiled(dirt,150),(0,0),roads)
objs=[]
for x,y,k in [(190,126,0),(403,100,1),(480,232,2),(282,207,0),(555,165,1)]:
    objs.append((x,y,'house-'+str(k)+'.png',54))
random.seed(556)
for i in range(92):
    x=random.randint(77,647);y=random.randint(42,285)
    if ((x-360)/273)**2+((y-164)/108)**2>.90:continue
    if any(math.hypot(x-xx,y-yy)<26 for xx,yy,_,_ in objs):continue
    objs.append((x,y,('rock-'+str(i%3)+'.png' if i%6==0 else 'tree-'+str(i%3)+'.png'),random.randint(21,38) if i%6 else random.randint(15,22)))
for x,y,name,width in sorted(objs,key=lambda v:v[1]):
    im=load(name);b=bbox(im);im=im.crop(b);ax,ay=m0[name]['anchor'];scale=width/im.width
    im=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS)
    # Soft natural contact shadow under terrain props.
    dd=ImageDraw.Draw(hero,'RGB');dd.ellipse((x-width*.22,y-2,x+width*.37,y+5),fill=(44,57,33))
    hero.paste(im,(round(x-(ax-b[0])*scale),round(y-(ay-b[1])*scale)),im)
hero.save(os.path.join(out,'arena-realistic-hero.webp'),format='WEBP',quality=88,method=6)
