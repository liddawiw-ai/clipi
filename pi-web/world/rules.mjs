export const WORLD_VERSION=1, LIMIT=72;
export const OUTFITS=['#32a9dc','#f4a137','#bd72f5','#28cc94','#d95669','#f1e3ae'];
export const PLOTS={x0:-12,x1:12,z0:27,z1:45};
export const GEMS=[
 ['p1',-4,0,5],['p2',8,0,7],['p3',-5,0,-9],['p4',12,0,-8],
 ['f1',-23,0,-6],['f2',-31,0,-12],['f3',-37,0,-23],['f4',-43,0,-12],['f5',-29,0,-27],['f6',-19,0,-21],
 ['b1',-8,0,24],['b2',8,0,22],['b3',0,0,43],
 ['r1',22,0,-5],['r2',30,1.2,-10],['r3',30,2.4,-14],['r4',34,3.6,-18],['r5',38,4.8,-22],['r6',42,6,-26],['r7',42,7.2,-30],
];
export const COURSE=[
 {x:30,z:-10,w:4,d:4,h:1.2},{x:30,z:-14,w:4,d:3.5,h:2.4},
 {x:34,z:-18,w:4,d:4,h:3.6},{x:38,z:-22,w:4,d:4,h:4.8},
 {x:42,z:-26,w:4,d:4,h:6},{x:42,z:-30,w:4,d:4,h:7.2},
 {x:42,z:-34,w:6,d:4,h:8.4}
];
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export function loadProgress(raw){
  try{
    const v=typeof raw==='string'?JSON.parse(raw):raw;
    if(v?.version!==WORLD_VERSION)throw Error('version');
    const gems=Array.isArray(v.gems)?[...new Set(v.gems.filter(id=>GEMS.some(g=>g[0]===id)))]:[];
    const blocks=Array.isArray(v.blocks)?v.blocks.filter(b=>Number.isInteger(b.x)&&Number.isInteger(b.z)&&b.x%2===0&&b.z%2===0&&b.x>=PLOTS.x0&&b.x<=PLOTS.x1&&b.z>=PLOTS.z0&&b.z<=PLOTS.z1&&Number.isInteger(b.y)&&b.y>=0&&b.y<=4&&OUTFITS.includes(b.color)).slice(0,LIMIT):[];
    const occupied=new Set(); const safeBlocks=blocks.filter(b=>{const id=`${b.x}:${b.y}:${b.z}`;if(occupied.has(id))return false;occupied.add(id);return true});
    return {version:WORLD_VERSION,gems,blocks:safeBlocks,course:v.course===true,outfit:OUTFITS.includes(v.outfit)?v.outfit:OUTFITS[0],best:Number.isFinite(v.best)&&v.best>0?Math.min(v.best,9999):null};
  }catch{return {version:WORLD_VERSION,gems:[],blocks:[],course:false,outfit:OUTFITS[0],best:null}}
}
export function progressStats(p){
 const forest=p.gems.filter(g=>g.startsWith('f')).length;
 const goals=[p.gems.length>=8,forest===6,p.course,p.blocks.length>=6];
 const xp=p.gems.length*10+goals.filter(Boolean).length*100;
 return {forest,goals,xp,level:1+Math.floor(xp/100)};
}
export function overlaps(x,z,box,r=.42){return Math.abs(x-box.x)<box.w/2+r&&Math.abs(z-box.z)<box.d/2+r}
export function updatePlayer(p,input,dt,solids){
 const speed=input.run?10:6.1, vx=input.x*speed,vz=input.z*speed;
 if(input.jump&&p.grounded){p.vy=8.7;p.grounded=false;}
 const blocked=(x,z)=>solids.some(b=>!b.walkable&&overlaps(x,z,b)&&p.y<b.h-.12||b.walkable&&overlaps(x,z,b)&&p.y<b.h-.15&&p.y+1.55>(b.base||0));
 const nx=clamp(p.x+vx*dt,-50,50),nz=clamp(p.z+vz*dt,-50,50);
 if(!blocked(nx,p.z))p.x=nx;
 if(!blocked(p.x,nz))p.z=nz;
 const prior=p.y; p.vy-=21*dt;p.y+=p.vy*dt;
 let floor=0;
 for(const b of solids){if(b.walkable&&overlaps(p.x,p.z,b,-.07)&&prior>=b.h-.15&&p.vy<=0)floor=Math.max(floor,b.h);}
 if(p.y<=floor&&p.vy<=0){p.y=floor;p.vy=0;p.grounded=true;}else p.grounded=false;
 return p;
}
export function blockTarget(p,blocks){
 const x=Math.round((p.x+Math.sin(p.heading)*2.7)/2)*2,z=Math.round((p.z+Math.cos(p.heading)*2.7)/2)*2;
 if(x<PLOTS.x0||x>PLOTS.x1||z<PLOTS.z0||z>PLOTS.z1)return null;
 const column=blocks.filter(b=>b.x===x&&b.z===z),y=column.reduce((n,b)=>Math.max(n,b.y+1),0);
 return {x,z,y,canPlace:y<=4&&blocks.length<LIMIT,canRemove:column.length>0};
}
export function addBlock(p,t,color){if(!t?.canPlace||!OUTFITS.includes(color))return p;return {...p,blocks:[...p.blocks,{x:t.x,y:t.y,z:t.z,color}]}}
export function removeBlock(p,t){if(!t?.canRemove)return p;return {...p,blocks:p.blocks.filter(b=>!(b.x===t.x&&b.z===t.z&&b.y===t.y-1))}}
export function collect(p,position){const gem=GEMS.find(g=>!p.gems.includes(g[0])&&Math.hypot(position.x-g[1],position.z-g[3])<1.15&&Math.abs(position.y-g[2])<1.2);return gem?{...p,gems:[...p.gems,gem[0]]}:p}
