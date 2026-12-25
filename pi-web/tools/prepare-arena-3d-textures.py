"""Original foliage-card alpha, woven tactical cloth and water textures.
Photo based PBR materials are separate verified CC0 Poly Haven files."""
from PIL import Image,ImageDraw,ImageFilter
import numpy as np, math,random,os,sys
from scipy.ndimage import gaussian_filter
out=sys.argv[1];os.makedirs(out,exist_ok=True);S=512;rng=np.random.default_rng(1055);random.seed(1055)
def n(s):
 a=gaussian_filter(rng.normal(0,1,(S,S)),s,mode='wrap');return np.clip(a/(a.std()*2.8)+.5,0,1)
noise=.53*n(19)+.30*n(6)+.17*n(1.3)
colors=np.array([[46,56,35],[70,79,49],[108,111,65],[145,133,87],[87,98,57]],float)
idx=np.clip((noise*len(colors)).astype(int),0,len(colors)-1)
Y,X=np.mgrid[0:S,0:S]
cloth=colors[idx]+(np.sin(X*math.pi)*.5+np.cos(Y*math.pi)*.6+n(.5)*9-4)[:,:,None]
Image.fromarray(np.clip(cloth,0,255).astype('uint8')).save(out+'/camo.webp',quality=88,method=6)
# Individual leaf silhouettes, soft vein and sunlit highlight, alpha cutout.
im=Image.new('RGBA',(S,S));d=ImageDraw.Draw(im)
for i in range(880):
 while True:
  x=random.uniform(20,S-20);y=random.uniform(20,S-20)
  if ((x-S/2)/(S*.43))**2+((y-S/2)/(S*.40))**2<1:break
 a=random.uniform(0,math.tau);L=random.uniform(9,25);w=L*random.uniform(.30,.55);ux=math.cos(a);uy=math.sin(a);vx=-uy;vy=ux
 color=random.choice([(31,68,28,255),(43,91,34,255),(58,113,44,255),(80,133,53,255),(104,151,65,255),(126,167,79,255)])
 pts=[(x-ux*L/2,y-uy*L/2),(x+vx*w/2-ux*L*.1,y+vy*w/2-uy*L*.1),(x+ux*L/2,y+uy*L/2),(x-vx*w/2-ux*L*.12,y-vy*w/2-uy*L*.12)]
 d.polygon(pts,fill=color)
 d.line([pts[0],pts[2]],fill=tuple(min(255,c+20) for c in color[:3])+(230,),width=1)
im.save(out+'/foliage.webp',quality=89,method=6,alpha_quality=100)
# Existing original aqueous texture from prior visual version.
source=Image.open(os.path.join(out,'../arena-realistic-ground.webp'));w,h=source.size;source.crop((w//2,h//2,w,h)).save(out+'/water.webp',quality=85,method=6)
