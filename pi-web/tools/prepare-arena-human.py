"""Prepare original Clipi cloth shell/head anatomy for a meter-scale 3D rig.
Base and adult shape are official MakeHuman CC0 assets; only the clothed proxy,
face and gloved hand topology are used. No game assets. Generic base is not
shipped; processed geometry only. See real3d/PROVENANCE.md.
Usage: python prepare-arena-human.py /path/base.obj /path/male.target /path/output.json
"""
import sys,json,math,hashlib
import numpy as np
from collections import defaultdict
base,target,out=sys.argv[1:4];verts=[];uvs=[];faces=defaultdict(list);group=''
for l in open(base):
 p=l.split()
 if not p:continue
 if p[0]=='v':verts.append(tuple(map(float,p[1:4])))
 elif p[0]=='vt':uvs.append(tuple(map(float,p[1:3])))
 elif p[0]=='g':group=' '.join(p[1:])
 elif p[0]=='f':
  faces[group].append([(int(t.split('/')[0])-1,int(t.split('/')[1])-1 if len(t.split('/'))>1 and t.split('/')[1] else -1) for t in p[1:]])
v=np.array(verts,float)
for l in open(target):
 p=l.split()
 if len(p)==4 and p[0].isdigit():
  v[int(p[0])]+=np.array(list(map(float,p[1:4])))*.95
def ids(g):return sorted({i for f in faces[g] for i,_ in f})
def center(g):return v[ids(g)].mean(axis=0)
bodyids=ids('body');floor=v[bodyids,1].min();top=v[bodyids,1].max();scale=1.755/(top-floor)
side=abs(center('joint-l-shoulder')[0]-center('joint-r-shoulder')[0])*scale
xscale=.36/side
# MakeHuman x/y/z -> Three.js x/y/-z. Anatomical feet at y=0, facing -Z.
pos=np.stack([v[:,0]*scale*xscale,(v[:,1]-floor)*scale,-v[:,2]*scale],axis=1)
def joint(g):return pos[ids(g)].mean(axis=0)
sides=[('l',1),('r',-1)]
bones=[('torso',np.array([0.,0.,0.]),np.array([0.,1.,0.]))]
for prefix,sgn in sides:
 hip=joint('joint-'+prefix+'-upper-leg');knee=joint('joint-'+prefix+'-knee');ankle=joint('joint-'+prefix+'-ankle')
 shoulder=joint('joint-'+prefix+'-shoulder');elbow=joint('joint-'+prefix+'-elbow');wrist=joint('joint-'+prefix+'-hand')
 foot=joint('joint-'+prefix+'-foot-1');handEnd=joint('joint-'+prefix+'-hand-2')
 bones.extend([(prefix+'Thigh',hip,knee),(prefix+'Shin',knee,ankle),(prefix+'Foot',ankle,foot),(prefix+'UpperArm',shoulder,elbow),(prefix+'Forearm',elbow,wrist),(prefix+'Hand',wrist,handEnd)])
boneidx={b[0]:i for i,b in enumerate(bones)}
def norm(v):m=np.linalg.norm(v);return v/m if m>1e-9 else np.array([0.,1.,0.])
def clamp(n,a=0,b=1):return max(a,min(b,n))
def smooth(t):t=clamp(t);return t*t*(3-2*t)
def blend_weights(p):
 x,y,z=p;prefix='l' if x>=0 else 'r';s=1 if x>=0 else -1;ax=abs(x)
 hip=bones[boneidx[prefix+'Thigh']][1];knee=bones[boneidx[prefix+'Shin']][1];ank=bones[boneidx[prefix+'Foot']][1]
 sh=bones[boneidx[prefix+'UpperArm']][1];elb=bones[boneidx[prefix+'Forearm']][1];wr=bones[boneidx[prefix+'Hand']][1]
 # Cloth mesh covers torso and all limbs in the generic base pose. Blend
 # across hip/shoulder, knee/elbow and wrist/ankle rather than separated limb
 # primitives, so the silhouette remains a contiguous human.
 weights={0:1.0}
 if y<hip[1]+.105:
  leg=smooth((hip[1]+.115-y)/.19)
  if ax<.022 and y>hip[1]-.04:leg*=.35
  kneeFactor=smooth((knee[1]+.07-y)/.14)
  footFactor=smooth((ank[1]+.052-y)/.11)
  weights={0:1-leg,boneidx[prefix+'Thigh']:leg*(1-kneeFactor),boneidx[prefix+'Shin']:leg*kneeFactor*(1-footFactor),boneidx[prefix+'Foot']:leg*kneeFactor*footFactor}
 elif ax>abs(sh[0])+.012 and y>hip[1]-.02:
  arm=smooth((ax-abs(sh[0])-.003)/.085)
  elbowFactor=smooth((ax-abs(elb[0])+.065)/.13)
  handFactor=smooth((ax-abs(wr[0])+.052)/.105)
  weights={0:1-arm,boneidx[prefix+'UpperArm']:arm*(1-elbowFactor),boneidx[prefix+'Forearm']:arm*elbowFactor*(1-handFactor),boneidx[prefix+'Hand']:arm*elbowFactor*handFactor}
 q=sorted([(i,w) for i,w in weights.items() if w>1e-6],key=lambda t:-t[1])[:4];n=sum(w for _,w in q);q=[(i,w/n) for i,w in q]+[(0,0)]*(4-len(q))
 return [i for i,w in q],[w for i,w in q]
# Compute normals for a realistic enlarged fabric shell and subtle folds.
clothIds=ids('helper-tights');normals=defaultdict(lambda:np.zeros(3))
for face in faces['helper-tights']:
 a,b,c=[pos[i] for i,_ in face[:3]];n=np.cross(c-a,b-a)
 for i,_ in face:normals[i]+=n
def cloth_point(i):
 p=pos[i].copy();x,y,z=p
 # Offset the existing anatomy-following cloth shell to give a natural
 # military uniform thickness; subtle folds rather than bare skin.
 amount=.008+.004*math.sin(y*29+x*9+z*15)+.0025*math.sin(y*65-z*14)
 p+=norm(normals[i])*amount
 return p
def export_mesh(label,selected,points,weight=False):
 positions=[];uv=[];skinI=[];skinW=[];colors=[];groups=[];indices=[];cache={}
 # per-material triangles ordered for Three groups
 for mat,groupfaces in selected:
  start=len(indices)
  for face in groupfaces:
   tri=[]
   for i,vt in face:
    k=(i,vt,mat)
    if k not in cache:
     p=points(i);cache[k]=len(positions)//3;positions.extend(round(float(x),5) for x in p)
     if vt>=0:uv.extend(round(float(x),5) for x in uvs[vt])
     else:uv.extend([round(float(p[0]*3),4),round(float(p[1]*2),4)])
     if weight:
      wi,ww=blend_weights(pos[i]);skinI.extend(wi);skinW.extend(round(float(x),5) for x in ww)
    tri.append(cache[k])
   for j in range(1,len(tri)-1):indices.extend([tri[0],tri[j+1],tri[j]])
  if len(indices)>start:groups.append([start,len(indices)-start,mat])
 result={'positions':positions,'uv':uv,'indices':indices,'groups':groups}
 if weight:result.update(skinIndices=skinI,skinWeights=skinW)
 return result
cloth=[[],[]]
# Avoid exposed feet or hands in tights; they receive original boots/gloves.
for f in faces['helper-tights']:
 pp=np.array([pos[i] for i,_ in f]);y=pp[:,1].mean();mat=0 if y>=.96 else 1
 if y<.045:continue
 cloth[mat].append(f)
cl=export_mesh('cloth',[(0,cloth[0]),(1,cloth[1])],cloth_point,True)
# Head and neck only, all cloth-covered body excluded. Facial anatomy from
# actual adult shape; retain detailed nose, jaw, eyelids and ears.
head=[]
for f in faces['body']:
 pp=np.array([pos[i] for i,_ in f])
 if pp[:,1].min()>=1.475 and np.max(np.abs(pp[:,0]))<.145:head.append(f)
hd=export_mesh('head',[(0,head)],lambda i:pos[i])
# Hands in anatomically natural topology, tinted as gloves. Rigidly transform
# with their hand bone and blend cloth wrist seam. No other body skin shipped.
hands={}
for prefix,sgn in sides:
 wr=bones[boneidx[prefix+'Hand']][1]
 selected=[]
 for f in faces['body']:
  pp=np.array([pos[i] for i,_ in f])
  if (pp[:,0]*sgn).min()>=abs(wr[0])-.032 and pp[:,1].min()>wr[1]-.18 and pp[:,1].max()<wr[1]+.10:selected.append(f)
 hands[prefix]=export_mesh(prefix+' glove',[(0,selected)],lambda i:pos[i]-wr)
def compact(mesh,step):
 # Weld very close geometric vertices on non-textured face/gloves. Keep
 # anatomy at millimetre-scale and drop only degenerate/doubled triangles.
 p=np.array(mesh['positions']).reshape(-1,3);u=np.array(mesh['uv']).reshape(-1,2);idx=[];positions=[];uv=[];cache={};mapping=[]
 for i,x in enumerate(p):
  k=tuple(round(float(c)/step) for c in x)
  if k not in cache:cache[k]=len(positions)//3;positions.extend(round(float(c),5) for c in x);uv.extend(float(c) for c in u[i])
  mapping.append(cache[k])
 seen=set()
 for i in range(0,len(mesh['indices']),3):
  t=tuple(mapping[j] for j in mesh['indices'][i:i+3]);key=tuple(sorted(t))
  if len(set(t))==3 and key not in seen:idx.extend(t);seen.add(key)
 return {'positions':positions,'uv':uv,'indices':idx,'groups':[[0,len(idx),0]]}
hd=compact(hd,.0025)
hands={k:compact(v,.0038) for k,v in hands.items()}
data={'height':1.8,'anatomicalHeight':1.755,'shoulderJointWidth':.36,'shoulderWidth':.45,
      'bones':[{'name':n,'start':[round(float(x),5) for x in a],'end':[round(float(x),5) for x in b]} for n,a,b in bones],
      'head':hd,'cloth':cl,'hands':hands,'eyes':[[round(float(x),5) for x in joint('joint-l-eye')],[round(float(x),5) for x in joint('joint-r-eye')]],'provenance':{'base':'https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj','baseSha256':hashlib.sha256(open(base,'rb').read()).hexdigest(),'target':'https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/targets/macrodetails/caucasian-male-young.target','targetSha256':hashlib.sha256(open(target,'rb').read()).hexdigest(),'license':'CC0 1.0'}}
json.dump(data,open(out,'w'),separators=(',',':'))
print('triangles',len(cl['indices'])//3,len(hd['indices'])//3,{k:len(v['indices'])//3 for k,v in hands.items()},'shoulder joints',data['shoulderJointWidth'],'eyes',data['eyes'])
