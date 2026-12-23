import {ui as localizeRaw,isRTL,interfaceLocale} from './interface-language.mjs';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import './clipi-sky-guardian.css';
import {canClearStage,castleMissLimit,nextCombo,shotPattern,stageProgress,stageRules,upgradeLevel,waveCount} from './sky-guardian-rules.mjs';

const BEST_KEY='clipi.skyGuardian.best.v1';
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const random=(min,max)=>min+Math.random()*(max-min);

function readBest(){
  try{return Math.max(0,Number(localStorage.getItem(BEST_KEY))||0)}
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

function freshGame(stage=1,score=0){
  return {stage,score,rules:stageRules(stage),hearts:3,weapon:1,power:1,fireSpeed:1,combo:0,comboAge:9,
    player:{x:0,targetX:null,y:0},invulnerable:0,shield:0,fireTimer:0,spawnTimer:.3,
    wave:0,formation:0,misses:0,enemies:[],shots:[],hostile:[],drops:[],particles:[],
    boss:null,bossDefeated:false,bossShot:1.2,elapsed:0};
}

function makeEnemy(rules,width,lane,type){
  const x=clamp(width*lane,26,width-26);
  const motion={
    bat:{sway:32,speed:1},
    fuzz:{sway:9,speed:.86},
    glitch:{sway:47,speed:1.17},
  }[type];
  return {type,x,originX:x,y:-35,sway:motion.sway,phase:random(0,Math.PI*2),
    speed:rules.enemySpeed*motion.speed,hp:rules.enemyHealth,radius:random(13,20)};
}

function spawnFormation(state,width,wave){
  const pattern=state.formation++;
  const lane=[.5,.26,.74,.38,.62][pattern%5];
  const type=wave===1?'bat':pattern%2===0?'fuzz':'glitch';
  state.enemies.push(makeEnemy(state.rules,width,lane,type));
  if(!state.boss&&wave>1&&pattern%3===2){
    state.enemies.push(makeEnemy(state.rules,width,lane<.5?.75:.25,'bat'));
  }
}

function addBurst(state,x,y,color,count=12){
  for(let i=0;i<count;i++){
    const angle=Math.random()*Math.PI*2,speed=random(35,180);
    state.particles.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:random(.28,.8),max:.8,color,size:random(2,5)});
  }
}

function drawCastle(ctx,w,h,time){
  const sky=ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#17142f');sky.addColorStop(.52,'#39264e');sky.addColorStop(1,'#774266');
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  const moonX=w*.79,moonY=h*.14;
  const halo=ctx.createRadialGradient(moonX,moonY,4,moonX,moonY,h*.28);
  halo.addColorStop(0,'#f6d89336');halo.addColorStop(1,'#f6d89300');ctx.fillStyle=halo;ctx.fillRect(0,0,w,h*.48);
  ctx.fillStyle='#ffedbd';ctx.beginPath();ctx.arc(moonX,moonY,Math.min(23,w*.065),0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#27203e';ctx.beginPath();ctx.arc(moonX+10,moonY-7,Math.min(21,w*.061),0,Math.PI*2);ctx.fill();
  for(let i=0;i<42;i++){
    const x=(i*83+11)%Math.max(w,1),y=(i*53+29)%(h*.55);
    ctx.globalAlpha=.35+.55*(.5+.5*Math.sin(time*1.7+i*2));ctx.fillStyle=i%6===0?'#ffe49a':'#fff5dc';
    ctx.beginPath();ctx.arc(x,y,i%6===0?1.6:1,0,Math.PI*2);ctx.fill();
  }
  ctx.globalAlpha=1;
  for(let i=0;i<3;i++){
    const x=((time*(8+i*4)+i*w*.42)%(w+180))-90,y=h*(.22+i*.095)+Math.sin(time*.25+i)*7;
    ctx.fillStyle=`rgba(202,177,226,${.045+i*.012})`;
    ctx.beginPath();ctx.ellipse(x,y,74+i*12,12+i*2,0,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.ellipse(x+25,y-7,39,14,0,0,Math.PI*2);ctx.fill();
  }
  const base=h*.66,unit=Math.max(1,w/390);
  ctx.fillStyle='#281e3d';ctx.fillRect(0,base,w,h-base);ctx.fillStyle='#4b3357';
  [.05,.17,.28,.7,.82,.94].forEach((p,i)=>{
    const x=w*p,tw=24*unit,th=(i%2?70:96)*unit;
    ctx.fillRect(x-tw/2,base-th,tw,th);ctx.beginPath();
    ctx.moveTo(x-tw*.75,base-th);ctx.lineTo(x,base-th-25*unit);ctx.lineTo(x+tw*.75,base-th);ctx.fill();
  });
  const centerX=w/2,castleW=Math.min(w*.62,290);
  ctx.fillStyle='#654564';ctx.fillRect(centerX-castleW/2,base-79*unit,castleW,90*unit);
  for(let i=0;i<7;i++){
    const wx=centerX-castleW*.42+i*castleW*.14;
    ctx.fillStyle='#ffdda05c';ctx.beginPath();ctx.roundRect(wx,base-52*unit,7*unit,15*unit,5*unit);ctx.fill();
  }
  ctx.fillStyle='#d3a953';ctx.fillRect(centerX-castleW/2,base-4*unit,castleW,5*unit);
  const door=ctx.createRadialGradient(centerX,base-5,1,centerX,base-5,castleW*.42);
  door.addColorStop(0,'#f3c76e68');door.addColorStop(1,'#f3c76e00');
  ctx.fillStyle=door;ctx.fillRect(centerX-castleW*.45,base-castleW*.34,castleW*.9,castleW*.34);
  ctx.fillStyle='#3c2b50';ctx.beginPath();ctx.roundRect(centerX-18*unit,base-44*unit,36*unit,46*unit,[18*unit,18*unit,0,0]);ctx.fill();
  ctx.strokeStyle='#eac66b';ctx.lineWidth=2;ctx.strokeRect(centerX-castleW/2,base-79*unit,castleW,90*unit);
  const ground=ctx.createLinearGradient(0,base,0,h);ground.addColorStop(0,'#6a465c');ground.addColorStop(1,'#211b32');
  ctx.fillStyle=ground;ctx.fillRect(0,base,w,h-base);
  const glow=ctx.createRadialGradient(centerX,h*.83,2,centerX,h*.83,w*.42);
  glow.addColorStop(0,'#f1bd5950');glow.addColorStop(1,'#f1bd5900');ctx.fillStyle=glow;ctx.fillRect(0,base,w,h-base);
}

function drawPlayer(ctx,state,name,time){
  const {x,y}=state.player,blink=state.invulnerable>0&&Math.floor(time*13)%2===0;
  if(blink)return;
  ctx.save();ctx.translate(x,y);
  if(state.invulnerable>0||state.shield>0){
    ctx.strokeStyle=state.shield>0?'#8fdbffbb':'#f3d37a99';ctx.lineWidth=3;
    ctx.beginPath();ctx.ellipse(0,5,30,43,0,0,Math.PI*2);ctx.stroke();
  }
  ctx.translate(0,Math.sin(time*8)*2);
  ctx.fillStyle='#241a30aa';ctx.beginPath();ctx.ellipse(0,29,25,6,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#533975';ctx.strokeStyle='#ebcc78';ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect(-18,1,36,29,10);ctx.fill();ctx.stroke();
  ctx.fillStyle='#f0cca5';ctx.beginPath();ctx.ellipse(0,-13,15,18,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#392949';ctx.beginPath();ctx.arc(0,-18,16,Math.PI,Math.PI*2);
  ctx.lineTo(17,-9);ctx.quadraticCurveTo(8,-20,-14,-13);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#e8cc7c';ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,-13,20,Math.PI*1.08,Math.PI*1.92);ctx.stroke();
  ctx.fillStyle='#765598';ctx.beginPath();ctx.arc(-17,-12,5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(17,-12,5,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#39284a';ctx.beginPath();ctx.arc(-5,-12,1.4,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(5,-12,1.4,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#b35e69';ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(0,-5,4,.2,Math.PI-.2);ctx.stroke();
  const wave=.5+.5*Math.sin(time*18);ctx.strokeStyle=`rgba(255,222,128,${.45+wave*.4})`;ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(20,1);ctx.quadraticCurveTo(27,-4,25,-9);ctx.stroke();
  ctx.fillStyle='#ffe397';ctx.beginPath();ctx.arc(26,-9,3,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fff0bb';ctx.font='11px system-ui';ctx.textAlign='center';ctx.textBaseline='top';
  ctx.fillText((name||localizeRaw('ضيف')).slice(0,20),0,35);ctx.restore();
}

function drawEnemy(ctx,enemy,time){
  const wobble=Math.sin(time*5+enemy.phase)*3;
  ctx.save();ctx.translate(enemy.x,enemy.y+wobble);
  const glow=ctx.createRadialGradient(0,0,2,0,0,enemy.radius*2.2);
  glow.addColorStop(0,enemy.type==='bat'?'#ad62d478':'#b16bea68');glow.addColorStop(1,'#9b60d000');
  ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,0,enemy.radius*2.2,0,Math.PI*2);ctx.fill();
  if(enemy.type==='bat'){
    ctx.fillStyle='#332346';ctx.strokeStyle='#bd91dc';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(-5,2);ctx.quadraticCurveTo(-enemy.radius,-enemy.radius*1.5,-enemy.radius*1.6,-enemy.radius*.6);
    ctx.quadraticCurveTo(-enemy.radius*1.6,enemy.radius*.6,-4,8);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(5,2);ctx.quadraticCurveTo(enemy.radius,-enemy.radius*1.5,enemy.radius*1.6,-enemy.radius*.6);
    ctx.quadraticCurveTo(enemy.radius*1.6,enemy.radius*.6,4,8);ctx.fill();ctx.stroke();
  }
  ctx.fillStyle=enemy.type==='glitch'?'#633c7e':enemy.type==='fuzz'?'#805299':'#49305f';
  ctx.strokeStyle=enemy.type==='glitch'?'#edb8ff':'#caa4e2';ctx.lineWidth=2;ctx.beginPath();
  if(enemy.type==='glitch'){
    ctx.moveTo(-enemy.radius,-2);ctx.lineTo(-enemy.radius*.65,-enemy.radius);ctx.lineTo(-2,-enemy.radius*.68);
    ctx.lineTo(enemy.radius*.35,-enemy.radius*1.05);ctx.lineTo(enemy.radius,-enemy.radius*.35);
    ctx.lineTo(enemy.radius*.8,enemy.radius*.75);ctx.lineTo(0,enemy.radius);ctx.lineTo(-enemy.radius*.8,enemy.radius*.55);ctx.closePath();
  }else ctx.ellipse(0,0,enemy.radius*.82,enemy.radius,0,0,Math.PI*2);
  ctx.fill();ctx.stroke();ctx.fillStyle='#fff1bd';ctx.beginPath();ctx.arc(-5,-2,2.4,0,Math.PI*2);ctx.arc(5,-2,2.4,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#37203f';ctx.beginPath();ctx.arc(-5,-2,1,0,Math.PI*2);ctx.arc(5,-2,1,0,Math.PI*2);ctx.fill();ctx.restore();
}

function drawBoss(ctx,boss,time){
  if(!boss)return;
  ctx.save();ctx.translate(boss.x,boss.y+Math.sin(time*2.4)*7);
  const scale=clamp(ctx.canvas.clientWidth/390,.78,1.2);ctx.scale(scale,scale);
  const glow=ctx.createRadialGradient(0,0,10,0,0,115);
  glow.addColorStop(0,'#9f3f6b90');glow.addColorStop(1,'#a3446800');
  ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,0,115,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#412248';ctx.strokeStyle='#de8aa5';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(-26,-13);ctx.quadraticCurveTo(-85,-85,-103,-31);ctx.quadraticCurveTo(-69,-31,-54,16);ctx.lineTo(-28,17);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(26,-13);ctx.quadraticCurveTo(85,-85,103,-31);ctx.quadraticCurveTo(69,-31,54,16);ctx.lineTo(28,17);ctx.fill();ctx.stroke();
  ctx.fillStyle='#64304f';ctx.beginPath();ctx.ellipse(0,7,48,37,0,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle='#83405a';ctx.beginPath();ctx.ellipse(0,-24,42,37,0,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle='#4c2b50';ctx.beginPath();ctx.moveTo(-25,-47);ctx.lineTo(-36,-76);ctx.lineTo(-7,-54);ctx.fill();
  ctx.beginPath();ctx.moveTo(25,-47);ctx.lineTo(36,-76);ctx.lineTo(7,-54);ctx.fill();
  ctx.fillStyle='#ffd985';ctx.beginPath();ctx.ellipse(-15,-27,6,8,0,0,Math.PI*2);ctx.ellipse(15,-27,6,8,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#62233e';ctx.beginPath();ctx.arc(-15,-27,2,0,Math.PI*2);ctx.arc(15,-27,2,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#e6a184';ctx.beginPath();ctx.ellipse(0,-3,25,13,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#40223e';ctx.beginPath();ctx.arc(-9,-5,2,0,Math.PI*2);ctx.arc(9,-5,2,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#f1c26a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-17,5);ctx.lineTo(-11,11);ctx.lineTo(-5,5);
  ctx.lineTo(1,11);ctx.lineTo(7,5);ctx.lineTo(13,11);ctx.lineTo(19,5);ctx.stroke();ctx.restore();
}

function drawScene(ctx,state,width,height,name,time){
  ctx.clearRect(0,0,width,height);drawCastle(ctx,width,height,time);
  state.drops.forEach(drop=>{
    ctx.save();ctx.translate(drop.x,drop.y);ctx.rotate(time*2);
    ctx.fillStyle=drop.kind==='heart'?'#ff8b9b':drop.kind==='shield'?'#91dcff':'#ffe18a';
    ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=15;ctx.beginPath();ctx.roundRect(-9,-9,18,18,6);ctx.fill();
    ctx.shadowBlur=0;ctx.fillStyle='#34233e';ctx.font='12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(({heart:'+',shield:'◇',power:'✦',speed:'»',spread:'✣'})[drop.kind],0,1);ctx.restore();
  });
  state.shots.forEach(shot=>{
    const gradient=ctx.createLinearGradient(shot.x,shot.y+15,shot.x,shot.y-9);
    gradient.addColorStop(0,'#b18af0');gradient.addColorStop(1,'#fff0a0');
    ctx.strokeStyle=gradient;ctx.lineWidth=4;ctx.lineCap='round';ctx.shadowColor='#f9d874';ctx.shadowBlur=13;
    ctx.beginPath();ctx.moveTo(shot.x,shot.y+10);ctx.lineTo(shot.x,shot.y-8);ctx.stroke();ctx.shadowBlur=0;
  });
  state.hostile.forEach(shot=>{
    ctx.fillStyle='#b57bea';ctx.shadowColor='#d187ff';ctx.shadowBlur=13;
    ctx.beginPath();ctx.arc(shot.x,shot.y,6,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  });
  state.enemies.forEach(enemy=>drawEnemy(ctx,enemy,time));drawBoss(ctx,state.boss,time);
  state.particles.forEach(p=>{
    ctx.globalAlpha=clamp(p.life/p.max,0,1);ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=8;
    ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();
  });
  ctx.globalAlpha=1;ctx.shadowBlur=0;drawPlayer(ctx,state,name,time);
}

export default function ClipiSkyGuardian({userName,onExit}){
  const canvasRef=useRef(null),stateRef=useRef(freshGame()),audioRef=useRef(null),controls=useRef({left:false,right:false});
  const [phase,setPhase]=useState('menu'),[muted,setMuted]=useState(false);
  const [hud,setHud]=useState({stage:1,score:0,hearts:3,weapon:1,combo:0,boss:null,
    wave:1,secondsLeft:stageRules(1).waveDuration*waveCount});
  const [best,setBest]=useState(readBest),[landscape,setLandscape]=useState(false);
  const announce=useCallback(s=>setHud({stage:s.stage,score:s.score,hearts:s.hearts,weapon:s.weapon,
    ...stageProgress(s.rules,s.elapsed),combo:s.combo,boss:s.boss?{hp:s.boss.hp,max:s.boss.max}:null}),[]);

  const start=useCallback(()=>{
    const s=freshGame(),canvas=canvasRef.current,box=canvas?.getBoundingClientRect();
    if(box){s.player.x=box.width/2;s.player.y=box.height-70;}
    stateRef.current=s;announce(s);setPhase('playing');
    const AudioContextClass=window.AudioContext||window.webkitAudioContext;
    if(AudioContextClass){
      try{
        if(!audioRef.current)audioRef.current={context:new AudioContextClass(),muted};
        audioRef.current.muted=muted;void audioRef.current.context.resume();
      }catch(error){console.warn('Sky Guardian sound is unavailable:',error.message);}
    }
    tone(audioRef.current,'pickup');
  },[announce,muted]);

  const togglePause=useCallback(()=>{
    if(phase==='playing'){
      controls.current={left:false,right:false};setPhase('paused');void audioRef.current?.context.suspend();
    }else if(phase==='paused'){setPhase('playing');void audioRef.current?.context.resume();}
  },[phase]);

  useEffect(()=>{const audio=audioRef.current;if(audio)audio.muted=muted},[muted]);

  useEffect(()=>{
    const node=canvasRef.current;if(!node)return;
    const ctx=node.getContext('2d',{alpha:false});if(!ctx)return;
    let frame=0,last=0,hudAt=0,live=true,dpr=1,width=0,height=0,shotSoundAt=0;
    const resize=()=>{
      const rect=node.getBoundingClientRect();width=Math.max(1,rect.width);height=Math.max(1,rect.height);
      dpr=Math.min(window.devicePixelRatio||1,2);node.width=Math.round(width*dpr);node.height=Math.round(height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);const s=stateRef.current;
      s.player.x=clamp(s.player.x||width/2,24,width-24);s.player.y=height-72;
    };
    const size=new ResizeObserver(resize);size.observe(node);resize();
    const setTarget=event=>{
      if(event.target!==node||phase!=='playing'||event.type==='pointermove'&&event.buttons===0)return;
      const rect=node.getBoundingClientRect();stateRef.current.player.targetX=clamp(event.clientX-rect.left,24,width-24);
    };
    const onVisibility=()=>{
      if(document.hidden&&phase==='playing'){
        controls.current={left:false,right:false};setPhase('paused');void audioRef.current?.context.suspend();
      }
    };
    const release=()=>{controls.current={left:false,right:false}};
    node.addEventListener('pointerdown',setTarget);node.addEventListener('pointermove',setTarget);
    document.addEventListener('visibilitychange',onVisibility);window.addEventListener('pointerup',release);
    window.addEventListener('pointercancel',release);
    function award(state,enemy){
      state.combo=nextCombo(state.combo,state.comboAge);state.comboAge=0;
      state.score+=10+Math.min(state.combo,20)*2+state.stage;
      addBurst(state,enemy.x,enemy.y,enemy.type==='bat'?'#dca8ff':'#ffe28a',14);tone(audioRef.current,'burst');
      if(Math.random()<.14){
        const kinds=['heart','shield','power','speed','spread'];
        state.drops.push({x:enemy.x,y:enemy.y,kind:kinds[Math.floor(Math.random()*kinds.length)],vy:55});
      }
    }
    function damagePlayer(state){
      if(state.invulnerable>0||state.shield>0)return;
      state.hearts--;state.invulnerable=2;addBurst(state,state.player.x,state.player.y,'#ff9da7',18);tone(audioRef.current,'hurt');
      if(state.hearts<=0){
        state.hearts=0;const top=Math.max(best,state.score);setBest(top);
        try{localStorage.setItem(BEST_KEY,String(top))}
        catch(error){console.warn('Sky Guardian could not save its local best score:',error.message)}
        tone(audioRef.current,'defeat');setPhase('gameover');
      }
    }
    function nextStage(state){tone(audioRef.current,'victory');announce(state);setPhase('stage-clear')}
    function tick(now){
      if(!live||phase!=='playing')return;
      const dt=last?Math.min(.04,(now-last)/1000):0;last=now;
      const s=stateRef.current,{player,rules}=s;
      s.elapsed+=dt;s.comboAge+=dt;if(s.comboAge>2.8)s.combo=0;
      const {wave,secondsLeft}=stageProgress(rules,s.elapsed);
      if(wave!==s.wave){
        s.wave=wave;s.formation=0;s.spawnTimer=.3;
        const kind=['spread','heart','shield'][wave-1];
        s.drops.push({x:width/2,y:Math.max(0,player.y-height*.32),kind,vy:65});
        if(rules.boss&&wave===waveCount){
          s.boss={x:width/2,y:height*.24,hp:rules.bossHealth,max:rules.bossHealth,speed:rules.bossSpeed,direction:1};
          s.bossShot=1;tone(audioRef.current,'boss');
        }
      }
      if(s.invulnerable>0)s.invulnerable=Math.max(0,s.invulnerable-dt);
      if(s.shield>0)s.shield=Math.max(0,s.shield-dt);
      if(player.targetX!=null)player.x+=(player.targetX-player.x)*Math.min(1,dt*13);
      else if(controls.current.left!==controls.current.right)player.x+=(controls.current.right?1:-1)*260*dt;
      player.x=clamp(player.x,24,width-24);player.y=height-72;s.fireTimer-=dt;
      if(s.fireTimer<=0){
        const count=shotPattern(s.weapon),spread=count.length===1?0:Math.min(30,8+count.length*3);
        count.forEach(offset=>s.shots.push({x:player.x+offset*spread/30,y:player.y-18,vx:offset*1.1,vy:-520,damage:s.power}));
        s.fireTimer=Math.max(.16,.44-(s.fireSpeed-1)*.07);
        if(now-shotSoundAt>150){tone(audioRef.current,'fire');shotSoundAt=now;}
      }
      if(secondsLeft>0){
        s.spawnTimer-=dt;
        if(s.spawnTimer<=0){
          spawnFormation(s,width,wave);
          s.spawnTimer=(rules.spawnInterval-(wave-1)*.45)*(s.boss?1.65:1);
        }
      }
      for(let i=s.shots.length-1;i>=0;i--){
        const shot=s.shots[i];shot.x+=shot.vx*dt;shot.y+=shot.vy*dt;
        if(shot.y<-20){s.shots.splice(i,1);continue;}
        let hit=false;
        if(s.boss&&Math.hypot(s.boss.x-shot.x,s.boss.y-shot.y)<57){
          s.boss.hp-=shot.damage;addBurst(s,shot.x,shot.y,'#ffe68f',4);hit=true;
          if(s.boss.hp<=0){
            addBurst(s,s.boss.x,s.boss.y,'#ffd56d',70);s.score+=100+s.stage*20;
            s.boss=null;s.bossDefeated=true;tone(audioRef.current,'burst');
          }else tone(audioRef.current,'hit');
        }else for(let j=s.enemies.length-1;j>=0;j--){
          const enemy=s.enemies[j];
          if(Math.hypot(enemy.x-shot.x,enemy.y-shot.y)<enemy.radius+6){
            enemy.hp-=shot.damage;hit=true;addBurst(s,shot.x,shot.y,'#f9d579',5);
            if(enemy.hp<=0){s.enemies.splice(j,1);award(s,enemy)}else tone(audioRef.current,'hit');
            break;
          }
        }
        if(hit)s.shots.splice(i,1);
      }
      for(let i=s.enemies.length-1;i>=0;i--){
        const enemy=s.enemies[i];enemy.y+=enemy.speed*dt;
        enemy.x=clamp(enemy.originX+Math.sin(s.elapsed*2+enemy.phase)*enemy.sway,26,width-26);
        if(enemy.y>player.y-16&&Math.abs(enemy.x-player.x)<28){
          s.enemies.splice(i,1);addBurst(s,enemy.x,enemy.y,'#ff9da7',10);damagePlayer(s);
        }else if(enemy.y>height-42){
          s.enemies.splice(i,1);addBurst(s,enemy.x,enemy.y,'#e28db6',8);
          s.misses++;
          if(s.misses===castleMissLimit){s.misses=0;damagePlayer(s);}
        }
      }
      if(s.boss){
        s.boss.x+=s.boss.speed*s.boss.direction*dt;
        if(s.boss.x<65||s.boss.x>width-65)s.boss.direction*=-1;
        s.bossShot-=dt;
        if(s.bossShot<=0){
          const aim=Math.atan2(player.x-s.boss.x,player.y-(s.boss.y+28));
          const offsets=s.boss.hp>s.boss.max/2?[0]:[-.24,0,.24];
          for(const offset of offsets){
            const angle=aim+offset;
            s.hostile.push({x:s.boss.x,y:s.boss.y+28,vx:Math.sin(angle)*170,vy:Math.cos(angle)*170});
          }
          s.bossShot=Math.max(.48,1.08-s.stage*.035);
        }
      }
      for(let i=s.hostile.length-1;i>=0;i--){
        const shot=s.hostile[i];shot.x+=shot.vx*dt;shot.y+=shot.vy*dt;
        if(Math.hypot(shot.x-player.x,shot.y-player.y)<24){s.hostile.splice(i,1);damagePlayer(s)}
        else if(shot.y>height+20||shot.x<-20||shot.x>width+20)s.hostile.splice(i,1);
      }
      for(let i=s.drops.length-1;i>=0;i--){
        const drop=s.drops[i];drop.y+=drop.vy*dt;
        if(Math.hypot(drop.x-player.x,drop.y-player.y)<28){
          if(drop.kind==='heart'&&s.hearts>0)s.hearts=Math.min(5,s.hearts+1);
          if(drop.kind==='shield')s.shield=5;
          if(drop.kind==='power')s.power=Math.min(3,s.power+1);
          if(drop.kind==='speed')s.fireSpeed=Math.min(4,s.fireSpeed+1);
          if(drop.kind==='spread')s.weapon=upgradeLevel(s.weapon);
          s.drops.splice(i,1);tone(audioRef.current,'pickup');
        }else if(drop.y>height+15)s.drops.splice(i,1);
      }
      for(let i=s.particles.length-1;i>=0;i--){
        const p=s.particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.97;p.vy*=.97;p.life-=dt;
        if(p.life<=0)s.particles.splice(i,1);
      }
      if(canClearStage(rules,s)){nextStage(s);return;}
      if(now-hudAt>120){announce(s);hudAt=now;}
      drawScene(ctx,s,width,height,userName,s.elapsed);
      if(s.hearts>0)frame=requestAnimationFrame(tick);
    }
    drawScene(ctx,stateRef.current,width,height,userName,stateRef.current.elapsed);
    frame=requestAnimationFrame(tick);
    return ()=>{
      live=false;cancelAnimationFrame(frame);size.disconnect();node.removeEventListener('pointerdown',setTarget);
      node.removeEventListener('pointermove',setTarget);document.removeEventListener('visibilitychange',onVisibility);
      window.removeEventListener('pointerup',release);window.removeEventListener('pointercancel',release);
    };
  },[phase,best,userName,announce]);

  useEffect(()=>()=>{const audio=audioRef.current;if(audio){void audio.context.close();audioRef.current=null}},[]);
  useEffect(()=>{
    const update=()=>setLandscape(window.innerWidth>window.innerHeight);
    update();window.addEventListener('resize',update);return ()=>window.removeEventListener('resize',update);
  },[]);

  function continueStage(){
    const old=stateRef.current,next=freshGame(old.stage+1,old.score);
    next.hearts=old.hearts;next.weapon=old.weapon;next.power=old.power;next.fireSpeed=old.fireSpeed;
    const box=canvasRef.current?.getBoundingClientRect();
    if(box){next.player.x=box.width/2;next.player.y=box.height-72;}
    stateRef.current=next;announce(next);setPhase('playing');void audioRef.current?.context.resume();
  }
  const moveStart=direction=>event=>{event.preventDefault();controls.current[direction]=true;stateRef.current.player.targetX=null};
  const moveEnd=direction=>()=>{controls.current[direction]=false};
  const bossPercent=hud.boss?clamp(hud.boss.hp/hud.boss.max*100,0,100):100;
  const waveTime=`${Math.floor(hud.secondsLeft/60)}:${String(hud.secondsLeft%60).padStart(2,'0')}`;

  return <main className="clipi-sky-game" dir={isRTL()?'rtl':'ltr'}>
    <canvas ref={canvasRef} className="clipi-sky-canvas" aria-label={localizeRaw("ساحة لعبة حارس سماء كليبي")}
      onPointerMove={event=>{
        if(phase!=='playing'||event.buttons===0)return;
        const box=event.currentTarget.getBoundingClientRect();
        stateRef.current.player.targetX=clamp(event.clientX-box.left,24,box.width-24);
      }}/>
    <header className="clipi-sky-hud">
      <button className="clipi-sky-icon" type="button" onClick={()=>{controls.current={left:false,right:false};setPhase('paused');void audioRef.current?.context.suspend()}} aria-label={localizeRaw("إيقاف مؤقت")} disabled={phase!=='playing'}>Ⅱ</button>
      <div className="clipi-sky-score"><span>{localizeRaw("المرحلة ")}{hud.stage}</span><strong>{hud.score.toLocaleString(interfaceLocale())}</strong><span>{localizeRaw("النقاط")}</span></div>
      <div className="clipi-sky-hearts" aria-label={localizeRaw('القلوب')+' '+hud.hearts}>{'♥'.repeat(hud.hearts)}<span>{'♡'.repeat(Math.max(0,3-hud.hearts))}</span></div>
      <button className="clipi-sky-icon" type="button" onClick={()=>setMuted(value=>!value)} aria-label={muted?localizeRaw('تشغيل الصوت'):localizeRaw('كتم الصوت')}>{muted?'◌':'♫'}</button>
      <button className="clipi-sky-exit" type="button" onClick={()=>{setPhase('paused');void audioRef.current?.context.suspend();onExit()}}>{localizeRaw("خروج")}</button>
    </header>
    <div className="clipi-sky-stats">
      <span>{localizeRaw("موجة ")}<bdi>{hud.wave}/{waveCount}</bdi></span>
      {hud.secondsLeft>0||!hud.boss?<bdi aria-label={localizeRaw("الوقت المتبقي")}>{waveTime}</bdi>:<span>{localizeRaw("اهزم التنين")}</span>}
      <span>{localizeRaw("الإطلاق ")}<bdi>{hud.weapon}/4</bdi></span>
      {hud.combo>1&&<b><bdi>×{hud.combo}</bdi></b>}
    </div>
    {hud.boss&&<div className="clipi-sky-boss-health" aria-label={localizeRaw('صحة الزعيم')+' '+Math.ceil(hud.boss.hp)+' / '+hud.boss.max}>
      <span>{localizeRaw("تنين التشويش")}</span><div><i style={{width:`${bossPercent}%`}}/></div>
    </div>}
    <div className="clipi-sky-controls" aria-label={localizeRaw("أزرار الحركة")}>
      <button type="button" aria-label={localizeRaw("التحرك يساراً")} onPointerDown={moveStart('left')} onPointerUp={moveEnd('left')} onPointerLeave={moveEnd('left')} onPointerCancel={moveEnd('left')}>‹</button>
      <p>{localizeRaw("اسحب للتحرك · الإطلاق تلقائي")}</p>
      <button type="button" aria-label={localizeRaw("التحرك يميناً")} onPointerDown={moveStart('right')} onPointerUp={moveEnd('right')} onPointerLeave={moveEnd('right')} onPointerCancel={moveEnd('right')}>›</button>
    </div>
    {landscape&&<div className="clipi-sky-rotate">{localizeRaw("لأفضل تجربة، أدر الهاتف للوضع العمودي")}</div>}
    {phase!=='playing'&&<div className="clipi-sky-overlay">
      {phase==='menu'&&<section className="clipi-sky-dialog">
        <p className="clipi-sky-kicker">CLIPI ORIGINAL</p><h1>{localizeRaw("حارس سماء كليبي")}</h1>
        <p>{localizeRaw("دافع عن قصر كليبي خلال ثلاث موجات في كل مرحلة. التقط الإمدادات، وواجه التنين في كل مرحلة ثالثة.")}</p>
        <p>{localizeRaw("تخسر قلباً عند الاصطدام أو إذا عبر ثلاثة أعداء دفاعات القصر.")}</p>
        <p className="clipi-sky-best">{localizeRaw("أفضل نتيجة محلية: ")}{best.toLocaleString(interfaceLocale())}</p>
        <button type="button" className="clipi-sky-primary" onClick={start}>{localizeRaw("ابدأ المغامرة")}</button>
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
        <button type="button" className="clipi-sky-primary" onClick={start}>{localizeRaw("العب مرة أخرى")}</button>
        <button type="button" className="clipi-sky-secondary" onClick={onExit}>{localizeRaw("العودة إلى قسم الألعاب")}</button>
      </section>}
    </div>}
  </main>;
}
