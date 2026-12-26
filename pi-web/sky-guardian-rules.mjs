import {guardianAircraftById} from './sky-guardian-catalog.mjs';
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
    spawnInterval:Math.max(1.5,3.0-(level-1)*.13-Math.log2(level)*.05),
    enemySpeed:Math.min(245,114+level*8),
    enemyHealth:Math.min(4,1+Math.floor((level-1)/4)),
    missLimit:Math.min(12,7+Math.floor(Math.log2(level))),
    enemyLimit:64,
    boss:true,
    bossHealth:Math.min(2400,390+(level-1)*75+Math.floor(Math.log2(level)*70)),
    bossSpeed:Math.min(182,96+level*9),
    rockInterval:Math.max(2.3,5.2-(level-1)*.31),
    rockSpeed:Math.min(178,76+(level-1)*7),
    rockLimit:Math.min(5,2+Math.floor((level-1)/2)),
  };
}

export const waveCount=3;
export const castleMissLimit=7;
// Bounded arrays preserve the same game rules on slower devices and at high stages.
export const guardianEntityLimits=Object.freeze({enemies:64,shots:180,hostile:88,drops:24});
export function appendGuardianEntities(array,items,limit){
  const count=Math.max(0,Math.min(items.length,limit-array.length));
  if(count)array.push(...items.slice(0,count));
  return count;
}
export function stageStartLoadout(stage){const n=Math.max(1,Math.floor(stage)||1);return {weapon:n>=6?3:n>=3?2:1,power:n>=7?2:1,fireSpeed:n>=5?2:1};}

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
// Abstract pixel-art game effects only. Purchased aircraft enhance local play,
// never alter ownership, wallet balances, stage timers, or monetary rewards.
const arcadeAircraftStyles=Object.freeze({
  hero:Object.freeze({kind:'bolt',damage:1,width:5,length:25,radius:0,side:false,label:'طلقات أساسية'}),
  crimson:Object.freeze({kind:'plasma',damage:1.25,width:8,length:30,radius:2,side:false,label:'بلازما أقوى'}),
  phantom:Object.freeze({kind:'laser',damage:1.5,width:7,length:42,radius:2,side:false,label:'ليزر أزرق'}),
  gold:Object.freeze({kind:'laser',damage:1.7,width:9,length:48,radius:3,side:true,label:'ليزر وصواريخ جانبية'}),
});
export function arcadeAircraftStyle(id){return arcadeAircraftStyles[guardianAircraftById(id).art]||arcadeAircraftStyles.hero;}
export function arcadeVolley(state){
  const style=arcadeAircraftStyle(state.aircraft),count=shotPattern(state.weapon),spread=Math.min(30,11+count.length*3);
  const power=clamp(Math.floor(state.power)||1,1,3);
  const number=Math.max(0,Math.floor(state.volleyNumber)||0)+1;
  state.volleyNumber=number;
  const shots=count.map(offset=>({
    x:state.player.x+offset*spread/25,y:state.player.y-35,vx:offset*.65,vy:-projectileSpeed,
    damage:power*style.damage,kind:style.kind,width:style.width,length:style.length,hitRadius:style.radius
  }));
  if(style.side&&number%8===1){
    for(const side of [-1,1])shots.push({
      x:state.player.x+side*30,y:state.player.y-9,vx:side*12,vy:-projectileSpeed*.86,
      damage:power*2,kind:'side-pulse',width:12,length:36,hitRadius:4
    });
  }
  return shots;
}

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
  const count=Math.min(width<340?4:5,Math.max(3,3+wave-1+((stage+sequence)%3===0&&stage>1?1:0)));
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

// Boss health is independent of aircraft identity: better arcade abilities help,
// but every aircraft still encounters the same three-phase challenge.
export const lossAnimationSeconds=1.45;
export const bossVictorySeconds=3.1;
export function bossPhase(hp,max){
  const fraction=hp/Math.max(1,max);
  return fraction>2/3?1:fraction>1/3?2:3;
}
export function bossHealthForLoadout(rules,loadout){
  // More powerful earned upgrades still help, while no loadout erases a boss
  // in one short volley. Aircraft-specific abilities never inflate boss health.
  const weapon=clamp(Math.floor(loadout.weapon)||1,1,4);
  const power=clamp(Math.floor(loadout.power)||1,1,3);
  const speed=clamp(Math.floor(loadout.fireSpeed)||1,1,4);
  return Math.round(rules.bossHealth*(1+.16*(weapon-1)+.17*(power-1)+.10*(speed-1)));
}
export function createFinalBoss(rules,loadout,width,height){
  const hp=bossHealthForLoadout(rules,loadout);
  return {x:width/2,y:Math.max(169,height*.24),hp,max:hp,speed:rules.bossSpeed,direction:1,
    phase:1,shieldFor:.9,cycle:0,warning:null};
}
export function applyBossHit(boss,damage){
  if(boss.shieldFor>0||boss.hp<=0)return {hit:false,defeated:false,phaseChanged:false};
  boss.hp=Math.max(0,boss.hp-Math.max(0,damage));
  const next=bossPhase(boss.hp,boss.max),phaseChanged=boss.hp>0&&next!==boss.phase;
  if(phaseChanged){boss.phase=next;boss.shieldFor=.95;}
  return {hit:true,defeated:boss.hp===0,phaseChanged};
}
// Readable, preset fantastical orb patterns. Each fan leaves wide spaces and
// gives a visible wind-up before release; stage/phase gradually increase pace.
const arcadeFans=[
  [[-.48,0,.48],[-.68,-.23,.23,.68]],
  [[-.72,-.36,0,.36,.72],[-.60,-.19,.19,.60]],
  [[-.82,-.49,-.16,.16,.49,.82],[-.70,-.35,0,.35,.70]]
];
export function bossArcadePattern(stage,phase,cycle){
  const tier=clamp(Math.floor(phase)||1,1,3),level=Math.max(1,Math.floor(stage)||1);
  const angles=arcadeFans[tier-1][Math.abs(Math.floor(cycle)||0)%2];
  return {angles:[...angles],speed:Math.min(268,155+level*9+tier*17),
    interval:Math.max(.67,1.28-(level-1)*.045-(tier-1)*.16),
    warning:Math.max(.30,.46-(level-1)*.012-(tier-1)*.035)};
}
export function rockForStage(rules,stage,sequence,width,{boss=false}={}){
  const i=Math.max(0,Math.floor(sequence)||0),level=Math.max(1,Math.floor(stage)||1);
  const sizes=boss?[15,20,16,24]:level===1?[17,22,14,27,19]:[18,25,16,30,22,28];
  const radius=sizes[i%sizes.length];
  const lanes=[.18,.76,.40,.89,.58,.12,.67];
  const min=radius+6,max=Math.max(min,width-radius-6);
  const hp=Math.min(4,1+(radius>=24?1:0)+Math.floor((level-1)/4));
  return {x:clamp(width*lanes[i%lanes.length],min,max),y:-radius-12,
    radius,kind:i%4,hp,maxHp:hp,angle:(i%12)*.49,spin:(i%2===0?1:-1)*(.35+(i%3)*.17),
    vx:(i%2===0?1:-1)*(12+(i%4)*6),vy:rules.rockSpeed*(boss ? .84 : 1)+(i%3)*8};
}
export function moveRock(rock,dt,width){
  rock.x+=rock.vx*dt;rock.y+=rock.vy*dt;rock.angle+=rock.spin*dt;
  const min=rock.radius+3,max=Math.max(min,width-rock.radius-3);
  if(rock.x<min||rock.x>max){rock.x=clamp(rock.x,min,max);rock.vx*=-1;}
}
export function rockCollision(rock,player,previousPlayer=player){
  return segmentHits(previousPlayer.x,previousPlayer.y,player.x,player.y,rock.x,rock.y,rock.radius+15);
}

export function tickFinale(state,dt){
  if(state.hearts<=0){
    state.deathTimer=Math.max(0,(state.deathTimer||0)-dt);
    return state.deathTimer>0?'animating':'gameover';
  }
  if(state.bossDefeated){
    state.victoryTimer=Math.max(0,(state.victoryTimer||0)-dt);
    return state.victoryTimer>0?'animating':'stage-clear';
  }
  return null;
}

// Scenic worlds drift past only occasionally, with a clear stretch of black
// starfield between visits. They are background scenery, never hit targets.
export const planetPassInterval=32;
export const planetPassDuration=14;
export const planetPassLead=8;
const planetKinds=['gas','ocean','moon','rust'];
export function planetPassAt(time,stage,width,height){
  const elapsed=Math.max(0,Number(time)||0)-planetPassLead;
  if(elapsed<0)return null;
  const index=Math.floor(elapsed/planetPassInterval);
  const offset=elapsed-index*planetPassInterval;
  if(offset>=planetPassDuration)return null;
  const level=Math.max(1,Math.floor(stage)||1),kind=planetKinds[(index+level-1)%planetKinds.length];
  const progress=offset/planetPassDuration;
  const radius=Math.min(70,Math.max(20,width*({gas:.165,ocean:.132,moon:.10,rust:.145}[kind])));
  const side=(index+level)%2===0?1:-1;
  const lane=side>0?.76:.24;
  return {kind,index,progress,radius,x:width*lane+side*Math.sin(progress*Math.PI)*width*.035,
    y:-radius-12+(height+radius*2+24)*progress};
}
