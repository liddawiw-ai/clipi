import {CAR_SPRITES} from './moon-rally-car-sprites.mjs';
import {ui} from './interface-language.mjs';
import {bendAt,CARS,cutAt,ghostAt,hillAt,ROAD_HALF_WIDTH,RIVALS} from './moon-rally.mjs';

function poly(ctx,color,...points){
  ctx.fillStyle=color;ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();ctx.fill();
}
function strip(ctx,near,far,l,r,color){
  poly(ctx,color,[near.x+near.w*l,near.y+.45],[near.x+near.w*r,near.y+.45],
    [far.x+far.w*r,far.y-.45],[far.x+far.w*l,far.y-.45]);
}

// Deterministic atmospheric terrain, baked once per display size and course.
const skies=new Map();
const rand=(seed)=>{let x=Math.sin(seed*127.1+311.7)*43758.5453;return x-Math.floor(x);};
function ridge(ctx,w,h,seed,base,scale,col1,col2,col3){
  const points=[];
  for(let i=0;i<=70;i++){
    const t=i/70,x=t*w;
    const shapes=Math.pow(Math.abs(Math.sin(t*5.7+seed*.43)+.48*Math.cos(t*13.7-seed)),1.35);
    const strata=.13*Math.sin(i*1.8+seed)+.09*(rand(i+seed*10)-.5);
    points.push([x,Math.max(h*.04,base-scale*(shapes+strata))]);
  }
  const fill=ctx.createLinearGradient(0,h*.14,0,h);fill.addColorStop(0,col1);fill.addColorStop(1,col2);
  poly(ctx,fill,[0,h],...points,[w,h]);
  // Sloped sunlit ridges and soft scree shadows follow the irregular silhouette.
  for(let i=1;i<points.length-2;i++){
    const [x,y]=points[i],n=points[i+1],prev=points[i-1];
    if(y<prev[1]&&y<n[1]){
      const downhill=Math.min(w,x+w*(.015+rand(i+seed)*.09));
      poly(ctx,col3,[x,y],n,[downhill,h],[x+w*.022,h*.74],[x+w*.008,y+(h-y)*.42]);
    }
  }
  // Sedimentary contour: clipped to the mountain edge and broken rather than geometric stripes.
  ctx.save();ctx.beginPath();ctx.moveTo(0,h);points.forEach(([x,y])=>ctx.lineTo(x,y));ctx.lineTo(w,h);ctx.closePath();ctx.clip();
  ctx.lineWidth=1.25;
  for(let i=0;i<11;i++){
    ctx.beginPath();const y=h*(.32+i*.065);
    for(let j=0;j<=34;j++){const x=w*j/34,v=y+Math.sin(j*.4+i*.11+seed)*h*.032+Math.cos(j*1.8)*h*.008;j?ctx.lineTo(x,v):ctx.moveTo(x,v);}
    ctx.strokeStyle=i%2?'#121a2b20':'#ffe5be20';ctx.stroke();
  }
  ctx.restore();
}
function paintSky(ctx,w,h,track){
  const color=ctx.createLinearGradient(0,0,0,h);
  color.addColorStop(0,track.night?'#081327':'#34344e');color.addColorStop(.49,track.sky[0]);color.addColorStop(1,track.sky[1]);
  ctx.fillStyle=color;ctx.fillRect(0,0,w,h);
  const disc=Math.min(w,h*2.4)*.068,discX=w*.73,discY=h*.40;
  if(track.night){
    for(let i=0;i<130;i++){ctx.globalAlpha=.18+rand(i+3)*.75;ctx.fillStyle='#e9e5fa';ctx.fillRect(rand(i+32)*w,rand(i+71)*h*.77,i%11===0?1.8:.8,i%11===0?1.8:.8);}ctx.globalAlpha=1;
  }else{
    for(let i=0;i<13;i++){
      const x=rand(i+9)*w,y=(.04+rand(i+73)*.55)*h,rx=w*(.06+rand(i+100)*.13),ry=h*(.008+rand(i+108)*.025);
      ctx.save();ctx.translate(x,y);ctx.scale(1,ry/rx);const g=ctx.createRadialGradient(0,0,0,0,0,rx);g.addColorStop(0,'#ffdcab40');g.addColorStop(1,'#ffdcab00');ctx.fillStyle=g;ctx.fillRect(-rx,-rx,rx*2,rx*2);ctx.restore();
    }
  }
  const glow=ctx.createRadialGradient(discX,discY,disc*.2,discX,discY,disc*3.7);
  glow.addColorStop(0,track.night?'#d4c9ff95':'#ffc97bd7');glow.addColorStop(.3,track.night?'#b9adff45':'#ffb67070');glow.addColorStop(1,'#ffce8200');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  const sun=ctx.createRadialGradient(discX-disc*.3,discY-disc*.3,0,discX,discY,disc);
  sun.addColorStop(0,'#fff6df');sun.addColorStop(1,track.night?'#d2caf4':'#ffc978');ctx.fillStyle=sun;ctx.beginPath();ctx.arc(discX,discY,disc,0,Math.PI*2);ctx.fill();
  ridge(ctx,w,h,3.2,h*.90,h*.24,track.night?'#72738e':'#d3a49a',track.night?'#55566c':'#bd877d',track.night?'#353a5b3f':'#5f3c5240');
  ridge(ctx,w,h,9.7,h*1.03,h*.36,track.night?'#555571':'#c08062',track.night?'#45455c':'#9b6259',track.night?'#202d4a65':'#51314f55');
  ridge(ctx,w,h,15.1,h*1.12,h*.32,track.night?'#4d4b67':'#a45b47',track.rock,track.night?'#1f263e88':'#653b376f');
  const haze=ctx.createLinearGradient(0,h*.72,0,h);haze.addColorStop(0,'#f1b68100');haze.addColorStop(1,track.night?'#7f809429':'#f6af814a');ctx.fillStyle=haze;ctx.fillRect(0,h*.72,w,h*.28);
}
function sky(ctx,w,h,track,rotation){
  const horizon=h*.34,key=track.en+':'+Math.round(w)+'x'+Math.round(horizon);
  let bitmap=skies.get(key),width=Math.ceil(w*1.18),height=Math.ceil(horizon);
  if(!bitmap){
    const c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(width,height):typeof document!=='undefined'?document.createElement('canvas'):null;
    if(c){c.width=width;c.height=height;const skyctx=c.getContext('2d');if(skyctx){paintSky(skyctx,width,height,track);bitmap=c;if(skies.size>4)skies.clear();skies.set(key,c);}}
  }
  if(bitmap)ctx.drawImage(bitmap,-w*.09+Math.sin(rotation)*w*.085,0,width,horizon);
  else{ctx.save();ctx.translate(-w*.09+Math.sin(rotation)*w*.085,0);paintSky(ctx,width,horizon,track);ctx.restore();}
}
// Six compact, original, locally rendered 3D assets are decoded as soon as this
// game module loads. Keep a procedural fallback for older WebViews or failed decode.
const spriteColors=[...CARS.map(c=>c.color),...RIVALS.map(r=>r.paint.color)];
const spriteImages=typeof Image==='function'?CAR_SPRITES.map(url=>{
  const img=new Image();img.decoding='async';img.src=url;return img;
}):[];
let spritesReady=null;
export function whenRaceCarsReady(callback){
  if(!spritesReady)spritesReady=Promise.allSettled(spriteImages.map(img=>img.complete?Promise.resolve():typeof img.decode==='function'?img.decode():new Promise(resolve=>{img.onload=resolve;img.onerror=resolve;})));
  void spritesReady.then(callback);
}
function paintSprite(ctx,paint,ghost,brake,boost){
  const image=spriteImages[spriteColors.indexOf(paint.color)];
  if(!image?.complete||!image.naturalWidth)return false;
  const h=100*image.naturalHeight/image.naturalWidth;
  ctx.drawImage(image,-50,-h+5,100,h);
  if(ghost){
    ctx.fillStyle='#9cf1f13c';ctx.beginPath();ctx.ellipse(0,4,43,4,0,0,Math.PI*2);ctx.fill();
  }
  if(brake){
    for(const side of [-1,1]){
      const x=side*26,y=-h*.21,glow=ctx.createRadialGradient(x,y,1,x,y,11);
      glow.addColorStop(0,'#fff6dbe8');glow.addColorStop(.4,'#ff3b3bb0');glow.addColorStop(1,'#ff343400');
      ctx.fillStyle=glow;ctx.fillRect(x-12,y-12,24,24);
    }
  }
  if(boost)for(const side of [-1,1]){
    const x=side*27;
    poly(ctx,'#2eaffb75',[x-7,2],[x+7,2],[x,25]);
    poly(ctx,'#7decff',[x-3,2],[x+3,2],[x,17]);
    poly(ctx,'#fff2b3',[x-1.8,2],[x+1.8,2],[x,11]);
  }
  return true;
}
// Perspective rear view: three distinct, original racing body profiles.
// Every car uses layered metallic material, separate tyres, chassis, glass,
// brake lights, aerodynamic wings, diffuser and moving suspension shadows.
function gradient(ctx,y1,y2,...stops){
  const g=ctx.createLinearGradient(0,y1,0,y2);
  stops.forEach(([offset,color])=>g.addColorStop(offset,color));return g;
}
function round(ctx,x,y,w,h,r,fill){
  ctx.fillStyle=fill;r=Math.min(r,w/2,h/2);ctx.beginPath();
  ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();ctx.fill();
}
export function drawRaceCar(ctx,x,y,width,steer=0,ghost=false,height=0,brake=false,boost=false,paint=CARS[0],style=paint.style){
  if(width<2)return;
  ctx.save();ctx.translate(x,y);ctx.scale(width/100,width/100);
  ctx.globalAlpha=ghost?.53:1;
  const raid=style==='raid',gt=style==='gt',roof=raid?-55:gt?-39:-47;
  const roofW=raid?27:gt?22:24,shoulder=raid?-31:-27;
  const metal=ghost?'#68d4eb':paint.color,light=ghost?'#b2f6ff':paint.highlight,trim=ghost?'#dcf7fe':paint.trim;
  ctx.fillStyle='#100e16a0';ctx.beginPath();ctx.ellipse(0,5+height*7,50-height*3,8,0,0,Math.PI*2);ctx.fill();
  ctx.translate(0,-height*13);ctx.rotate(steer*.042);
  if(paintSprite(ctx,paint,ghost,brake,boost)){ctx.restore();return;}
  // Loaded rear tyres and visible tread/rubber shoulders.
  for(const side of [-1,1]){
    const tx=side<0?-48:32;
    round(ctx,tx,-28,16,34,5,gradient(ctx,-28,6,[0,'#252930'],[.45,'#0c0d12'],[1,'#30313a']));
    for(let i=0;i<5;i++)round(ctx,tx+2,-21+i*5,12,1,1,'#60606a60');
    round(ctx,tx+2,-7,12,10,3,'#14161d');
  }
  // Sculpted metal side quarters, body panel above dark carbon undertray.
  poly(ctx,'#11151d',[-45,-8],[-41,4],[-24,8],[24,8],[41,4],[45,-8]);
  poly(ctx,gradient(ctx,roof,-1,[0,light],[.38,metal],[.55,light],[.72,metal],[1,'#242530']),
    [-48,-2],[-49,-18],[-44,shoulder],[-roofW-6,roof+5],[-roofW,roof],[roofW,roof],
    [roofW+6,roof+5],[44,shoulder],[49,-18],[48,-2],[35,4],[-35,4]);
  // Rear quarter sculpting follows the hatch, coupe and raised raid body.
  poly(ctx,gradient(ctx,roof,shoulder,[0,light],[.55,metal],[1,'#252833']),
    [-roofW-1,roof],[-roofW-7,roof+11],[-36,shoulder+2],[-25,shoulder-2],[25,shoulder-2],[36,shoulder+2],
    [roofW+7,roof+11],[roofW+1,roof]);
  poly(ctx,'#0e171f',[-roofW+3,roof+4],[roofW-3,roof+4],[roofW+8,shoulder-2],[-roofW-8,shoulder-2]);
  poly(ctx,gradient(ctx,roof+4,shoulder-2,[0,'#8bb9c8'],[.2,'#3c6071'],[.45,'#182c3d'],[1,'#101923']),
    [-roofW+5,roof+6],[roofW-5,roof+6],[roofW+5,shoulder-4],[-roofW-5,shoulder-4]);
  poly(ctx,'#b3d4df60',[-roofW+5,roof+6],[roofW-5,roof+6],[roofW-9,roof+9],[-roofW+1,roof+13]);
  round(ctx,-2,shoulder-13,4,11,1,'#27313d');
  // Broad rally competition spoiler with mounting struts and edge catchlight.
  const wing=raid?shoulder-8:gt?roof+8:roof+11;
  round(ctx,-32,wing+3,4,14,1,'#171c26');round(ctx,28,wing+3,4,14,1,'#171c26');
  poly(ctx,'#171920',[-43,wing],[-39,wing-4],[39,wing-4],[43,wing], [39,wing+3],[-39,wing+3]);
  round(ctx,-39,wing-4,78,1.8,1,light);
  round(ctx,-44,wing-5,3,9,1,'#252733');round(ctx,41,wing-5,3,9,1,'#252733');
  // Tail panel and separate LED assemblies in molded recesses.
  poly(ctx,gradient(ctx,-24,3,[0,light],[.18,metal],[.68,metal],[1,'#20222d']),[-47,-21],[-32,-26],[32,-26],[47,-21],[46,-3],[34,2],[-34,2],[-46,-3]);
  if(!raid){poly(ctx,trim,[-8,-25],[-3,-25],[-3,-8],[-10,-8]);poly(ctx,trim,[3,-25],[8,-25],[10,-8],[3,-8]);}
  round(ctx,-40,-19,80,11,3,'#161821');
  for(const side of [-1,1]){
    const bx=side<0?-42:20;
    round(ctx,bx,-19,22,9,2.5,'#49121e');
    round(ctx,bx+1,-18,20,4,1.8,brake?'#fff3ce':'#ff4653');
    round(ctx,bx+2,-13.1,18,1.6,1,brake?'#ff6d62':'#cb303c');
    round(ctx,bx+2,-17.4,17,.9,.5,'#fff4e8a9');
    round(ctx,bx+8,-5,12,5,2,'#0e1119');
    round(ctx,bx+10,-4,8,3,1,'#8a929a');
  }
  round(ctx,-12,-16,24,5,1,'#353a45');
  round(ctx,-7,-14.8,14,2.5,1,'#cdd4db');
  round(ctx,-23,-4,46,8,2,'#161a23');
  for(let i=-18;i<=18;i+=6)poly(ctx,'#333743',[i,-3],[i+2,-3],[i+2,4],[i-1,5]);
  round(ctx,-31,.5,9,2.5,1,'#e43543');round(ctx,22,.5,9,2.5,1,'#e43543');
  if(raid){
    round(ctx,-18,roof-2,36,4,1,'#222630');
    for(let i=-14;i<=10;i+=8)round(ctx,i,roof-2,5,2,1,'#ced7de');
  }
  if(boost){for(const side of [-1,1]){
    const fx=side*23;
    poly(ctx,'#4adffd60',[fx-6,3],[fx+6,3],[fx,29]);
    poly(ctx,'#82e7ff',[fx-4,3],[fx+4,3],[fx,19]);
    poly(ctx,'#fff2b3',[fx-2,3],[fx+2,3],[fx,12]);
  }}
  ctx.restore();
}

function marker(ctx,row,lane,kind,night){
  const x=row.x+row.w*lane,y=row.y,size=row.w*.8;
  if(kind==='rock'){
    poly(ctx,night?'#352e42':'#653c3b',[x-size*.19,y],[x-size*.12,y-size*.27],
      [x+size*.04,y-size*.33],[x+size*.15,y-size*.2],[x+size*.2,y]);
    poly(ctx,night?'#73607c':'#a86a53',[x-size*.12,y-size*.27],[x+size*.04,y-size*.33],
      [x+size*.12,y-size*.12],[x-size*.02,y-size*.16]);
    return;
  }
  const warm=kind==='ramp',back=y-size*.17;
  poly(ctx,warm?'#eca157':'#38a5ad',[x-size*.29,y],[x+size*.29,y],[x+size*.22,back],[x-size*.22,back]);
  poly(ctx,warm?'#ffe6a2':'#c6ffef',[x-size*.12,y-size*.03],[x,y-size*.14],[x+size*.12,y-size*.03],[x,y-size*.077]);
}

export function drawRally(ctx,w,h,track,race,replay,input={},rivals=[]){
  const z=race.distance,lane=race.lane,fit=Math.min(w*1.04,h*1.4);
  const horizon=h*.34,near=13,camLane=lane*.52,currentBend=bendAt(track,z),currentHill=hillAt(track,z);
  const heading=(bendAt(track,z+2)-currentBend)/2;
  sky(ctx,w,h,track,currentBend*.019);
  const land=ctx.createLinearGradient(0,horizon,0,h);land.addColorStop(0,track.night?'#71627b':track.ground[0]);land.addColorStop(1,track.night?'#322d3b':'#96654c');
  ctx.fillStyle=land;ctx.fillRect(0,horizon,w,h-horizon);
  function project(depth,offset=0){
    const distance=z+depth-near;
    const relative=depth-near;
    const center=bendAt(track,distance)-currentBend-heading*relative*.64;
    const hill=hillAt(track,distance)-currentHill;
    return {z:distance,x:w/2+(center+(offset-camLane)*ROAD_HALF_WIDTH)*fit/depth,
      y:horizon+(h*.52*near-hill*fit*.72)/depth,w:fit*ROAD_HALF_WIDTH/depth};
  }
  let far=project(510);
  for(let depth=494;depth>5;depth-=Math.max(2,depth*.057)){
    const row=project(depth);
    if(row.y>far.y){
      const stripe=Math.floor(row.z/10)%2===0;
      // Preserve a continuous earth gradient. Scattered gravel projects with depth instead of
      // horizontal bands across the landscape.
      if(row.w>11)for(let j=0;j<8;j++){
        const seed=Math.floor(row.z/2)*17+j,side=j%2?-1:1;
        const lx=side*(1.14+rand(seed+2)*3.2),gx=row.x+row.w*lx;
        ctx.fillStyle=j%3===0?'#281d233f':'#f3bc852e';
        const gr=Math.max(.45,row.w*(.007+rand(seed+9)*.011));
        ctx.fillRect(gx,far.y+Math.max(0,row.y-far.y)*rand(seed+5),gr*2.3,gr*.55);
      }
      const cut=cutAt(track,(row.z+far.z)/2);
      if(cut)strip(ctx,row,far,cut.side>0?1.08:-1.83,cut.side>0?1.83:-1.08,stripe?'#d18856':'#b56c4d');
      strip(ctx,row,far,-1.14,1.14,track.night?'#766d78':'#ae8063');
      strip(ctx,row,far,-1.07,1.07,track.night?'#55515f':'#79685d');
      strip(ctx,row,far,-1,1,track.night?'#30313f':'#4b4747');
      // Soft edge shadows and tire wear, a gravel shoulder and granular asphalt.
      strip(ctx,row,far,-1,-.91,'#14151d22');strip(ctx,row,far,.91,1,'#14151d22');
      strip(ctx,row,far,-.20,.20,'#c0b4a209');
      // Slightly mottled tarmac, tyre wear and crisp boundary markings.
      strip(ctx,row,far,-.73,-.43,track.night?'#15162618':'#160f1715');
      strip(ctx,row,far,.43,.73,track.night?'#15162618':'#160f1715');
      strip(ctx,row,far,-.972,-.951,'#ece0c2b8');
      strip(ctx,row,far,.951,.972,'#ece0c2b8');
      if(stripe)strip(ctx,row,far,-.018,.018,track.night?'#e2d9bfc9':'#f5e4bbd9');
      // Grain is deterministic in world coordinates, so it never flickers.
      if(row.w>28)for(let j=0;j<17;j++){
        const f=Math.sin(Math.floor(row.z/2)*131.37+j*105.21)*43758.5453;
        const t=f-Math.floor(f),fx=row.x+(t*1.8-.9)*row.w;
        ctx.fillStyle=j%2?'#c9c4bc24':'#11101935';
        ctx.fillRect(fx,far.y+Math.max(0,row.y-far.y)*rand(j+row.z*.017),Math.max(.65,row.w*.005),Math.max(.5,row.w*.0025));
      }
    }
    far=row;
  }
  if(z>track.length-380){
    const finish=project(track.length-z+near);
    if(finish.y<h&&finish.y>horizon){
      for(let i=0;i<12;i++){
        ctx.fillStyle=i%2?'#222434':'#fff3d6';ctx.fillRect(finish.x+finish.w*(i/6-1),finish.y,finish.w/6+1,Math.max(3,finish.w*.09));
      }
    }
  }
  const decorSpacing=26;
  const decoration=[];
  for(let d=Math.floor((z+330)/decorSpacing)*decorSpacing;d>z+5;d-=decorSpacing){
    const row=project(d-z+near),sign=Math.floor(d/decorSpacing)%2?1:-1;
    const x=row.x+row.w*(2.35+Math.abs(Math.sin(d))*1.4)*sign;
    const b=row.w*(.6+Math.abs(Math.cos(d))*.6);
    decoration.push(()=>{
      poly(ctx,'#1a182c39',[x-b*1.1,row.y],[x+b*1.4,row.y],[x+b*.95,row.y+b*.15],[x-b*.8,row.y+b*.11]);
      poly(ctx,track.rock,[x-b,row.y],[x-b*.78,row.y-b*.53],[x+b*.12,row.y-b*.9],[x+b*.86,row.y-b*.65],[x+b,row.y]);
      poly(ctx,track.night?'#96849a50':'#f4c08c66',[x-b*.78,row.y-b*.53],[x+b*.12,row.y-b*.9],
        [x+b*.28,row.y-b*.55],[x-b*.45,row.y-b*.15]);
      poly(ctx,'#2b203347',[x+b*.12,row.y-b*.9],[x+b*.86,row.y-b*.65],[x+b,row.y],[x+b*.23,row.y]);
    });
  }
  decoration.forEach(draw=>draw());
  // Roadside posts give a continuous visual speed reference and accent night races.
  for(let d=Math.floor((z+220)/28)*28;d>z-4;d-=28){
    const row=project(d-z+near),size=row.w;
    if(size<5)continue;
    for(const side of [-1,1]){
      const x=row.x+side*size*1.25,y=row.y;
      poly(ctx,'#1a16264b',[x-size*.03,y],[x+size*.11,y],[x+size*.07,y+size*.021],[x-size*.04,y+size*.015]);
      const post=gradient(ctx,y-size*.19,y,[0,'#eee2ca'],[1,'#9a8f84']);
      poly(ctx,post,[x-size*.019,y],[x+size*.019,y],[x+size*.016,y-size*.19],[x-size*.016,y-size*.19]);
      ctx.fillStyle=track.night?'#fff0bb':'#df6548';ctx.fillRect(x-size*.019,y-size*.15,size*.038,size*.044);
    }
  }
  const objects=[];
  for(const [features,kind] of [[track.rocks,'rock'],[track.ramps,'ramp'],[track.pads,'pad']]){
    for(const feature of features){
      if(feature.at>=z-7&&feature.at<z+290){
        const row=project(feature.at-z+near);
        objects.push({z:feature.at,draw:()=>marker(ctx,row,feature.lane,kind,track.night)});
      }
    }
  }
  for(const cut of track.cuts){
    if(cut.start<z-8||cut.start>z+240)continue;
    const row=project(cut.start-z+near,cut.side*1.85);
    objects.push({z:cut.start,draw:()=>{
      const size=row.w*.8;
      ctx.fillStyle='#e9b77e';ctx.fillRect(row.x-size*.022,row.y-size*.34,size*.044,size*.34);
      ctx.fillStyle='#3a2637';ctx.fillRect(row.x-size*.2,row.y-size*.49,size*.4,size*.2);
      poly(ctx,'#ffd28d',[row.x+cut.side*size*.14,row.y-size*.39],
        [row.x-cut.side*size*.07,row.y-size*.46],[row.x-cut.side*size*.07,row.y-size*.32]);
    }});
  }
  const ghost=ghostAt(replay,race.time);
  if(ghost&&Math.abs(ghost.distance-z)<306&&ghost.distance>z-5){
    const row=project(ghost.distance-z+near,ghost.lane);
    objects.push({z:ghost.distance,draw:()=>drawRaceCar(ctx,row.x,row.y,row.w*.43,0,true,ghost.height,false,false,CARS[replay.carId])});
  }
  for(const rival of rivals){
    if(rival.distance>z+306||rival.distance<z-5)continue;
    const row=project(rival.distance-z+near,rival.lane);
    objects.push({z:rival.distance,draw:()=>{
      drawRaceCar(ctx,row.x,row.y,row.w*.43,rival.drift,false,rival.height,false,false,rival.paint,CARS[rival.carId].style);
      if(row.w>30){
        ctx.save();ctx.font='600 '+Math.max(10,Math.min(14,row.w*.14))+'px system-ui';
        ctx.textAlign='center';ctx.fillStyle='#fff4d5';ctx.strokeStyle='#19162a';
        ctx.lineWidth=3;ctx.strokeText(ui(rival.name),row.x,row.y-row.w*.29-8);
        ctx.fillText(ui(rival.name),row.x,row.y-row.w*.29-8);ctx.restore();
      }
    }});
  }
  objects.push({z,draw:()=>{
    const row=project(near,lane);
    if(race.speed>8&&race.height===0){
      ctx.fillStyle=track.night?'#ada0cc55':'#f8c18c69';
      for(let i=0;i<8;i++){
        const t=(race.time*2+i*.17)%1;
        const x=row.x+(i%2?-1:1)*(row.w*.14+t*27)-race.drift*t*35,y=row.y+9+t*33;
        ctx.beginPath();ctx.arc(x,y,(1+t*(race.drift?10:6))*Math.min(1,row.w/90),0,Math.PI*2);ctx.fill();
      }
    }
    drawRaceCar(ctx,row.x,row.y,row.w*.48,(race.steeringValue||0)+race.drift*1.55,false,race.height,input.brake,
      input.boost&&race.boost>.01,CARS[race.carId]);
  }});
  objects.sort((a,b)=>b.z-a.z).forEach(item=>item.draw());
  if(race.speed>35){
    const fast=Math.min(1,(race.speed-35)/20),boosted=input.boost&&race.boost>.01;
    ctx.save();ctx.strokeStyle=boosted?'#f1e4b4a0':'#e4c7a55b';ctx.globalAlpha=fast*.67;ctx.lineWidth=1.25;
    for(let i=0;i<15;i++){
      let t=(race.distance*.026+rand(i+30))%1;const side=i%2?-1:1;
      let x=w*.5+side*w*(.35+t*.23),y=h*.44+h*.50*t;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+side*(4+t*19),y+6+t*(boosted?42:25));ctx.stroke();
    }
    ctx.restore();
  }
  const vignette=ctx.createRadialGradient(w*.5,h*.54,Math.min(w,h)*.31,w*.5,h*.54,Math.max(w,h)*.67);
  vignette.addColorStop(0,'#090b2000');vignette.addColorStop(1,track.night?'#090b2080':'#24152a2e');ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
}
