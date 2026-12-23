import {ui} from './interface-language.mjs';
import {bendAt,CARS,cutAt,ghostAt,hillAt,ROAD_HALF_WIDTH} from './moon-rally.mjs';

function poly(ctx,color,...points){
  ctx.fillStyle=color;ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();ctx.fill();
}
function strip(ctx,near,far,l,r,color){
  poly(ctx,color,[near.x+near.w*l,near.y+.45],[near.x+near.w*r,near.y+.45],
    [far.x+far.w*r,far.y-.45],[far.x+far.w*l,far.y-.45]);
}

function sky(ctx,w,h,track,rotation){
  const horizon=h*.36;
  const color=ctx.createLinearGradient(0,0,0,horizon);
  color.addColorStop(0,track.sky[0]);color.addColorStop(1,track.sky[1]);
  ctx.fillStyle=color;ctx.fillRect(0,0,w,h);
  const disc=Math.min(w,h)*.071,discX=w*.72+Math.sin(rotation)*w*.05;
  if(track.night){
    ctx.fillStyle='#eee6d5';
    for(let i=0;i<55;i++){
      const x=((i*91.73+17)%w+w)%w,y=(i*11.73)%(horizon*.77);
      ctx.globalAlpha=.3+(i%5)*.13;ctx.fillRect(x,y,i%8===0?2:1,i%8===0?2:1);
    }
    ctx.globalAlpha=1;
  }
  const glow=ctx.createRadialGradient(discX,horizon*.56,disc*.2,discX,horizon*.56,disc*2.4);
  glow.addColorStop(0,track.night?'#dfddffbb':'#ffcf7fbb');glow.addColorStop(1,'#ffce8200');
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,horizon);
  ctx.fillStyle=track.night?'#f4e9e0':'#ffe7ac';
  ctx.beginPath();ctx.arc(discX,horizon*.56,disc,0,Math.PI*2);ctx.fill();
  const shift=Math.sin(rotation)*w*.055;
  poly(ctx,track.night?'#524467':'#c07a68',[0,horizon],[0,horizon*.58],[w*.11+shift,horizon*.29],
    [w*.26+shift,horizon*.55],[w*.41+shift,horizon*.48],[w*.55+shift,horizon*.78],
    [w*.7+shift,horizon*.6],[w*.83+shift,horizon*.76],[w,horizon*.52],[w,horizon]);
  poly(ctx,track.rock,[0,horizon],[0,horizon*.38],[w*.12+shift,horizon*.49],[w*.17+shift,horizon*.59],
    [w*.22+shift,horizon*.97],[w*.49,horizon],[w*.66+shift,horizon*.91],[w*.75+shift,horizon*.68],
    [w*.84+shift,horizon*.47],[w,horizon*.53],[w,horizon]);
  poly(ctx,track.night?'#77658366':'#f3ba865e',[0,horizon*.38],[w*.12+shift,horizon*.49],[w*.17+shift,horizon*.59],
    [w*.12+shift,horizon*.67],[w*.085+shift,horizon*.78],[w*.05+shift,horizon*.75],[0,horizon*.96]);
  poly(ctx,track.night?'#342c5077':'#5f3c426e',[w*.84+shift,horizon*.47],[w*.75+shift,horizon*.68],
    [w*.66+shift,horizon*.91],[w*.78+shift,horizon],[w*.88+shift,horizon]);
  poly(ctx,track.night?'#a79bb329':'#f9c38d43',[w*.84+shift,horizon*.47],[w,horizon*.53],
    [w,horizon*.82],[w*.91+shift,horizon*.7]);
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
  ctx.fillStyle=track.ground[1];ctx.fillRect(0,horizon,w,h-horizon);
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
      ctx.fillStyle=stripe?track.ground[0]:track.ground[1];ctx.fillRect(0,far.y,w,row.y-far.y+.6);
      const cut=cutAt(track,(row.z+far.z)/2);
      if(cut)strip(ctx,row,far,cut.side>0?1.08:-1.83,cut.side>0?1.83:-1.08,stripe?'#d18856':'#b56c4d');
      strip(ctx,row,far,-1.13,1.13,stripe?'#f0be86':'#814b54');
      strip(ctx,row,far,-1,1,stripe?track.road[0]:track.road[1]);
      // Slightly mottled tarmac, tyre wear and crisp boundary markings.
      strip(ctx,row,far,-.73,-.43,track.night?'#15162625':'#160f1723');
      strip(ctx,row,far,.43,.73,track.night?'#15162625':'#160f1723');
      strip(ctx,row,far,-.972,-.951,'#ece0c2b8');
      strip(ctx,row,far,.951,.972,'#ece0c2b8');
      if(stripe)strip(ctx,row,far,-.018,.018,track.night?'#e2d9bfc9':'#f5e4bbd9');
      // Grain is deterministic in world coordinates, so it never flickers.
      if(row.w>42)for(let j=0;j<5;j++){
        const f=Math.sin(Math.floor(row.z/2)*131.37+j*105.21)*43758.5453;
        const t=f-Math.floor(f),fx=row.x+(t*1.8-.9)*row.w;
        ctx.fillStyle=j%2?'#f9d2b317':'#1110192b';
        ctx.fillRect(fx,far.y+Math.max(0,row.y-far.y)*.56,Math.max(.65,row.w*.004),Math.max(.5,row.w*.002));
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
    drawRaceCar(ctx,row.x,row.y,row.w*.48,(input.steer||0)+race.drift*1.55,false,race.height,input.brake,
      input.boost&&race.boost>.01,CARS[race.carId]);
  }});
  objects.sort((a,b)=>b.z-a.z).forEach(item=>item.draw());
}
