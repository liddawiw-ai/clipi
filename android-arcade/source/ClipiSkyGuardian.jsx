import {ui as localizeRaw,isRTL,interfaceLocale} from './interface-language.mjs';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import './clipi-sky-guardian.css';
import {createGuardianAudio} from './sky-guardian-audio.mjs';
import useArcadeProgress from './useArcadeProgress';
import hitSound from './assets/guardian-audio/hit.mp3';
import bossSound from './assets/guardian-audio/boss.mp3';
import defeatSound from './assets/guardian-audio/defeat.mp3';
import engineSound from './assets/guardian-audio/engine.mp3';
const guardianSoundUrls={hit:hitSound,boss:bossSound,defeat:defeatSound,engine:engineSound};
import GuardianHangar,{useGuardianHangar} from './GuardianHangar';
import {defaultAircraft,guardianAircraftById} from './sky-guardian-catalog.mjs';
import {drawCitadel,drawGuardian,drawDrone,drawCapitalShip,drawPowerCell,drawAidField,drawArcadeBolt,drawHostileOrb,preloadGuardianSprites,drawAsteroid,drawBlast,drawDebris,drawBossWarning} from './sky-guardian-scene.mjs';
import {guardianEntityLimits,appendGuardianEntities,stageStartLoadout,nextCombo,stageProgress,stageRules,canClearStage,upgradeLevel,waveCount,movePlayer,playerBounds,arcadeVolley,fireInterval,segmentHits,aidDurations,pickupKinds,waveAidKind,applyPickup,tickAids,enemyMotionFactor,movePickup,formationRow,shouldSpawnFinalBoss,bossDimensions,bossHitSegment,lossAnimationSeconds,bossVictorySeconds,createFinalBoss,applyBossHit,bossArcadePattern,rockForStage,moveRock,rockCollision,tickFinale} from './sky-guardian-rules.mjs';

const BEST_KEY='clipi.skyGuardian.best.v1';
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const blankControls=()=>({left:false,right:false,up:false,down:false});
const random=(min,max)=>min+Math.random()*(max-min);

function readBest(uid){
  try{return Math.max(0,Number(localStorage.getItem(BEST_KEY+'.'+encodeURIComponent(uid)))||0)}
  catch(error){console.warn('Sky Guardian could not read its local best score:',error.message);return 0}
}

function tone(audio,kind){
  if(!audio||audio.muted||audio.context.state!=='running')return;
  const context=audio.context,now=context.currentTime;
  const settings={fire:[620,.055,'sine'],hit:[180,.12,'triangle'],burst:[260,.22,'sawtooth'],
    pickup:[920,.2,'sine'],hurt:[115,.26,'triangle'],boss:[95,.6,'sawtooth'],
    victory:[740,.44,'triangle'],defeat:[125,.5,'sine']}[kind];
  if(!settings)return;
  const [frequency,duration,type]=settings;
  const oscillator=context.createOscillator(),gain=context.createGain();
  oscillator.type=type;oscillator.frequency.setValueAtTime(frequency,now);
  if(kind==='pickup'||kind==='victory')oscillator.frequency.exponentialRampToValueAtTime(frequency*1.55,now+duration);
  if(kind==='hurt'||kind==='boss'||kind==='defeat')oscillator.frequency.exponentialRampToValueAtTime(frequency*.55,now+duration);
  gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(kind==='fire'?.035:.09,now+.012);
  gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  oscillator.connect(gain);gain.connect(context.destination);oscillator.start(now);oscillator.stop(now+duration+.02);
}

function freshGame(stage=1,score=0,aircraft=defaultAircraft){
  return {stage,score,aircraft,pulse:0,rules:stageRules(stage),hearts:3,...stageStartLoadout(stage),combo:0,comboAge:9,
    player:{x:0,targetX:null,targetY:null,y:0},invulnerable:0,shield:0,fireTimer:0,volleyNumber:0,spawnTimer:.3,
    wave:0,formation:0,misses:0,aids:{magnet:0,slow:0},waveAidGiven:false,enemyMotionTime:0,enemies:[],shots:[],hostile:[],drops:[],particles:[],
    rocks:[],rockTimer:4.2,rockSequence:0,blasts:[],deathTimer:0,victoryTimer:0,
    boss:null,bossWreck:null,bossDefeated:false,bossShot:1.2,elapsed:0};
}

function spawnFormation(state,width,wave){
  const row=formationRow(state.stage,wave,state.formation++,width);
  const hp=state.rules.enemyHealth;
  for(const lane of row.lanes){
    const x=width*lane;
    appendGuardianEntities(state.enemies,[{type:row.type,x,originX:x,y:-35,sway:row.sway,phase:row.phase,
      speed:state.rules.enemySpeed*row.speedScale,hp,maxHp:hp,radius:16}],guardianEntityLimits.enemies);
  }
}
function addBurst(state,x,y,color,count=12,shards=false){
  for(let i=0;i<count;i++){
    const angle=Math.random()*Math.PI*2,speed=random(shards?55:35,shards?250:180);
    const max=shards?random(.55,1.10):random(.28,.8);
    state.particles.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:max,max,color,
      size:random(shards?2.5:1.5,shards?6:4),shard:shards&&i%3===0,angle,spin:random(-5,5)});
  }
  // Bound transient drawing work when a full squad bursts together.
  if(state.particles.length>340)state.particles.splice(0,state.particles.length-340);
}
const blastDesign={
  impact:{radius:25,duration:.38,color:'#bbecff',particles:9},
  hit:{radius:19,duration:.27,color:'#ffdb94',particles:7},
  enemy:{radius:49,duration:.72,color:'#ffc66d',particles:25},
  rock:{radius:37,duration:.64,color:'#c5b6a5',particles:16},
  boss:{radius:155,duration:2.85,color:'#ff9a69',particles:110},
  player:{radius:116,duration:1.34,color:'#ff835e',particles:96},
};
function addExplosion(state,x,y,kind,color){
  const design=blastDesign[kind];
  state.blasts.push({x,y,kind,radius:design.radius,max:design.duration,life:design.duration,seed:random(0,Math.PI*2)});
  addBurst(state,x,y,color||design.color,design.particles,kind!=='impact');
  if(kind==='boss'||kind==='player')addBurst(state,x,y,'#fff0ab',28,true);
  if(state.blasts.length>28)state.blasts.splice(0,state.blasts.length-28);
}
function advanceEffects(s,dt){
  for(let i=s.particles.length-1;i>=0;i--){
    const p=s.particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;
    p.vx*=1-Math.min(.15,dt*1.8);p.vy*=1-Math.min(.15,dt*1.8);p.angle+=p.spin*dt;p.life-=dt;
    if(p.life<=0)s.particles.splice(i,1);
  }
  for(let i=s.blasts.length-1;i>=0;i--){s.blasts[i].life-=dt;if(s.blasts[i].life<=0)s.blasts.splice(i,1);}
}

function advanceBossWreck(state,dt){
  const wreck=state.bossWreck;if(!wreck)return;
  wreck.age+=dt;
  while(wreck.burstStep<6&&wreck.age>=.24+wreck.burstStep*.37){
    const i=wreck.burstStep++,x=wreck.x+[-58,42,-24,68,-45,12][i],y=wreck.y+[-17,8,32,-29,2,-8][i];
    addExplosion(state,x,y,'enemy','#ff9c42');
  }
}
function drawScene(ctx,state,width,height,name,time){
  ctx.clearRect(0,0,width,height);drawCitadel(ctx,width,height,time,state.stage);
  drawAidField(ctx,state,width,height,time);
  state.drops.forEach(drop=>drawPowerCell(ctx,drop,time));
  state.rocks.forEach(rock=>drawAsteroid(ctx,rock));
  state.shots.forEach(shot=>drawArcadeBolt(ctx,shot,guardianAircraftById(state.aircraft)));
  state.hostile.forEach(shot=>drawHostileOrb(ctx,shot));
  state.enemies.forEach(enemy=>drawDrone(ctx,enemy,time));
  drawCapitalShip(ctx,state.boss,time);drawBossWarning(ctx,state.boss,width);
  if(state.bossWreck){const wreck=state.bossWreck;ctx.save();ctx.globalAlpha=Math.max(0,1-wreck.age/bossVictorySeconds);drawCapitalShip(ctx,{...wreck,x:wreck.x+4*wreck.age,y:wreck.y+18*wreck.age},time);ctx.restore();}
  if(state.hearts>0)drawGuardian(ctx,state,(name||localizeRaw('ضيف')).slice(0,20),time);
  state.blasts.forEach(blast=>drawBlast(ctx,blast));
  state.particles.forEach(p=>drawDebris(ctx,p));
}

export default function ClipiSkyGuardian({userName,uid,request,onExit}){
  const canvasRef=useRef(null),stateRef=useRef(freshGame()),audioRef=useRef(null),controls=useRef(blankControls()),buttonPointers=useRef(new Map());
  const [phase,setPhase]=useState('menu'),[muted,setMuted]=useState(false);
  const hangar=useGuardianHangar(uid,request);
  const {nextStage:resumeStage,ready:progressReady,completeStage}=useArcadeProgress(uid,request,'guardian');
  const [hud,setHud]=useState({stage:1,score:0,hearts:3,weapon:1,combo:0,boss:null,
    aids:{magnet:0,slow:0},wave:1,secondsLeft:stageRules(1).waveDuration*waveCount});
  const [best,setBest]=useState(()=>readBest(uid)),[landscape,setLandscape]=useState(false);
  const announce=useCallback(s=>setHud({stage:s.stage,score:s.score,hearts:s.hearts,weapon:s.weapon,
    ...stageProgress(s.rules,s.elapsed),aids:{...s.aids},combo:s.combo,boss:s.boss?{hp:s.boss.hp,max:s.boss.max,phase:s.boss.phase}:null}),[]);

  const start=useCallback(()=>{
    if(!progressReady)return;
    const s=freshGame(resumeStage,0,hangar.selected),canvas=canvasRef.current,box=canvas?.getBoundingClientRect();
    if(box){s.player.x=box.width/2;s.player.y=playerBounds(box.width,box.height).bottom;}
    controls.current=blankControls();stateRef.current=s;announce(s);setPhase('playing');
    const AudioContextClass=window.AudioContext||window.webkitAudioContext;
    if(AudioContextClass){
      try{
        if(!audioRef.current){
          const context=new AudioContextClass();
          audioRef.current={context,muted,effects:createGuardianAudio(context,guardianSoundUrls)};
        }
        const audio=audioRef.current;
        audio.muted=muted;audio.effects.setMuted(muted);
        audio.effects.setActive(false);audio.effects.setEngine(true);audio.effects.resume();
      }catch(error){console.warn('Sky Guardian sound is unavailable:',error.message);}
    }
    tone(audioRef.current,'pickup');
  },[announce,muted,hangar.selected,progressReady,resumeStage]);

  const togglePause=useCallback(()=>{
    if(phase==='playing'&&stateRef.current.hearts>0&&!stateRef.current.bossDefeated){
      controls.current=blankControls();stateRef.current.player.targetX=null;stateRef.current.player.targetY=null;setPhase('paused');audioRef.current?.effects.setActive(false);void audioRef.current?.context.suspend().catch(()=>{});
    }else if(phase==='paused'){setPhase('playing');audioRef.current?.effects.setEngine(true);audioRef.current?.effects.resume();}
  },[phase]);

  useEffect(()=>{const audio=audioRef.current;if(audio){audio.muted=muted;audio.effects.setMuted(muted)}},[muted]);
  useEffect(()=>preloadGuardianSprites(),[]);

  useEffect(()=>{
    const node=canvasRef.current;if(!node)return;
    const ctx=node.getContext('2d',{alpha:false});if(!ctx)return;
    let frame=0,last=0,hudAt=0,live=true,dpr=1,width=0,height=0,shotSoundAt=0;
    const resize=()=>{
      const rect=node.getBoundingClientRect();width=Math.max(1,rect.width);height=Math.max(1,rect.height);
      dpr=Math.min(window.devicePixelRatio||1,2);node.width=Math.round(width*dpr);node.height=Math.round(height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);const s=stateRef.current;
      const b=playerBounds(width,height);s.player.x=clamp(s.player.x||width/2,b.left,b.right);s.player.y=clamp(s.player.y||b.bottom,b.top,b.bottom);
    };
    const size=new ResizeObserver(resize);size.observe(node);resize();
    let dragId=null;
    const setTarget=event=>{
      if(phase!=='playing'||stateRef.current.hearts<=0||stateRef.current.bossDefeated)return;
      if(event.type==='pointerdown'){
        if(dragId!==null)return;
        dragId=event.pointerId;
        try{node.setPointerCapture(event.pointerId)}catch{}
      }
      if(event.pointerId!==dragId)return;
      const rect=node.getBoundingClientRect(),b=playerBounds(width,height),p=stateRef.current.player;
      controls.current=blankControls();
      p.targetX=clamp(event.clientX-rect.left,b.left,b.right);
      p.targetY=clamp(event.clientY-rect.top,b.top,b.bottom);
    };
    const releaseDrag=event=>{
      if(dragId!==event.pointerId)return;
      dragId=null;
      if(event.type==='pointercancel'||event.type==='lostpointercapture'){
        stateRef.current.player.targetX=null;stateRef.current.player.targetY=null;
      }
    };
    const release=()=>{buttonPointers.current.clear();controls.current=blankControls();stateRef.current.player.targetX=null;stateRef.current.player.targetY=null;dragId=null};
    const releaseButton=event=>{const direction=buttonPointers.current.get(event.pointerId);if(!direction)return;buttonPointers.current.delete(event.pointerId);if(![...buttonPointers.current.values()].includes(direction))controls.current[direction]=false;};
    const onVisibility=()=>{
      if(document.hidden){
        audioRef.current?.effects.setActive(false);void audioRef.current?.context.suspend().catch(()=>{});
        if(phase==='playing'&&stateRef.current.hearts>0&&!stateRef.current.bossDefeated){release();setPhase('paused');}
      }
    };
    const keyDirections={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',a:'left',d:'right',w:'up',s:'down'};
    const keyboard=event=>{
      const direction=keyDirections[event.key];
      if(!direction||phase!=='playing'||stateRef.current.hearts<=0||stateRef.current.bossDefeated)return;
      event.preventDefault();
      controls.current[direction]=event.type==='keydown';
      if(event.type==='keydown'){stateRef.current.player.targetX=null;stateRef.current.player.targetY=null;}
    };
    node.addEventListener('pointerdown',setTarget);node.addEventListener('pointermove',setTarget);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(type,releaseDrag);
    document.addEventListener('visibilitychange',onVisibility);window.addEventListener('blur',release);
    window.addEventListener('keydown',keyboard);window.addEventListener('keyup',keyboard);window.addEventListener('pointerup',releaseButton);window.addEventListener('pointercancel',releaseButton);
    function award(state,enemy){
      state.combo=nextCombo(state.combo,state.comboAge);state.comboAge=0;
      state.score+=10+Math.min(state.combo,20)*2+Math.min(1000,state.stage);
      addExplosion(state,enemy.x,enemy.y,'enemy',enemy.type==='glitch'?'#d7a3ff':'#ffd08c');audioRef.current?.effects.play('enemy');
      if(Math.random()<.21){
        appendGuardianEntities(state.drops,[{x:enemy.x,y:enemy.y,kind:pickupKinds[Math.floor(Math.random()*pickupKinds.length)],vy:55}],guardianEntityLimits.drops);
      }
    }
    function damagePlayer(state){
      if(state.hearts<=0||state.invulnerable>0)return;
      if(state.shield>0){addExplosion(state,state.player.x,state.player.y,'impact');return;}
      state.hearts=Math.max(0,state.hearts-1);state.invulnerable=2;
      if(state.hearts===0){
        state.deathTimer=lossAnimationSeconds;
        release();
        addExplosion(state,state.player.x,state.player.y,'player');
        audioRef.current?.effects.play('defeat');
      }else {addExplosion(state,state.player.x,state.player.y,'impact','#ffa7b3');tone(audioRef.current,'hurt');}
    }
    function finishLoss(state){
      const top=Math.max(best,state.score);setBest(top);
      try{localStorage.setItem(BEST_KEY+'.'+encodeURIComponent(uid),String(top))}
      catch(error){console.warn('Sky Guardian could not save its local best score:',error.message)}
      announce(state);setPhase('gameover');
    }
    function nextStage(state){tone(audioRef.current,'victory');announce(state);setPhase('stage-clear')}
    function scheduleFinale(state){
      announce(state);drawScene(ctx,state,width,height,userName,state.elapsed);
      frame=requestAnimationFrame(tick);
    }
    function tick(now){
      if(!live||phase!=='playing')return;
      const dt=last?Math.min(.04,(now-last)/1000):0;last=now;
      const s=stateRef.current,{player,rules}=s;
      const finale=tickFinale(s,dt);
      if(finale){
        advanceEffects(s,dt);advanceBossWreck(s,dt);
        const animationTime=s.elapsed+(s.hearts<=0?lossAnimationSeconds-s.deathTimer:bossVictorySeconds-s.victoryTimer);
        drawScene(ctx,s,width,height,userName,animationTime);
        if(finale==='gameover')finishLoss(s);
        else if(finale==='stage-clear'){s.bossWreck=null;nextStage(s);}
        else frame=requestAnimationFrame(tick);
        return;
      }
      s.elapsed+=dt;s.comboAge+=dt;if(s.comboAge>2.8)s.combo=0;
      const {wave,secondsLeft}=stageProgress(rules,s.elapsed);
      if(wave!==s.wave){
        s.wave=wave;s.formation=0;s.spawnTimer=.3;s.waveAidGiven=false;
        const kind=['spread','heart','shield'][wave-1];
        appendGuardianEntities(s.drops,[{x:width/2,y:Math.max(0,player.y-height*.32),kind,vy:65}],guardianEntityLimits.drops);

      }
      const waveElapsed=s.elapsed-(wave-1)*rules.waveDuration;
      if(!s.waveAidGiven&&secondsLeft>0&&waveElapsed>=rules.waveDuration*.40){
        s.waveAidGiven=true;
        const b=playerBounds(width,height);
        appendGuardianEntities(s.drops,[{x:clamp(player.x+(wave%2===1?50:-50),25,width-25),y:clamp(player.y-95,b.top-24,b.bottom-40),kind:waveAidKind(s.stage,wave),vy:48}],guardianEntityLimits.drops);
      }
      tickAids(s.aids,dt);
      const motionDt=dt*enemyMotionFactor(s.aids);
      s.pulse=Math.max(0,s.pulse-dt);
      s.enemyMotionTime+=motionDt;
      if(s.invulnerable>0)s.invulnerable=Math.max(0,s.invulnerable-dt);
      if(s.shield>0)s.shield=Math.max(0,s.shield-dt);
      const previousPlayer={x:player.x,y:player.y};
      movePlayer(player,controls.current,dt,width,height);s.fireTimer-=dt;
      if(s.fireTimer<=0){
        appendGuardianEntities(s.shots,arcadeVolley(s),guardianEntityLimits.shots);
        s.fireTimer+=fireInterval(s.fireSpeed);
        if(now-shotSoundAt>75){audioRef.current?.effects.play('fire');shotSoundAt=now;}
      }
      if(secondsLeft>0){
        s.spawnTimer-=dt;
        if(s.spawnTimer<=0){
          spawnFormation(s,width,wave);
          s.spawnTimer=Math.max(1.15,rules.spawnInterval-(wave-1)*.16);
        }
      }
      if(secondsLeft>0||s.boss){
        s.rockTimer-=motionDt;
        if(s.rockTimer<=0){
          const limit=s.boss?Math.min(3,rules.rockLimit):rules.rockLimit;
          if(s.rocks.length<limit)s.rocks.push(rockForStage(rules,s.stage,s.rockSequence++,width,{boss:!!s.boss}));
          s.rockTimer=rules.rockInterval+(s.boss?1.2:0);
        }
      }
      for(let i=s.shots.length-1;i>=0;i--){
        const shot=s.shots[i],previousX=shot.x,previousY=shot.y;shot.x+=shot.vx*dt;shot.y+=shot.vy*dt;
        if(shot.y<-(shot.length||25)){s.shots.splice(i,1);continue;}
        let hit=false;
        // A nearer asteroid absorbs the arcade bolt, and can break into debris
        // without awarding currency or manipulating the stage score.
        for(let j=s.rocks.length-1;j>=0;j--){
          const rock=s.rocks[j];
          if(segmentHits(previousX,previousY,shot.x,shot.y,rock.x,rock.y,rock.radius+3+(shot.hitRadius||0))){
            rock.hp-=shot.damage;hit=true;
            if(rock.hp<=0){s.rocks.splice(j,1);addExplosion(s,rock.x,rock.y,'rock');}
            else addExplosion(s,shot.x,shot.y,'hit','#d7c4ab');
            audioRef.current?.effects.play('hit');
            break;
          }
        }
        if(!hit&&s.boss&&bossHitSegment(previousX,previousY,shot.x,shot.y,s.boss,width)){
          const result=applyBossHit(s.boss,shot.damage);hit=true;
          addExplosion(s,shot.x,shot.y,result.hit?'hit':'impact');
          if(result.phaseChanged){s.bossShot=1.05;s.boss.warning=null;addExplosion(s,s.boss.x,s.boss.y,'impact');}
          if(result.defeated){
            addExplosion(s,s.boss.x,s.boss.y,'boss');s.score+=100+Math.min(1000,s.stage)*20;
            s.bossWreck={...s.boss,age:0,burstStep:0};s.boss=null;s.bossDefeated=true;s.victoryTimer=bossVictorySeconds;s.hostile=[];s.shots=[];
            audioRef.current?.effects.play('boss');
            // Save before the victory animation or any exit.
            if(canClearStage(rules,s))completeStage(s.stage);
          }else if(result.hit)audioRef.current?.effects.play('hit');
        }else if(!hit)for(let j=s.enemies.length-1;j>=0;j--){
          const enemy=s.enemies[j];
          if(segmentHits(previousX,previousY,shot.x,shot.y,enemy.x,enemy.y,enemy.radius+6+(shot.hitRadius||0))){
            enemy.hp-=shot.damage;hit=true;addExplosion(s,shot.x,shot.y,'hit');
            if(enemy.hp<=0){s.enemies.splice(j,1);award(s,enemy)}else audioRef.current?.effects.play('hit');
            break;
          }
        }
        if(hit)s.shots.splice(i,1);
        if(s.bossDefeated)break;
      }
      if(s.bossDefeated){scheduleFinale(s);return;}
      for(let i=s.rocks.length-1;i>=0;i--){
        const rock=s.rocks[i];moveRock(rock,motionDt,width);
        if(rockCollision(rock,player,previousPlayer)){
          s.rocks.splice(i,1);addExplosion(s,rock.x,rock.y,'rock');damagePlayer(s);
        }else if(rock.y>height+rock.radius)s.rocks.splice(i,1);
        if(s.hearts<=0)break;
      }
      if(s.hearts<=0){scheduleFinale(s);return;}
      for(let i=s.enemies.length-1;i>=0;i--){
        const enemy=s.enemies[i];enemy.y+=enemy.speed*motionDt;
        enemy.x=clamp(enemy.originX+Math.sin(s.enemyMotionTime*1.9+enemy.phase)*enemy.sway,23,width-23);
        if(segmentHits(previousPlayer.x,previousPlayer.y,player.x,player.y,enemy.x,enemy.y,enemy.radius+16)){
          s.enemies.splice(i,1);addExplosion(s,enemy.x,enemy.y,'enemy');damagePlayer(s);
        }else if(enemy.y>height-42){
          s.enemies.splice(i,1);addBurst(s,enemy.x,enemy.y,'#e28db6',8);
          s.misses++;
          if(s.misses>=rules.missLimit){s.misses=0;damagePlayer(s);}
        }
        if(s.hearts<=0)break;
      }
      if(s.hearts<=0){scheduleFinale(s);return;}
      if(shouldSpawnFinalBoss(rules,s)){
        s.boss=createFinalBoss(rules,s,width,height);
        s.bossShot=1.28;
        appendGuardianEntities(s.drops,[{x:clamp(player.x+42,25,width-25),y:Math.max(0,player.y-92),kind:'pulse',vy:45}],guardianEntityLimits.drops);
        tone(audioRef.current,'boss');
      }
      if(s.boss){
        const boss=s.boss;
        boss.x+=boss.speed*boss.direction*motionDt;
        const edge=bossDimensions(width).width/2+5;
        if(boss.x<edge||boss.x>width-edge){boss.x=clamp(boss.x,edge,width-edge);boss.direction*=-1;}
        boss.y=Math.max(169,height*.24)+Math.sin(s.enemyMotionTime*1.5)*Math.min(18,height*.025);
        boss.shieldFor=Math.max(0,boss.shieldFor-motionDt);
        const pattern=bossArcadePattern(s.stage,boss.phase,boss.cycle);
        s.bossShot-=motionDt;
        if(s.bossShot>0&&s.bossShot<=pattern.warning)boss.warning={angles:pattern.angles,remaining:s.bossShot};
        else if(s.bossShot<=0){
          for(const angle of pattern.angles){
            appendGuardianEntities(s.hostile,[{x:boss.x,y:boss.y+28,vx:Math.sin(angle)*pattern.speed,vy:Math.cos(angle)*pattern.speed}],guardianEntityLimits.hostile);
          }
          boss.cycle++;boss.warning=null;s.bossShot=pattern.interval;
        }
      }
      for(let i=s.hostile.length-1;i>=0;i--){
        const shot=s.hostile[i],previousX=shot.x,previousY=shot.y;shot.x+=shot.vx*motionDt;shot.y+=shot.vy*motionDt;
        if(segmentHits(previousX-previousPlayer.x,previousY-previousPlayer.y,shot.x-player.x,shot.y-player.y,0,0,24)){
          s.hostile.splice(i,1);addExplosion(s,shot.x,shot.y,'impact');damagePlayer(s);
        }
        else if(shot.y>height+20||shot.y<-20||shot.x<-20||shot.x>width+20)s.hostile.splice(i,1);
        if(s.hearts<=0)break;
      }
      if(s.hearts<=0){scheduleFinale(s);return;}
      for(let i=s.drops.length-1;i>=0;i--){
        const drop=s.drops[i];movePickup(drop,player,s.aids,dt);
        if(Math.hypot(drop.x-player.x,drop.y-player.y)<28){
          applyPickup(s,drop.kind);
          s.drops.splice(i,1);tone(audioRef.current,'pickup');
        }else if(drop.y>height+15)s.drops.splice(i,1);
      }
      advanceEffects(s,dt);
      if(now-hudAt>120){announce(s);hudAt=now;}
      drawScene(ctx,s,width,height,userName,s.elapsed);
      frame=requestAnimationFrame(tick);
    }
    drawScene(ctx,stateRef.current,width,height,userName,stateRef.current.elapsed);
    frame=requestAnimationFrame(tick);
    return ()=>{
      live=false;cancelAnimationFrame(frame);size.disconnect();node.removeEventListener('pointerdown',setTarget);
      node.removeEventListener('pointermove',setTarget);document.removeEventListener('visibilitychange',onVisibility);
      for(const type of ['pointerup','pointercancel','lostpointercapture'])node.removeEventListener(type,releaseDrag);
      window.removeEventListener('blur',release);window.removeEventListener('keydown',keyboard);window.removeEventListener('keyup',keyboard);window.removeEventListener('pointerup',releaseButton);window.removeEventListener('pointercancel',releaseButton);release();
    };
  },[phase,best,userName,announce,completeStage]);

  useEffect(()=>()=>{const audio=audioRef.current;if(audio){audio.effects.dispose();void audio.context.close().catch(()=>{});audioRef.current=null}},[]);
  useEffect(()=>{
    const update=()=>setLandscape(window.innerWidth>window.innerHeight);
    update();window.addEventListener('resize',update);return ()=>window.removeEventListener('resize',update);
  },[]);

  function continueStage(){
    const old=stateRef.current,next=freshGame(Math.max(resumeStage,completeStage(old.stage)),old.score,old.aircraft);
    next.hearts=old.hearts;next.weapon=Math.max(next.weapon,old.weapon);next.power=Math.max(next.power,old.power);next.fireSpeed=Math.max(next.fireSpeed,old.fireSpeed);
    const box=canvasRef.current?.getBoundingClientRect();
    if(box){next.player.x=box.width/2;next.player.y=playerBounds(box.width,box.height).bottom;}
    stateRef.current=next;announce(next);setPhase('playing');audioRef.current?.effects.setEngine(true);audioRef.current?.effects.resume();
  }
  const moveStart=direction=>event=>{if(phase!=='playing'||stateRef.current.hearts<=0||stateRef.current.bossDefeated)return;event.preventDefault();try{event.currentTarget.setPointerCapture(event.pointerId)}catch{}buttonPointers.current.set(event.pointerId,direction);controls.current[direction]=true;stateRef.current.player.targetX=null;stateRef.current.player.targetY=null;};
  const moveEnd=direction=>event=>{buttonPointers.current.delete(event.pointerId);if(![...buttonPointers.current.values()].includes(direction))controls.current[direction]=false;};
  const bossPercent=hud.boss?clamp(hud.boss.hp/hud.boss.max*100,0,100):100;
  const waveTime=`${Math.floor(hud.secondsLeft/60)}:${String(hud.secondsLeft%60).padStart(2,'0')}`;

  return <main className="clipi-sky-game" dir={isRTL()?'rtl':'ltr'} onContextMenu={event=>{if(!event.target.closest('input,textarea,[contenteditable=true]'))event.preventDefault()}}>
    <canvas ref={canvasRef} className="clipi-sky-canvas" aria-label={localizeRaw("ساحة لعبة حارس سماء كليبي")}/>
    <header className="clipi-sky-hud">
      <button className="clipi-sky-icon" type="button" onClick={togglePause} aria-label={localizeRaw("إيقاف مؤقت")} disabled={phase!=='playing'||hud.hearts<=0||stateRef.current.bossDefeated}>Ⅱ</button>
      <div className="clipi-sky-score"><span>{localizeRaw("المرحلة ")}{hud.stage}</span><strong>{hud.score.toLocaleString(interfaceLocale())}</strong><span>{localizeRaw("النقاط")}</span></div>
      <div className="clipi-sky-hearts" aria-label={localizeRaw('القلوب')+' '+hud.hearts}>{'♥'.repeat(hud.hearts)}<span>{'♡'.repeat(Math.max(0,3-hud.hearts))}</span></div>
      <button className="clipi-sky-icon" type="button" onClick={()=>setMuted(value=>!value)} aria-label={muted?localizeRaw('تشغيل الصوت'):localizeRaw('كتم الصوت')}>{muted?'◌':'♫'}</button>
      <button className="clipi-sky-exit" type="button" onClick={()=>{setPhase('paused');audioRef.current?.effects.setActive(false);void audioRef.current?.context.suspend().catch(()=>{});onExit()}}>{localizeRaw("خروج")}</button>
    </header>
    <div className="clipi-sky-stats">
      <span>{localizeRaw("موجة ")}<bdi>{hud.wave}/{waveCount}</bdi></span>
      {hud.secondsLeft>0||!hud.boss?<bdi aria-label={localizeRaw("الوقت المتبقي")}>{waveTime}</bdi>:<span>{localizeRaw("اهزم الزعيم")}</span>}
      <span>{localizeRaw("الإطلاق ")}<bdi>{hud.weapon}/4</bdi></span>
      {hud.combo>1&&<b><bdi>×{hud.combo}</bdi></b>}
    </div>
    {hud.boss&&<div className="clipi-sky-boss-health" aria-label={localizeRaw('صحة الزعيم')+' '+Math.ceil(hud.boss.hp)+' / '+hud.boss.max}>
      <span>{localizeRaw("زعيم المرحلة")} <bdi>{hud.boss.phase}/3</bdi> · <bdi>{Math.ceil(hud.boss.hp)}/{hud.boss.max}</bdi></span><div><i style={{width:`${bossPercent}%`}}/></div>
    </div>}
    <div className="clipi-sky-controls" aria-label={localizeRaw("أزرار الحركة")}>
      <div className="clipi-sky-pad">
        {[['up','أعلى','▲'],['left','التحرك يساراً','◀'],['right','التحرك يميناً','▶'],['down','أسفل','▼']].map(([direction,label,symbol])=><button key={direction} type="button" className={'clipi-sky-'+direction} aria-label={localizeRaw(label)} onPointerDown={moveStart(direction)} onPointerUp={moveEnd(direction)} onPointerCancel={moveEnd(direction)} onLostPointerCapture={moveEnd(direction)}>{symbol}</button>)}
      </div>
      <p dir={isRTL()?'rtl':'ltr'}>{localizeRaw("اسحب للتحرك · الإطلاق تلقائي")}<span>↔ ↕</span></p>
    </div>
    {phase==='playing'&&(hud.aids.magnet>0||hud.aids.slow>0)&&<aside className="clipi-sky-aids">
      {[['magnet','مغناطيس الإمدادات','∩'],['slow','حقل الإبطاء','◷']].map(([key,label,icon])=>hud.aids[key]>0&&<div key={key} className={'clipi-sky-aid '+key}>
        <span aria-hidden="true">{icon}</span><b>{localizeRaw(label)}</b><bdi>{Math.ceil(hud.aids[key])}″</bdi>
        <i style={{width:(hud.aids[key]/aidDurations[key]*100)+'%'}}/>
      </div>)}
    </aside>}
    {landscape&&<div className="clipi-sky-rotate">{localizeRaw("لأفضل تجربة، أدر الهاتف للوضع العمودي")}</div>}
    {phase!=='playing'&&<div className="clipi-sky-overlay">
      {phase==='hangar'&&<GuardianHangar hangar={hangar} onBack={()=>setPhase('menu')}/>}
      {phase==='menu'&&<section className="clipi-sky-dialog">
        <p className="clipi-sky-kicker">CLIPI ORIGINAL</p><h1>{localizeRaw("حارس سماء كليبي")}</h1>
        <p>{localizeRaw("واجه أسراب الطائرات ثم الزعيم الأخير في كل مرحلة.")}</p>
        <p>{interfaceLocale().startsWith("ar")?"تخسر قلباً عند الاصطدام أو تسلل عدد كبير من الأعداء. المراحل تستمر بعد كل زعيم.":"Collisions and missed squadrons cost hearts. Stages continue after each boss."}</p>
        <p>{localizeRaw("تجنب صخور الفضاء وراقب إنذار الزعيم قبل هجومه.")}</p>
        <div className="clipi-sky-aid-guide">
          <p><span className="magnet" aria-hidden="true">∩</span><b>{localizeRaw("مغناطيس الإمدادات")}</b><small>{localizeRaw("يجذب الإمدادات القريبة")}</small></p>
          <p><span className="slow" aria-hidden="true">◷</span><b>{localizeRaw("حقل الإبطاء")}</b><small>{localizeRaw("يبطئ الأعداء وطلقاتهم")}</small></p>
          <p><span className="pulse" aria-hidden="true">◎</span><b>{localizeRaw("نبضة الحماية")}</b><small>{localizeRaw("تمحو المقذوفات القريبة")}</small></p>
        </div>
        <p className="clipi-sky-best">{localizeRaw("أفضل نتيجة محلية: ")}{best.toLocaleString(interfaceLocale())}</p>
        <button type="button" className="clipi-sky-primary" disabled={!progressReady} onClick={start}>{localizeRaw(progressReady?(resumeStage>1?"استئناف اللعب":"ابدأ المغامرة"):"جارٍ تحميل اللعبة…")}{progressReady&&resumeStage>1&&<> · <bdi>{localizeRaw("المرحلة ")}{resumeStage}</bdi></>}</button>
        <button type="button" className="clipi-sky-secondary" onClick={()=>setPhase('hangar')}>{localizeRaw("حظيرة الطائرات")} · {localizeRaw(guardianAircraftById(hangar.selected).label)}</button>
        <button type="button" className="clipi-sky-secondary" onClick={onExit}>{localizeRaw("العودة إلى قسم الألعاب")}</button>
      </section>}
      {phase==='paused'&&<section className="clipi-sky-dialog">
        <p className="clipi-sky-kicker">{localizeRaw("استراحة قصيرة")}</p><h1>{localizeRaw("اللعبة متوقفة")}</h1>
        <button type="button" className="clipi-sky-primary" onClick={togglePause}>{localizeRaw("استئناف اللعب")}</button>
        <button type="button" className="clipi-sky-secondary" onClick={onExit}>{localizeRaw("الخروج إلى قسم الألعاب")}</button>
      </section>}
      {phase==='stage-clear'&&<section className="clipi-sky-dialog">
        <p className="clipi-sky-kicker">✨ ✦ ✨</p><h1>{localizeRaw("أحسنت!")}</h1>
        <p>{localizeRaw("أكملت المرحلة ")}{hud.stage}{localizeRaw(" بنجاح.")}</p><p className="clipi-sky-best">{localizeRaw("مجموع النقاط: ")}{hud.score.toLocaleString(interfaceLocale())}</p>
        <button type="button" className="clipi-sky-primary" onClick={continueStage}>{localizeRaw("المرحلة التالية")}</button>
      </section>}
      {phase==='gameover'&&<section className="clipi-sky-dialog">
        <p className="clipi-sky-kicker">{localizeRaw("ستبقى الحكاية")}</p><h1>{localizeRaw("انتهت اللعبة")}</h1>
        <p>{localizeRaw("وصلت إلى المرحلة ")}{hud.stage}.</p><p className="clipi-sky-best">{localizeRaw("مجموع النقاط: ")}{hud.score.toLocaleString(interfaceLocale())}</p>
        <p className="clipi-sky-best">{localizeRaw("أفضل نتيجة محلية: ")}{best.toLocaleString(interfaceLocale())}</p>
        <button type="button" className="clipi-sky-primary" disabled={!progressReady} onClick={start}>{localizeRaw("العب مرة أخرى")} · <bdi>{localizeRaw("المرحلة ")}{resumeStage}</bdi></button>
        <button type="button" className="clipi-sky-secondary" onClick={onExit}>{localizeRaw("العودة إلى قسم الألعاب")}</button>
      </section>}
    </div>}
  </main>;
}
