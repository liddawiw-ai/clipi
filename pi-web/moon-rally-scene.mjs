import {ui} from './interface-language.mjs';
import {bendAt,CARS,cutAt,ghostAt,hillAt} from './moon-rally.mjs';

function poly(ctx,color,...points){
  ctx.fillStyle=color;ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();ctx.fill();
}
function strip(ctx,near,far,l,r,color){
  poly(ctx,color,[near.x+near.w*l,near.y],[near.x+near.w*r,near.y],
    [far.x+far.w*r,far.y],[far.x+far.w*l,far.y]);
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
}

function car(ctx,x,y,width,steer,ghost,height,brake,boost,paint){
  if(width<2)return;
  ctx.save();ctx.translate(x,y);ctx.scale(width/92,width/92);
  ctx.globalAlpha=ghost?.58:1;
  ctx.fillStyle=ghost?'#17374755':'#1c1724a6';
  ctx.beginPath();ctx.ellipse(0,8+height*5,49-height*2,7,0,0,Math.PI*2);ctx.fill();
  ctx.translate(0,-height*12);
  ctx.rotate(steer*.06);
  ctx.fillStyle='#1e1a25';ctx.fillRect(-45,-21,15,30);ctx.fillRect(30,-21,15,30);
  poly(ctx,ghost?'#74eafa':paint.color,[-45,0],[-46,-23],[-36,-31],[-28,-43],[26,-43],[36,-31],[46,-23],[44,0]);
  poly(ctx,ghost?'#b8f8fb':paint.highlight,[-45,-22],[-31,-29],[-24,-36],[24,-36],[31,-29],[45,-22],[29,-14],[-29,-14]);
  poly(ctx,ghost?'#336b92':'#183843',[-27,-29],[-21,-37],[21,-37],[27,-29]);
  ctx.fillStyle=ghost?'#d2fbff':paint.trim;ctx.fillRect(-39,-9,78,9);ctx.fillRect(-5,-42,10,13);
  ctx.fillStyle=brake?'#fff3be':'#ff6355';ctx.fillRect(-40,-18,19,7);ctx.fillRect(21,-18,19,7);
  ctx.fillStyle='#242335';ctx.fillRect(-18,-13,36,7);ctx.fillStyle='#d6e7d9';ctx.fillRect(-8,-12,16,4);
  if(boost){poly(ctx,'#9df2ef',[-23,3],[-12,3],[-17,18]);poly(ctx,'#ffd37a',[12,3],[23,3],[17,18]);}
  ctx.restore();
}

function marker(ctx,row,lane,kind,night){
  const x=row.x+row.w*lane,y=row.y,size=row.w;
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
  const z=race.distance,lane=race.lane,fit=Math.min(w*1.12,h*1.4);
  const horizon=h*.36,near=13,camLane=lane*.59,currentBend=bendAt(track,z),currentHill=hillAt(track,z);
  const heading=(bendAt(track,z+2)-currentBend)/2;
  sky(ctx,w,h,track,currentBend*.019);
  ctx.fillStyle=track.ground[1];ctx.fillRect(0,horizon,w,h-horizon);
  function project(depth,offset=0){
    const distance=z+depth-near;
    const relative=depth-near;
    const center=bendAt(track,distance)-currentBend-heading*relative*.64;
    const hill=hillAt(track,distance)-currentHill;
    return {z:distance,x:w/2+(center+(offset-camLane)*6)*fit/depth,
      y:horizon+(h*.52*near-hill*fit*.72)/depth,w:fit*6/depth};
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
      if(stripe)strip(ctx,row,far,-.026,.026,track.night?'#ded7bca6':'#e9c99b9c');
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
    decoration.push(()=>poly(ctx,track.rock,[x-b,row.y],[x-b*.78,row.y-b*.53],[x+b*.12,row.y-b*.9],
      [x+b*.86,row.y-b*.65],[x+b,row.y]));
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
      const size=row.w;
      ctx.fillStyle='#e9b77e';ctx.fillRect(row.x-size*.022,row.y-size*.34,size*.044,size*.34);
      ctx.fillStyle='#3a2637';ctx.fillRect(row.x-size*.2,row.y-size*.49,size*.4,size*.2);
      poly(ctx,'#ffd28d',[row.x+cut.side*size*.14,row.y-size*.39],
        [row.x-cut.side*size*.07,row.y-size*.46],[row.x-cut.side*size*.07,row.y-size*.32]);
    }});
  }
  const ghost=ghostAt(replay,race.time);
  if(ghost&&Math.abs(ghost.distance-z)<306&&ghost.distance>z-5){
    const row=project(ghost.distance-z+near,ghost.lane);
    objects.push({z:ghost.distance,draw:()=>car(ctx,row.x,row.y,row.w*.49,0,true,ghost.height)});
  }
  for(const rival of rivals){
    if(rival.distance>z+306||rival.distance<z-5)continue;
    const row=project(rival.distance-z+near,rival.lane);
    objects.push({z:rival.distance,draw:()=>{
      car(ctx,row.x,row.y,row.w*.49,rival.drift,false,rival.height,false,false,rival.paint);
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
    car(ctx,row.x,row.y,row.w*.53,(input.steer||0)+race.drift*1.55,false,race.height,input.brake,
      input.boost&&race.boost>.01,CARS[race.carId]);
  }});
  objects.sort((a,b)=>b.z-a.z).forEach(item=>item.draw());
}
