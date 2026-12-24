const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export const STEP=1/60;
export const MAX_TIME=240;
export const SAMPLE_TIME=.6;
// World-space half width; lanes remain normalized to keep legacy replay codes valid.
export const ROAD_HALF_WIDTH=7.5;
export const CARS=[
  {name:'الصقر',description:'توازن بين السرعة والثبات',speed:42,boostSpeed:58,acceleration:9.2,steering:1,dirt:18,
    style:'rally',color:'#257a75',highlight:'#3ab3a8',trim:'#f2b45b'},
  {name:'البرق',description:'أسرع على الخطوط المستقيمة',speed:45,boostSpeed:60,acceleration:8.6,steering:.83,dirt:15,
    style:'gt',color:'#a34342',highlight:'#e27356',trim:'#f6d28d'},
  {name:'الوعل',description:'تحكّم أقوى على الرمل والمنعطفات',speed:41,boostSpeed:56,acceleration:10.5,steering:1.15,dirt:23,
    style:'raid',color:'#4e508e',highlight:'#8b8be0',trim:'#a9e8db'},
];
export const TRACKS=[
  {
    name:'وادي القمر',en:'Moon Valley',terrain:'منعطفات واسعة · أرض رملية',
    length:2160,medals:[52,62,76],sky:['#452b50','#f5a378'],rock:'#9e503d',ground:['#aa6047','#b46b4d'],road:['#4c4242','#514646'],
    bends:[1,.85,-.36],hills:.78,
    cuts:[{start:520,end:760,side:1},{start:1510,end:1770,side:-1}],
    ramps:[{at:622,lane:1.48},{at:1125,lane:-.45},{at:1625,lane:-1.48}],
    pads:[{at:318,lane:-.5},{at:920,lane:.45},{at:1885,lane:.34}],
    rocks:[{at:390,lane:.4},{at:822,lane:-.45},{at:1084,lane:.32},{at:1150,lane:-.45},{at:1270,lane:.6},{at:1810,lane:-.34}],
  },
  {
    name:'مضيق النحاس',en:'Copper Narrows',terrain:'منعطفات حادة · قفزات أطول',
    length:2690,medals:[64,76,93],sky:['#2f485e','#f1bb7c'],rock:'#a85337',ground:['#ae6b44','#bc7750'],road:['#554a45','#584d48'],
    bends:[-1.35,1.4,.52],hills:1.15,
    cuts:[{start:420,end:680,side:-1},{start:1380,end:1670,side:1},{start:2110,end:2360,side:-1}],
    ramps:[{at:540,lane:-1.48},{at:1060,lane:.55},{at:1495,lane:1.48},{at:2220,lane:-1.48}],
    pads:[{at:275,lane:.58},{at:925,lane:-.55},{at:1775,lane:.5},{at:2440,lane:-.4}],
    rocks:[{at:370,lane:-.28},{at:740,lane:.54},{at:820,lane:-.55},{at:1085,lane:.55},{at:1185,lane:-.4},{at:1710,lane:.35},{at:1920,lane:-.5},{at:1990,lane:.42},{at:2490,lane:.52}],
  },
  {
    name:'ممر النجوم',en:'Starlight Pass',terrain:'سباق ليلي · أسرع الطرق المختصرة',
    length:3230,medals:[77,90,109],sky:['#11162e','#786184'],rock:'#544363',ground:['#51445d','#594963'],road:['#302f3e','#363441'],
    bends:[1.7,-1.5,.82],hills:1.6,night:true,
    cuts:[{start:485,end:775,side:1},{start:1370,end:1660,side:-1},{start:2340,end:2650,side:1}],
    ramps:[{at:615,lane:1.48},{at:1064,lane:-.52},{at:1490,lane:-1.48},{at:2000,lane:.38},{at:2490,lane:1.48}],
    pads:[{at:310,lane:.5},{at:940,lane:-.45},{at:1780,lane:.57},{at:2190,lane:-.5},{at:2830,lane:.45}],
    rocks:[{at:422,lane:.43},{at:890,lane:.3},{at:1088,lane:-.52},{at:1210,lane:.54},{at:1710,lane:-.36},{at:1850,lane:.38},{at:2025,lane:.38},{at:2260,lane:-.62},{at:2730,lane:-.5},{at:3010,lane:.5}],
  },
];

export function bendAt(track,z){
  const [a,b,c]=track.bends;
  return 23*a*Math.sin(z/142)+12*b*Math.sin(z/61)+17*c*Math.sin(z/221);
}
export function hillAt(track,z){
  return track.hills*(1.6*Math.sin(z/73)+.8*Math.sin(z/34));
}
export function cutAt(track,z){
  return track.cuts.find(cut=>z>=cut.start&&z<=cut.end);
}

export function newRace(trackId,carId=0){
  return {trackId,carId,time:0,distance:0,lane:0,speed:0,boost:.58,height:0,jump:0,nextSample:SAMPLE_TIME,
    driftTime:0,drift:0,cleanDrifts:0,steeringValue:0,trafficUntil:0,cameraLane:0,bodyRoll:0,suspension:0,tireMarks:[],nextMark:0,
    samples:[{distance:0,lane:0,height:0}],cuts:0,jumps:0,incidents:0,usedCuts:new Set(),
    finished:false,timedOut:false,flash:'',flashUntil:0,splits:[]};
}

function flash(race,kind){
  race.flash=kind;
  race.flashUntil=race.time+1.25;
}

export function advanceRace(race,input,dt=STEP){
  if(race.finished||race.timedOut)return;
  const track=TRACKS[race.trackId],car=CARS[race.carId];
  const first=race.distance,previousTime=race.time,oldSpeed=race.speed,oldLane=race.lane;
  dt=Math.min(dt,MAX_TIME-race.time);
  race.time+=dt;
  const cut=cutAt(track,first);
  const shortcut=Boolean(cut&&race.lane*cut.side>=1.15);
  const offroad=Math.abs(race.lane)>1.04&&!shortcut&&race.height===0;
  const boosted=input.boost&&!input.brake&&race.boost>.008;
  const bend=(bendAt(track,first+2)-bendAt(track,first))/2;
  const drift=input.brake&&!offroad&&race.height===0&&race.speed>22&&Math.abs(input.steer)>.45;
  const limit=drift?27:input.brake?15:offroad?car.dirt:boosted?car.boostSpeed:shortcut?car.speed+7:car.speed;
  const acceleration=race.speed>limit?(drift?13:input.brake?33:18):boosted?16:car.acceleration;
  race.speed+=clamp(limit-race.speed,-acceleration*dt,acceleration*dt);
  race.boost=clamp(race.boost+dt*(boosted?-.32:offroad?.006:.026),0,1);
  race.drift=drift?Math.sign(input.steer):0;
  const steeringTarget=clamp(Number(input.steer)||0,-1,1);
  race.steeringValue+= (steeringTarget-race.steeringValue)*Math.min(1,dt*(drift?19:15));
  race.lane=clamp(race.lane+dt*(race.steeringValue*(.62+Math.min(1,race.speed/33)*1.72)*car.steering*
    (drift?1.34:race.height>0?.72:1)-bend*race.speed*(drift?.027:.042)),-1.78,1.78);
  if(drift){
    race.driftTime+=dt;
    if(race.driftTime-dt<.45&&race.driftTime>=.45&&Math.abs(race.lane)<1.02){
      race.boost=Math.min(1,race.boost+.19);race.cleanDrifts++;flash(race,'drift');
    }
  }else race.driftTime=0;
  if(shortcut&&!race.usedCuts.has(cut.start)){
    race.usedCuts.add(cut.start);race.cuts++;flash(race,'cut');
  }
  const travelled=race.speed*dt;
  race.distance=Math.min(track.length,first+travelled);
  if(race.jump>0){
    race.jump=Math.max(0,race.jump-dt);
    race.height=3.1*Math.sin(Math.PI*race.jump/1.28);
  }
  for(const [features,kind,reach] of [[track.ramps,'jump',.31],[track.pads,'boost',.30],[track.rocks,'hit',.24]]){
    for(const feature of features){
      if(feature.at<=first||feature.at>race.distance||Math.abs(feature.lane-race.lane)>reach)continue;
      if(kind==='jump'&&race.speed>=21&&race.jump===0){race.jump=1.28;race.jumps++;flash(race,'jump');}
      if(kind==='boost'){race.boost=Math.min(1,race.boost+.45);flash(race,'boost');}
      if(kind==='hit'&&race.height<.65){race.speed*=.57;race.incidents++;flash(race,'hit');}
    }
  }
  // Camera and chassis are simulated at the same fixed rate as the physics.
  // Follow softly but never allow the player to disappear on wide phone screens.
  race.cameraLane+=(race.lane*.76-race.cameraLane)*Math.min(1,dt*7.4);
  race.bodyRoll+=(clamp(race.steeringValue*1.1+race.drift*.5,-1.6,1.6)-race.bodyRoll)*Math.min(1,dt*8);
  const compression=clamp((oldSpeed-race.speed)*.15,-.32,.8);
  const roughness=(offroad?.27:.07)*Math.sin(race.distance*(offroad?1.58:1.1));
  race.suspension+=(compression+roughness-race.suspension)*Math.min(1,dt*10);
  if(drift&&race.height<.15&&race.distance>=race.nextMark){
    race.tireMarks.push({distance:race.distance,lane:race.lane,previousLane:oldLane,time:race.time});
    race.nextMark=race.distance+1.8;
  }
  while(race.tireMarks.length&&(race.tireMarks[0].time<race.time-4||race.tireMarks.length>55))race.tireMarks.shift();
  const splitSpacing=track.length/3;
  if(race.splits.length<2&&race.distance>=(race.splits.length+1)*splitSpacing)
    race.splits.push(race.time);
  if(race.distance===track.length){
    race.time=previousTime+dt*clamp((track.length-first)/Math.max(.001,travelled),0,1);
    race.finished=true;
  }else if(race.time>=MAX_TIME){
    race.time=MAX_TIME;race.timedOut=true;
  }
  if(race.time>=race.nextSample||race.finished){
    race.samples.push({distance:race.distance,lane:race.lane,height:race.height});
    race.nextSample+=SAMPLE_TIME;
  }
}

// Offline opponents use the same physics and course features as the player.
// Their steering and boost inputs are deterministic; there is no network or paid reward.
export const RIVALS=[
  {name:'نجم الصحراء',carId:0,lane:-.57,skill:.78,paint:{color:'#b58232',highlight:'#ffd269',trim:'#fff1c4'}},
  {name:'صقر الليل',carId:1,lane:.06,skill:.88,paint:{color:'#833d9e',highlight:'#cf7ae8',trim:'#f5b3ef'}},
  {name:'ريح الوادي',carId:2,lane:.57,skill:1,paint:{color:'#315da4',highlight:'#6ba4ee',trim:'#d1eaff'}},
];

export function newRivals(trackId){
  // Stagger the centre rival onto a second grid row, instead of drawing it over the player.
  return RIVALS.map((r,index)=>({...newRace(trackId,r.carId),...r,distance:index===1?5.5:0,rivalIndex:index}));
}

// Choose an open passing line without random input or impossible teleports.
// Snapshot nearby traffic before advancing so order does not affect decisions.
export function choosePassingLane(rival,preferred,traffic){
  if(Math.abs(preferred)>1.04||rival.time<1.6)return preferred;
  const close=traffic.filter(other=>other!==rival&&!other.finished&&!other.timedOut&&other.height<.5&&other.distance-rival.distance>-4&&other.distance-rival.distance<32);
  const blocking=close.some(other=>other.distance>=rival.distance-1&&Math.abs(other.lane-preferred)<.40);
  if(!blocking)return preferred;
  const candidates=[-.70,.0,.70];
  const free=candidates.filter(lane=>close.every(other=>Math.abs(lane-other.lane)>.37));
  if(!free.length)return preferred;
  return free.sort((a,b)=>Math.abs(a-rival.lane)-Math.abs(b-rival.lane)||((rival.rivalIndex%2?1:-1)*(a-b)))[0];
}
export function advanceRivals(rivals,dt=STEP,player=null){
  const traffic=[...rivals,...(player?[player]:[])].map(r=>({source:r,distance:r.distance,lane:r.lane,height:r.height,speed:r.speed,finished:r.finished,timedOut:r.timedOut}));
  for(const rival of rivals){
    if(rival.finished||rival.timedOut)continue;
    const track=TRACKS[rival.trackId],car=CARS[rival.carId];
    const z=rival.distance;
    const cut=track.cuts.find(c=>z>=c.start-9&&z<=c.end-5);
    const obstacle=track.rocks.find(r=>r.at>=z&&r.at-z<55&&Math.abs(r.lane-rival.lane)<.42);
    const bend=(bendAt(track,z+2)-bendAt(track,z))/2;
    const preferred=cut&&rival.skill>=.88?1.48*cut.side:obstacle?(obstacle.lane>0?-.58:.58):rival.rivalIndex===0?-.45:rival.rivalIndex===2?.45:0;
    const nearby=traffic.filter(r=>r.source!==rival);
    const target=obstacle||cut?preferred:choosePassingLane(rival,preferred,nearby);
    const blocked=nearby.some(r=>!r.finished&&!r.timedOut&&r.height<.5&&r.distance>=z&&r.distance-z<4.5&&Math.abs(r.lane-rival.lane)<.28&&r.speed<rival.speed);
    const steer=clamp((target-rival.lane)*2.7+bend*rival.speed*.042/(2.2*car.steering),-1,1);
    const brake=blocked||(rival.skill<.85&&Math.abs(bend)>.19&&rival.speed>31);
    const boost=!brake&&rival.boost>.24&&rival.speed>26&&Math.abs(bend)<.19&&
      (rival.skill===1||Math.sin(rival.time*.8+rival.rivalIndex)>.65);
    advanceRace(rival,{steer,brake,boost},dt);
  }
}
export function gearForSpeed(speed){
  return 1+[10,19,29,39,49].filter(n=>speed>=n).length;
}
// Look-ahead curvature, normalized for a modest tactical corner indicator.
export function upcomingTurn(track,distance){
  const a=bendAt(track,distance+18),b=bendAt(track,distance+48),c=bendAt(track,distance+78);
  return clamp((c-2*b+a)/1.75,-1,1);
}
// Player and offline rivals have physical footprints. Contact only applies in the
// real four-car mode, not against a time-trial ghost or during the starting grid.
export function resolveRaceTraffic(player,rivals){
  if(player.finished||player.timedOut||player.time<1.5||player.height>.55||player.trafficUntil>player.time)return false;
  const rival=rivals.find(r=>!r.finished&&!r.timedOut&&r.height<.55&&Math.abs(r.distance-player.distance)<3.5&&Math.abs(r.lane-player.lane)<.30);
  if(!rival)return false;
  const side=player.lane===rival.lane?(rival.lane>=0?-1:1):Math.sign(player.lane-rival.lane);
  const impact=Math.max(4,Math.abs(player.speed-rival.speed)*.42);
  player.speed=Math.max(9,player.speed-impact);
  player.lane=clamp(player.lane+side*.23,-1.78,1.78);
  player.trafficUntil=player.time+.75;
  player.incidents++;
  flash(player,'hit');return true;
}
export function rallyRank(player,rivals){
  const ahead=rivals.filter(rival=>{
    if(rival.finished)return !player.finished||rival.time<player.time;
    return !player.finished&&rival.distance>player.distance+.01;
  }).length;
  return ahead+1;
}

export function medalFor(track,time){
  const index=track.medals.findIndex(target=>time<=target);
  return index<0?'':(['gold','silver','bronze'][index]);
}

export function formatTime(seconds){
  const ms=Math.max(0,Math.round(seconds*1000));
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
}

const LEGACY_HEADER=6;
const HEADER=7;
const MAX_CODE=2250;
export function packReplay(race){
  if(!race.finished)return '';
  const track=TRACKS[race.trackId];
  const data=new Uint8Array(HEADER+race.samples.length*4),view=new DataView(data.buffer);
  data[0]=2;data[1]=race.trackId;view.setUint32(2,Math.round(race.time*1000));data[6]=race.carId;
  race.samples.forEach((point,index)=>{
    const offset=HEADER+index*4;
    view.setUint16(offset,Math.round(point.distance/track.length*65535));
    data[offset+2]=Math.round(clamp(point.lane,-1.8,1.8)*70)+128;
    data[offset+3]=Math.round(clamp(point.height,0,3.2)*75);
  });
  return btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}

export function unpackReplay(input){
  if(typeof input!=='string'||input.length>MAX_CODE||!/^[\w-]+$/.test(input))return null;
  try{
    const data=Uint8Array.from(atob(input.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
    const header=data[0]===1?LEGACY_HEADER:data[0]===2?HEADER:0;
    if(!header||data.length<header+8||(data.length-header)%4)return null;
    const trackId=data[1],track=TRACKS[trackId];
    const carId=header===HEADER?data[6]:0;
    if(!track||!CARS[carId])return null;
    const view=new DataView(data.buffer),time=view.getUint32(2)/1000;
    const count=(data.length-header)/4;
    if(time<track.length/60||time>MAX_TIME||Math.abs(count-(Math.ceil(time/SAMPLE_TIME)+1))>1)return null;
    const samples=[];
    let previous=0;
    for(let offset=header;offset<data.length;offset+=4){
      const position=view.getUint16(offset),lane=(data[offset+2]-128)/70,height=data[offset+3]/75;
      if(position<previous||Math.abs(lane)>1.81||height>3.2)return null;
      previous=position;
      samples.push({distance:position/65535*track.length,lane,height});
    }
    if(samples[0].distance!==0||previous!==65535)return null;
    return {trackId,carId,time,samples,code:input};
  }catch{return null;}
}

export function gapToReplay(replay,distance,time){
  if(!replay||distance<15)return null;
  const {samples}=replay,last=samples.length-1;
  if(distance>=samples[last].distance)return time-replay.time;
  let low=0,high=last;
  while(high-low>1){
    const mid=(low+high)>>1;
    if(samples[mid].distance<distance)low=mid;
    else high=mid;
  }
  const previous=samples[low].distance,next=samples[high].distance;
  const progress=clamp((distance-previous)/Math.max(.001,next-previous),0,1);
  const end=high===last?replay.time:high*SAMPLE_TIME;
  return time-(low*SAMPLE_TIME+progress*(end-low*SAMPLE_TIME));
}

export function ghostAt(replay,time){
  if(!replay)return null;
  const {samples}=replay,last=samples.length-1;
  if(time>=replay.time)return samples[last];
  const i=clamp(Math.floor(time/SAMPLE_TIME),0,last-1),before=samples[i],after=samples[i+1];
  const duration=i+1===last?replay.time-i*SAMPLE_TIME:SAMPLE_TIME;
  const mix=clamp((time-i*SAMPLE_TIME)/Math.max(.001,duration),0,1);
  const interpolate=key=>before[key]+(after[key]-before[key])*mix;
  return {distance:interpolate('distance'),lane:interpolate('lane'),height:interpolate('height')};
}
