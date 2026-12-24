export const shotPatterns=[
  [-7,7],
  [-14,0,14],
  [-21,-7,7,21],
  [-30,-15,0,15,30],
];

export function shotPattern(level){
  return shotPatterns[Math.max(1,Math.min(4,Math.floor(level)||1))-1];
}

export function stageRules(stage){
  const level=Math.max(1,Math.floor(stage)||1);
  return {
    waveDuration:Math.min(70,40+(level-1)*6),
    spawnInterval:Math.max(3.4,6.2-(level-1)*.28),
    enemySpeed:Math.min(270,118+level*12),
    enemyHealth:Math.min(6,1+Math.floor((level-1)/2)),
    boss:true,
    bossHealth:Math.min(180,30+level*10),
    bossSpeed:Math.min(135,65+level*6),
  };
}

export const waveCount=3;
export const castleMissLimit=3;

export function stageProgress(rules,elapsed){
  const wave=Math.min(waveCount,1+Math.floor(elapsed/rules.waveDuration));
  return {
    wave,
    secondsLeft:Math.max(0,Math.ceil(rules.waveDuration*waveCount-elapsed)),
  };
}

export function canClearStage(rules,{elapsed,hearts,bossDefeated}){
  return hearts>0&&elapsed>=rules.waveDuration*waveCount&&(!rules.boss||bossDefeated);
}

export function nextCombo(combo,elapsed){
  return elapsed>2.8?1:combo+1;
}

export function upgradeLevel(level){
  return Math.min(4,Math.max(1,Math.floor(level)||1)+1);
}

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export const projectileSpeed=760;
export function fireInterval(speed=1){return Math.max(.078,.17-(Math.max(1,Math.min(4,speed))-1)*.03)}
export function playerBounds(width,height){
  return {left:Math.min(31,width/2),right:Math.max(width-31,width/2),
    top:Math.min(146,height*.36),bottom:Math.max(Math.min(146,height*.36),height-Math.min(186,height*.34))};
}
export function movePlayer(player,controls,dt,width,height){
  const b=playerBounds(width,height);
  const dx=Number(!!controls.right)-Number(!!controls.left),dy=Number(!!controls.down)-Number(!!controls.up);
  if(dx||dy){
    player.targetX=null;player.targetY=null;
    const magnitude=Math.hypot(dx,dy);
    player.x+=dx/magnitude*315*dt;player.y+=dy/magnitude*315*dt;
  }else if(player.targetX!=null&&player.targetY!=null){
    const x=clamp(player.targetX,b.left,b.right),y=clamp(player.targetY,b.top,b.bottom);
    player.x+=(x-player.x)*Math.min(1,dt*16);player.y+=(y-player.y)*Math.min(1,dt*16);
  }
  player.x=clamp(player.x,b.left,b.right);player.y=clamp(player.y,b.top,b.bottom);
}
export function circlesOverlap(x1,y1,x2,y2,r){return Math.hypot(x1-x2,y1-y2)<r}
export function segmentHits(x1,y1,x2,y2,cx,cy,radius){
  const dx=x2-x1,dy=y2-y1;
  const t=clamp(((cx-x1)*dx+(cy-y1)*dy)/(dx*dx+dy*dy||1),0,1);
  return circlesOverlap(x1+dx*t,y1+dy*t,cx,cy,radius);
}

// Temporary arcade aid pickups are local game state, never an account balance.
export const aidDurations=Object.freeze({magnet:8,slow:6});
export const pickupKinds=Object.freeze(['heart','shield','power','speed','spread','magnet','slow','pulse']);
export function waveAidKind(stage,wave){return (stage+wave)%2===0?'magnet':'slow'}
export function applyPickup(s,kind){
  switch(kind){
    case 'heart':if(s.hearts>0)s.hearts=Math.min(5,s.hearts+1);break;
    case 'shield':s.shield=5;break;
    case 'power':s.power=Math.min(3,s.power+1);break;
    case 'speed':s.fireSpeed=Math.min(4,s.fireSpeed+1);break;
    case 'spread':s.weapon=upgradeLevel(s.weapon);break;
    case 'magnet':case 'slow':s.aids[kind]=aidDurations[kind];break;
    case 'pulse':
      s.hostile=s.hostile.filter(shot=>!circlesOverlap(shot.x,shot.y,s.player.x,s.player.y,160));
      s.pulse=.75;break;
  }
}
export function tickAids(aids,dt){
  for(const key of Object.keys(aidDurations))aids[key]=Math.max(0,aids[key]-dt);
}
export function enemyMotionFactor(aids){return aids.slow>0?.60:1}
export function movePickup(drop,player,aids,dt){
  const dx=player.x-drop.x,dy=player.y-drop.y,d=Math.hypot(dx,dy);
  if(aids.magnet>0&&d<150&&d>0){
    const step=Math.min(d,260*dt);drop.x+=dx/d*step;drop.y+=dy/d*step;
  }else drop.y+=drop.vy*dt;
}

// Squadrons are shared rows rather than independent wandering targets. Each row
// keeps its spacing and drift, with stage/wave difficulty and no purchase effect.
export function formationRow(stage,wave,sequence,width){
  const count=Math.min(5,Math.max(2,width<340?2+wave-1:3+wave-1));
  const margin=Math.max(28,width*.10);
  const lanes=Array.from({length:count},(_,i)=>(margin+i*(width-2*margin)/(count-1))/width);
  const type=['bat','fuzz','glitch'][(sequence+wave+stage-2)%3];
  return {count,lanes,type,phase:(sequence%7)*.78,sway:Math.min(13,margin-23),speedScale:1+(wave-1)*.07};
}
export function shouldSpawnFinalBoss(rules,{elapsed,enemies,boss,bossDefeated}){
  return rules.boss&&elapsed>=rules.waveDuration*waveCount&&!boss&&!bossDefeated&&enemies.length===0;
}
export function bossDimensions(width){
  const w=Math.min(282,Math.max(110,width*.70));
  return {width:w,height:w*.455,hitRx:w*.47,hitRy:w*.224};
}
export function bossHitSegment(x1,y1,x2,y2,boss,width){
  const {hitRx,hitRy}=bossDimensions(width);
  return segmentHits((x1-boss.x)/hitRx,(y1-boss.y)/hitRy,(x2-boss.x)/hitRx,(y2-boss.y)/hitRy,0,0,1);
}
