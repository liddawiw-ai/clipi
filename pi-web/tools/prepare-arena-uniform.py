"""Original deterministic fabric PBR microtextures for Clipi's adult 3D rig.
No photographs, game assets, brands, or external files. CC0 original output.
"""
from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter
p=Path(__file__).parent.parent/'assets/arena/real3d'; p.mkdir(exist_ok=True)
rng=np.random.default_rng(918207)
s=512
y,x=np.mgrid[:s,:s]
def noise(scale):
    a=rng.integers(0,255,(scale,scale),dtype=np.uint8)
    return np.array(Image.fromarray(a).resize((s,s),Image.Resampling.BICUBIC),float)/127.5-1
def rgbfile(name,arr):
    Image.fromarray(np.uint8(np.clip(arr,0,255))).save(p/(name+'.webp'),quality=91,method=6)
def normals(name,height,strength):
    dx=(np.roll(height,-1,axis=1)-np.roll(height,1,axis=1))*strength
    dy=(np.roll(height,-1,axis=0)-np.roll(height,1,axis=0))*strength
    n=np.stack([-dx,dy,np.ones_like(dx)],-1)
    n/=np.maximum(1e-5,np.linalg.norm(n,axis=2,keepdims=True))
    rgbfile(name,(n+1)*127.5)
# fine cotton ripstop, not painted plastic, subtle wear and individual weave.
wide=noise(14)*.12+noise(36)*.06; grain=rng.normal(0,.018,(s,s))
weave=np.sin(x*2*np.pi/5)*np.cos(y*2*np.pi/6)*.037
grid=((x%48<2)|(y%48<2))*.022
h=wide+grain+weave+grid
cloth=np.clip(.81+wide+grain+weave+grid,.54,.98)
rgbfile('uniform-fabric',np.stack([cloth*255,cloth*251,cloth*243],-1))
normals('uniform-fabric-normal',h,2.5)
# matte woven nylon with denser grain for vests/pouches and straps.
n=.82+noise(19)*.07+noise(40)*.05+rng.normal(0,.02,(s,s))+np.sin(x*2*np.pi/4)*np.cos(y*2*np.pi/5)*.06
rgbfile('uniform-nylon',np.stack([n*255,n*253,n*249],-1))
normals('uniform-nylon-normal',n,2.8)
# Fine subtle, generic skin micro-normal to give believable specular detail.
skin=rng.normal(0,.02,(s,s))+noise(70)*.015+noise(24)*.007
normals('uniform-skin-normal',skin,.9)
