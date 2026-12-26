// Original raster assets: locally pre-rendered clothed human figures (8
// directions, 6 running phases + idle, unarmed/armed), real-material trees,
// rocks and architecture. The generator scripts are under pi-web/tools/.
// All runtime gameplay remains server-authoritative; this module draws only.
import soldierURL from './assets/arena/arena-realistic-soldiers.webp';
import propURL from './assets/arena/arena-realistic-props.webp';
import groundURL from './assets/arena/arena-realistic-ground.webp';
import atlas from './assets/arena/arena-realistic-atlas.json';

const TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ellipse=(c,x,y,rx,ry,fill)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=fill;c.fill();};
const line=(c,a,b,width,color)=>{c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=width;c.lineCap='round';c.strokeStyle=color;c.stroke();};
function rr(c,x,y,w,h,r,fill){
  c.beginPath();if(c.roundRect)c.roundRect(x,y,Math.max(0,w),h,r);else c.rect(x,y,Math.max(0,w),h);c.fillStyle=fill;c.fill();
}
function surface(w,h){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas;
}
function decoded(src){
  return new Promise((resolve,reject)=>{
    const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('Arena artwork unavailable'));i.src=src;
  });
}
let artPromise=null;
export function preloadArenaArt(){
  if(!artPromise){
    artPromise=Promise.all([decoded(soldierURL),decoded(propURL),decoded(groundURL)]).then(([soldiers,props,ground])=>{
      const tiles={},tileHi={},sizes={},shadows={};
      // Resample tiles once (not on every draw). 2×2 source atlas has 512px
      // squares, rendered as 270–360 world-unit ground patterns.
      for(const [key,i,size] of [['grass',0,280],['dirt',1,250],['sand',2,320],['water',3,480]]){
        const canvas=surface(size,size),c=canvas.getContext('2d');
        c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
        c.drawImage(ground,i%2*atlas.ground.tile,Math.floor(i/2)*atlas.ground.tile,atlas.ground.tile,atlas.ground.tile,0,0,size,size);
        tiles[key]=canvas;sizes[key]=size;
        const hi=surface(atlas.ground.tile,atlas.ground.tile),hc=hi.getContext('2d');
        hc.drawImage(ground,i%2*atlas.ground.tile,Math.floor(i/2)*atlas.ground.tile,atlas.ground.tile,atlas.ground.tile,0,0,atlas.ground.tile,atlas.ground.tile);tileHi[key]=hi;
      }
      // Cached alpha silhouettes create dappled natural cast shadows once
      // per map. No per-frame filters or extra low-end rendering cost.
      for(const [name,a] of Object.entries(atlas.props)){
        if(name.startsWith('pickup-'))continue;
        const cv=surface(a.w,a.h),sc=cv.getContext('2d');sc.drawImage(props,a.x,a.y,a.w,a.h,0,0,a.w,a.h);
        sc.globalCompositeOperation='source-in';sc.fillStyle='#18281b';sc.fillRect(0,0,a.w,a.h);shadows[name]=cv;
      }
      return {soldiers,props,tiles,tileHi,sizes,shadows};
    }).catch(error=>{artPromise=null;throw error;});
  }
  return artPromise;
}
function seeded(seed){
  let t=seed|0;return()=>{t+=0x6D2B79F5;let r=Math.imul(t^t>>>15,t|1);r^=r+Math.imul(r^r>>>7,r|61);return ((r^r>>>14)>>>0)/4294967296;};
}
function coast(c,cx,cy,rx,ry,seed=0,jitter=1){
  c.beginPath();
  for(let i=0;i<=200;i++){
    const a=i/200*TAU,k=1+jitter*(.006*Math.cos(a*13+seed)+.004*Math.sin(a*6+seed*.3)+.003*Math.sin(a*27+seed*.2));
    const x=cx+Math.cos(a)*rx*k,y=cy+Math.sin(a)*ry*k;i?c.lineTo(x,y):c.moveTo(x,y);
  }
  c.closePath();
}
const ROUTES=[
 [[280,330],[510,445],[750,520],[1020,510],[1260,340]],
 [[410,800],[640,710],[750,520],[950,670],[1140,820]],
 [[450,225],[570,380],[750,520],[840,770],[840,990]],
];
function roadPath(c,route){
 c.beginPath();c.moveTo(...route[0]);
 for(let i=1;i<route.length-1;i++)c.quadraticCurveTo(...route[i],(route[i][0]+route[i+1][0])/2,(route[i][1]+route[i+1][1])/2);
 c.lineTo(...route.at(-1));c.lineCap='round';c.lineJoin='round';
}
function styleFor(o){
  if(o.kind==='tree')return {sprite:'tree-'+(o.style%3),width:o.r*4.25,depth:o.y+o.r*.14};
  if(o.kind==='house')return {sprite:'house-'+(o.style%3),width:o.w*1.24,depth:o.y+o.h*.45};
  return {sprite:'rock-'+(o.style%3),width:o.r*2.62,depth:o.y+o.r*.42};
}
function propPlace(o){
  const style=styleFor(o),a=atlas.props[style.sprite],scale=style.width/a.w;
  return {...style,a,scale,x:o.x-a.ax*scale,y:o.y-a.ay*scale,w:a.w*scale,h:a.h*scale};
}
function drawProp(c,o,art,opacity=1){
  const {a,x,y,w,h}=propPlace(o);
  c.save();c.globalAlpha=opacity;c.drawImage(art.props,a.x,a.y,a.w,a.h,x,y,w,h);c.restore();
}
function shadow(c,o,art){
  // Cast shadows are cached in the terrain once, underneath the separate
  // depth-sorted sprites; they never consume any cost per animation frame.
  if(o.kind==='house'){
    c.save();c.translate(o.x+o.w*.18,o.y+o.h*.18);c.rotate(-.12);
    for(let i=7;i>=0;i--){c.fillStyle='rgba(16,27,20,'+(.012+i*.003)+')';c.fillRect(-o.w*.50-i,-o.h*.39-i,o.w*1.10+i*2,o.h*.92+i*2);}
    c.restore();
  }else if(o.kind==='tree'){
    for(let i=7;i>=0;i--)ellipse(c,o.x+o.r*.50,o.y+o.r*.28,o.r*1.55+i,o.r*.75+i*.60,'rgba(10,23,13,'+(.017+i*.003)+')');
  }else{
    for(let i=5;i>=0;i--)ellipse(c,o.x+o.r*.21,o.y+o.r*.23,o.r*1.23+i,o.r*.64+i*.60,'rgba(12,24,19,'+(.023+i*.004)+')');
  }
  const pos=propPlace(o),shape=art.shadows[styleFor(o).sprite];
  if(shape){
    c.save();c.globalAlpha=o.kind==='tree'?.22:.27;
    if('filter' in c)c.filter='blur(1.7px)';
    const sw=pos.w*(o.kind==='tree'?.84:.95),sh=pos.h*.37;
    c.translate(o.x+pos.w*.25,o.y+pos.h*.12);c.transform(1,.18,.18,1,0,0);
    c.drawImage(shape,-sw*.46,-sh*.30,sw,sh);c.restore();
  }
}
export function arenaRenderQuality(){
  const dpr=typeof window==='undefined'?1:window.devicePixelRatio||1;
  const memory=typeof navigator==='undefined'?null:navigator.deviceMemory;
  const cores=typeof navigator==='undefined'?4:navigator.hardwareConcurrency||4;
  const restrained=(memory!=null&&memory<=3)||cores<=4;
  return {dpr:Math.min(dpr,restrained?1.5:2),terrainScale:dpr>=1.8&&!restrained?1.5:1};
}
export function makeTerrain(map,art){
  const density=arenaRenderQuality().terrainScale;
  const base=surface(Math.ceil(map.w*density),Math.ceil(map.h*density)),c=base.getContext('2d'),cx=map.w/2,cy=map.h/2,rng=seeded(map.seed^0x47731);
  c.scale(density,density);
  const pat=key=>{
    const pattern=c.createPattern(art.tileHi[key],'repeat');
    if(pattern?.setTransform&&typeof DOMMatrix!=='undefined'){
      pattern.setTransform(new DOMMatrix().scale(art.sizes[key]/atlas.ground.tile));return pattern;
    }
    return c.createPattern(art.tiles[key],'repeat');
  };
  const ocean=pat('water'),sand=pat('sand'),grass=pat('grass'),dirt=pat('dirt');
  c.fillStyle=ocean;c.fillRect(0,0,map.w,map.h);
  // Coastal shelf and transparent shallow-water color retaining underlying
  // fine photographic-like water texture; organically irregular natural edge.
  for(const [rx,ry,fill] of [[738,552,'rgba(46,125,126,.22)'],[723,538,'rgba(75,156,147,.25)'],[705,525,'rgba(118,183,161,.40)'],[697,519,'rgba(197,223,192,.58)']]){
    coast(c,cx,cy,rx,ry,map.seed,.7);c.fillStyle=fill;c.fill();
  }
  coast(c,cx,cy,694,517,map.seed,.4);c.fillStyle=sand;c.fill();
  // Thin irregular foam strands and wet sand at the contact line.
  coast(c,cx,cy,700,522,map.seed,.55);c.strokeStyle='rgba(219,239,223,.49)';c.lineWidth=2.1;c.stroke();
  coast(c,cx,cy,688,510,map.seed,.65);c.strokeStyle='rgba(93,97,71,.18)';c.lineWidth=6;c.stroke();
  coast(c,cx,cy,665,487,map.seed,1);c.fillStyle=grass;c.fill();
  c.save();coast(c,cx,cy,665,487,map.seed,1);c.clip();
  const shade=c.createRadialGradient(cx+100,cy-100,45,cx,cy,740);
  shade.addColorStop(0,'rgba(149,163,105,.065)');shade.addColorStop(.75,'rgba(25,47,24,.04)');shade.addColorStop(1,'rgba(18,38,26,.32)');
  c.fillStyle=shade;c.fillRect(0,0,map.w,map.h);
  for(const route of ROUTES){
    roadPath(c,route);c.lineWidth=36;c.strokeStyle='rgba(54,63,35,.44)';c.stroke();
    c.lineWidth=29;c.strokeStyle='rgba(130,117,75,.70)';c.stroke();
    c.lineWidth=25;c.strokeStyle=dirt;c.stroke();
    // Subtle vehicle-worn center strips and gravel margins, not vector outlines.
    c.lineWidth=2;c.strokeStyle='rgba(67,56,41,.12)';c.stroke();
  }
  // Join the standalone houses to the dirt network with worn footpaths.
  for(const o of map.obstacles.filter(a=>a.kind==='house')){
    let closest=null,dist=Infinity;
    for(const route of ROUTES)for(let j=0;j<route.length-1;j++)for(let k=0;k<=8;k++){
      const a=route[j],b=route[j+1],x=a[0]+(b[0]-a[0])*k/8,y=a[1]+(b[1]-a[1])*k/8;
      const h=Math.hypot(x-o.x,y-o.y);if(h<dist){dist=h;closest=[x,y];}
    }
    if(closest){
      const front=[o.x,o.y+o.h*.35],target=closest;
      c.beginPath();c.moveTo(...front);c.quadraticCurveTo(front[0],(front[1]+target[1])/2,...target);c.lineCap='round';
      c.strokeStyle='rgba(85,79,50,.35)';c.lineWidth=13;c.stroke();c.strokeStyle=dirt;c.lineWidth=9;c.stroke();
    }
    rr(c,o.x-o.w*.56,o.y-o.h*.58,o.w*1.12,o.h*1.18,7,'rgba(105,92,55,.12)');
  }
  // Sparse worn dirt patches, dark moss, miniature scrub. The textured
  // background remains visible; no flat cartoon circles.
  for(const p of map.decorations){
    const x=p.x,y=p.y,r=p.size;
    if(p.kind===2){
      const g=c.createRadialGradient(x,y,1,x,y,r*3.4);
      g.addColorStop(0,'rgba(36,51,21,.30)');g.addColorStop(1,'rgba(36,51,21,0)');
      ellipse(c,x,y,r*3.4,r*2.1,g);
    }else if(p.kind===1){
      for(let j=0;j<3;j++){const xx=x+(rng()-.5)*r*3,yy=y+(rng()-.5)*r*3;
        ellipse(c,xx+.5,yy+.6,1.25,.7,'rgba(42,49,35,.42)');ellipse(c,xx,yy,1.15,.65,'rgba(159,159,113,.56)');}
    }else{
      for(let j=0;j<6;j++){const xx=x+(rng()-.5)*r*3,yy=y+(rng()-.5)*r*2;
        line(c,[xx,yy],[xx+(rng()-.5)*3,yy-rng()*3.8],.7,'rgba(172,182,105,.36)');}
    }
  }
  c.restore();
  for(const o of map.obstacles)shadow(c,o,art);
  // Mini-map is a static low-resolution precomposite of terrain and structures,
  // not a second high-resolution scene rendered every frame.
  const minimap=surface(360,Math.round(360*map.h/map.w)),m=minimap.getContext('2d');
  m.drawImage(base,0,0,minimap.width,minimap.height);
  m.save();m.scale(minimap.width/map.w,minimap.height/map.h);
  [...map.obstacles].sort((a,b)=>styleFor(a).depth-styleFor(b).depth).forEach(o=>drawProp(m,o,art));
  m.restore();
  return {base,minimap};
}
function spriteDirection(aim){
  return ((Math.round((Math.PI/2-aim)/(Math.PI/4))%8)+8)%8;
}
const HUMAN_SCALE=104/atlas.soldier.anchorY; // Maintain ~110–120 screen pixels while sharper source textures increase DPR fidelity.
function drawHuman(c,p,art,own=false){
  const artMeta=atlas.soldier,dir=spriteDirection(p.aim||0),moving=Math.hypot(p.vx||0,p.vy||0)>7,
    frame=moving?1+Math.floor((p.travel||0)/11)%6:0,armed=!!p.weapon,row=(armed?7:0)+frame;
  const x=p.x,y=p.y;
  // Layered soft contact shadows; original human silhouette is not stretched or
  // rotated on screen, preserving the anatomically correct rendered frames.
  ellipse(c,x+3,y+3,16,8,'rgba(11,21,13,.27)');ellipse(c,x+1,y+2,12,5.5,'rgba(12,25,15,.42)');
  c.save();c.strokeStyle=own?'#9be6d1':(p.color||'#f2d4a0');c.lineWidth=own?1.65:1.05;
  c.beginPath();c.ellipse(x,y+2,17,8,0,0,TAU);c.stroke();c.restore();
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  c.drawImage(art.soldiers,dir*artMeta.cellW,row*artMeta.cellH,artMeta.cellW,artMeta.cellH,
    x-artMeta.anchorX*HUMAN_SCALE,y-artMeta.anchorY*HUMAN_SCALE,artMeta.cellW*HUMAN_SCALE,artMeta.cellH*HUMAN_SCALE);
  // Screen-facing name/health, small enough not to obscure the larger helmet.
  const top=y-artMeta.anchorY*HUMAN_SCALE;
  c.save();c.font='700 10.5px system-ui,sans-serif';c.textAlign='center';c.textBaseline='bottom';
  const name=String(p.name||'Player'),label=(p.champion?'♛ ':'')+(name.length>16?name.slice(0,15)+'…':name);
  c.lineWidth=2.6;c.strokeStyle='rgba(10,16,14,.9)';c.strokeText(label,x,top-5,91);c.fillStyle=own?'#ceffe9':'#fff2d7';c.fillText(label,x,top-5,91);
  rr(c,x-16,top-4,32,3.2,1.4,'#182920');rr(c,x-16,top-4,32*p.health/100,3.2,1.4,p.health<35?'#ef876e':'#9bc59a');
  if(p.shield)rr(c,x-16,top-.3,32*p.shield/60,1.6,1,'#76c6df');
  c.restore();
}
const pickupMap={pistol:[0,19,'#d2b56f'],auto:[1,23,'#d3a968'],scout:[2,26,'#ead29a'],shield:[3,20,'#7dcbdc'],heal:[4,18,'#ee8567']};
function drawPickup(c,p,art,now){
  const [index,target,color]=pickupMap[p.kind]||pickupMap.heal,a=atlas.props['pickup-'+index],s=target/a.w,bob=Math.sin(now*.004+p.id)*1.3;
  ellipse(c,p.x,p.y+3,10,4,'#13261a88');
  c.save();c.strokeStyle=color;c.lineWidth=.9;c.beginPath();c.ellipse(p.x,p.y+2,target*.56,5.5,0,0,TAU);c.stroke();c.restore();
  c.drawImage(art.props,a.x,a.y,a.w,a.h,p.x-a.ax*s,p.y-a.ay*s+bob,a.w*s,a.h*s);
}
const oceanPatterns=new WeakMap();
export function drawArena(c,map,terrain,state,view,now,ownId,delta=0,art){
  const {width,height,zoom,cx,cy}=view,ww=width/zoom,hh=height/zoom,left=cx-ww/2,top=cy-hh/2;
  c.fillStyle='#24484b';c.fillRect(0,0,width,height);
  c.save();c.scale(zoom,zoom);c.translate(-left,-top);
  // The camera can safely follow a coastal spawn to the edge of the authored
  // map; continue the exact same sea texture outside the world rectangle,
  // rather than exposing a flat empty seam beyond the island.
  let ocean=oceanPatterns.get(c);
  if(!ocean){
    ocean=c.createPattern(art.tileHi.water,'repeat');
    if(ocean?.setTransform&&typeof DOMMatrix!=='undefined')ocean.setTransform(new DOMMatrix().scale(art.sizes.water/atlas.ground.tile));
    else ocean=c.createPattern(art.tiles.water,'repeat');
    oceanPatterns.set(c,ocean);
  }
  c.fillStyle=ocean;c.fillRect(left-1,top-1,ww+2,hh+2);
  c.drawImage(terrain.base,0,0,map.w,map.h);
  const z=state.zone;
  if(z){
    c.beginPath();c.rect(-500,-500,map.w+1000,map.h+1000);c.arc(z.x,z.y,z.r,0,TAU,true);
    c.fillStyle='rgba(110,31,46,.18)';c.fill('evenodd');
    c.beginPath();c.arc(z.x,z.y,z.r,0,TAU);c.strokeStyle='rgba(233,109,93,.9)';c.lineWidth=2.1;c.stroke();
    c.setLineDash([6,7]);c.beginPath();c.arc(z.x,z.y,z.next,0,TAU);c.strokeStyle='rgba(244,223,167,.59)';c.lineWidth=1;c.stroke();c.setLineDash([]);
  }
  const visible=(x,y,pad)=>x>left-pad&&x<left+ww+pad&&y>top-pad&&y<top+hh+pad;
  for(const p of state.pickups)if(visible(p.x,p.y,25))drawPickup(c,p,art,now);
  // Depth-sort scenery with the live humans. Standing behind a real tree or
  // building is actual visual cover; only the own player's overlapping canopy
  // softens slightly to keep your character readable during movement.
  const own=state.players.find(p=>p.id===ownId&&p.alive),entities=[];
  for(const o of map.obstacles)if(visible(o.x,o.y,160))entities.push({o,depth:styleFor(o).depth});
  for(const p of state.players){
    if(!p.alive)continue;
    const x=p.x+(p.vx||0)*delta,y=p.y+(p.vy||0)*delta;
    if(visible(x,y,145))entities.push({p:{...p,x,y,travel:(p.travel||0)+Math.hypot(p.vx||0,p.vy||0)*delta},depth:y});
  }
  entities.sort((a,b)=>a.depth-b.depth);
  for(const e of entities){
    if(e.o){
      const o=e.o,ob=propPlace(o),ownOverlap=own&&own.y<e.depth&&own.x>=ob.x-12&&own.x<=ob.x+ob.w+12&&own.y>=ob.y&&own.y-HUMAN_SCALE*atlas.soldier.anchorY<ob.y+ob.h;
      drawProp(c,o,art,ownOverlap?.63:1);
    }else drawHuman(c,e.p,art,e.p.id===ownId);
  }
  for(const s of state.shots){
    const x=s.x+s.vx*delta,y=s.y+s.vy*delta;if(!visible(x,y,18))continue;
    const sp=Math.hypot(s.vx,s.vy)||1,len=s.kind==='scout'?19:10;
    line(c,[x-s.vx/sp*len*1.3,y-s.vy/sp*len*1.3],[x,y],s.kind==='scout'?5:3.6,'rgba(255,177,97,.27)');
    line(c,[x-s.vx/sp*len,y-s.vy/sp*len],[x,y],s.kind==='scout'?2.8:1.9,s.kind==='auto'?'#bfe8f0':'#ffdc9b');ellipse(c,x,y,1.8,1.8,'#ffffd5');
  }
  c.restore();
}
