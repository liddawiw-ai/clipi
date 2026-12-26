// Original, synthetic, game-only sound effects. No samples, music or network I/O.
// These are abstract game timbres, not recordings or models of actual weapons.
import {meters} from './arena-world.mjs';
export const ARENA_SOUND_KINDS=Object.freeze(['pistol','auto','shotgun','scout','blast','out','win','impact','equip','empty','step','run','jump','land','ambient']);
const soundKinds=new Set(ARENA_SOUND_KINDS);
const profiles=Object.freeze({
  pistol:{duration:.28,decay:19,brightness:.62,body:168,fall:85,weight:.42},
  auto:{duration:.21,decay:26,brightness:.85,body:224,fall:125,weight:.24},
  shotgun:{duration:.46,decay:11,brightness:.43,body:104,fall:46,weight:.60},
  scout:{duration:.56,decay:9,brightness:.74,body:132,fall:62,weight:.47},
  blast:{duration:.62,decay:7,brightness:.21,body:73,fall:31,weight:.81},
  out:{duration:.25,decay:13,brightness:.1,body:198,fall:92,weight:.85},
  win:{duration:.35,decay:8,brightness:.04,body:640,fall:420,weight:.96},
  impact:{duration:.12,decay:40,brightness:.35,body:96,fall:50,weight:.44},
  equip:{duration:.20,decay:24,brightness:.82,body:800,fall:210,weight:.30},
  empty:{duration:.085,decay:58,brightness:.90,body:420,fall:180,weight:.12},
  step:{duration:.12,decay:26,brightness:.17,body:92,fall:48,weight:.29},
  run:{duration:.15,decay:23,brightness:.24,body:110,fall:52,weight:.35},
  jump:{duration:.13,decay:27,brightness:.28,body:140,fall:90,weight:.27},
  land:{duration:.21,decay:19,brightness:.22,body:84,fall:36,weight:.48},
  ambient:{duration:2,decay:0,brightness:.07,body:26,fall:26,weight:0}
});
const finite=Number.isFinite,limit=(n,a,b)=>Math.min(b,Math.max(a,n));
const buffers=new WeakMap();
function rng(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed/4294967296)*2-1;};}

/** Create a short mono PCM cue. Deterministic, bounded and allocation-safe. */
export function synthesizeArenaSound(kind,sampleRate=22050){
  if(!soundKinds.has(kind))return null;
  const sr=limit(Math.round(finite(sampleRate)?sampleRate:22050),8000,48000);
  const p=profiles[kind],length=Math.ceil(sr*p.duration),data=new Float32Array(length);
  const random=rng(0x38d4e55d+ARENA_SOUND_KINDS.indexOf(kind)*7919);
  const cinematic=['pistol','auto','shotgun','scout'].includes(kind);
  let lp=0,slow=0,phase=0,mid=0,rumble=0;
  for(let i=0;i<length;i++){
    const t=i/sr,n=random(),start=Math.min(1,t*sr/11);
    lp+=.2*(n-lp);slow+=.022*(n-slow);mid+=.09*(n-mid);rumble+=.014*(n-rumble);
    const texture=(n-lp)*p.brightness+lp*(1-p.brightness)+slow*(kind==='blast'?1.2:.2);
    phase+=2*Math.PI*(p.fall+(p.body-p.fall)*Math.exp(-t*17))/sr;
    const body=Math.sin(phase)*.75+Math.sin(phase*2.01)*.22;
    const env=Math.exp(-p.decay*t),tail=Math.exp(-(p.decay*.48)*t)*.14;
    // A little secondary texture distinguishes heavier fictional game cues.
    const ripple=kind==='shotgun'?(.78+.22*Math.cos(2*Math.PI*28*t)):1;
    const release=Math.min(1,(p.duration-t)*22);
    // Original cinematic arcade sound: broad noise, resonant low texture and
    // soft decaying room-like tail. Not a sample or a real weapon model.
    if(cinematic){
      const edge=Math.exp(-t*(p.decay*1.7)),punch=Math.exp(-t*p.decay),wash=Math.exp(-t*p.decay*.42);
      const broad=(n-lp)*(.42+.35*p.brightness)+mid*1.6;
      const depth=(rumble*3.8+slow*1.3+body*.23)*(.42+p.weight);
      const reflection=(data[i-Math.round(sr*.052)]||0)*.17+(data[i-Math.round(sr*.103)]||0)*.09;
      data[i]=Math.tanh((broad*edge+depth*punch+mid*.5*wash+reflection)*2.35)*start*release*ripple;
    }else data[i]=kind==='ambient'?slow*.55*Math.sin(Math.PI*t/p.duration)**2:Math.tanh((texture*(1-p.weight)*env+body*p.weight*env+slow*tail)*1.65)*start*release*ripple;
  }
  return data;
}

function getBuffer(ctx,kind){
  let bank=buffers.get(ctx);if(!bank){bank=new Map();buffers.set(ctx,bank);}
  if(!bank.has(kind)){
    const data=synthesizeArenaSound(kind,ctx.sampleRate||22050);
    if(!data)return null;
    const buffer=ctx.createBuffer(1,data.length,limit(Math.round(ctx.sampleRate||22050),8000,48000));
    if(buffer.copyToChannel)buffer.copyToChannel(data,0);else buffer.getChannelData(0).set(data);
    bank.set(kind,buffer);
  }
  return bank.get(kind);
}

/** Original game sound bus; does not change LiveKit or device routing. */
export function createArenaEffects(ctx,{volume=.52,maxVoices=8}={}){
  const voices=new Set(),last=new Map(),gainVolume=limit(Number(volume)||0,0,.62),voiceCap=limit(Math.floor(Number(maxVoices)||8),1,12);
  let disposed=false,enabled=false,ambient=null,environment=false;
  const master=ctx.createGain();master.gain.value=1;master.connect(ctx.destination);
  function mix(){master.gain.value=Math.min(1,.84/Math.max(.84,voices.size*gainVolume));}
  function stopVoice(v){try{v.source.stop();}catch{}try{v.source.disconnect();v.gain.disconnect();}catch{}}
  function stopAmbient(){if(ambient){stopVoice(ambient);ambient=null;}}
  function syncAmbient(){
    if(!enabled||!environment||disposed||ctx.state!=='running'){stopAmbient();return;}
    if(ambient)return;
    try{const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=getBuffer(ctx,'ambient');source.loop=true;gain.gain.value=.045;source.connect(gain).connect(master);ambient={source,gain};source.start();}catch{stopAmbient();}
  }
  function stopAll(){for(const v of voices)stopVoice(v);voices.clear();stopAmbient();last.clear();mix();}
  function play(kind,{distance=0,local=false}={}){
    if(disposed||!enabled||ctx?.state!=='running'||!soundKinds.has(kind)||kind==='ambient')return false;
    const now=ctx.currentTime;
    if(!finite(distance)||distance>28)return false;
    const previous=last.get(kind)??-Infinity;
    const cooldown=local?0:kind==='auto'?.045:kind==='blast'?.12:.055;
    if(now-previous<cooldown)return false;
    // Never sacrifice the player's confirmed shot for distant sound activity.
    if(voices.size>=voiceCap){
      if(!local)return false;
      const victim=[...voices].find(v=>!v.local)||voices.values().next().value;
      stopVoice(victim);voices.delete(victim);
    }
    try{
      const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=getBuffer(ctx,kind);
      if(!source.buffer)return false;
      const attenuation=1/(1+Math.max(0,distance)/10);
      const level=kind==='step'||kind==='run'?.32:kind==='impact'?.46:kind==='equip'||kind==='empty'?.65:1;
      gain.gain.value=limit(gainVolume*attenuation*level,0,.62);
      source.connect(gain).connect(master);
      const voice={source,gain,local};voices.add(voice);mix();
      source.onended=()=>{voices.delete(voice);mix();try{source.disconnect();gain.disconnect();}catch{}};
      last.set(kind,now);source.start();return true;
    }catch{return false}
  }
  return Object.freeze({
    play,
    prepare(){for(const kind of ARENA_SOUND_KINDS)getBuffer(ctx,kind);},
    setEnvironment(value){environment=value===true;syncAmbient();},
    setEnabled(value){enabled=!disposed&&value===true;if(!enabled)stopAll();else syncAmbient();},
    dispose(){enabled=false;disposed=true;stopAll();try{master.disconnect()}catch{}buffers.delete(ctx);},
    activeCount:()=>voices.size,
    ambientActive:()=>!!ambient
  });
}

/** Bounded cursor of authoritative shot events. Initial/reconnected snapshots are
 * baselines, never replayed. A newer event can only play once per round. */
export function createArenaSoundCursor(){
  let round=null,lastId=0,ready=false,anchorId=null,travel=null,weapon=null,stepDistance=0;
  return Object.freeze({
    reset(){round=null;lastId=0;ready=false;anchorId=null;travel=null;weapon=null;stepDistance=0;},
    observe(snapshot,listener,play){
      if(!snapshot||!Array.isArray(snapshot.players))return 0;
      const candidates=Array.isArray(snapshot.soundEvents)?snapshot.soundEvents:Array.isArray(snapshot.shots)?snapshot.shots:[];
      const events=candidates.filter(e=>Number.isSafeInteger(e?.id)&&e.id>0&&soundKinds.has(e.kind)&&finite(e.x)&&finite(e.y)).sort((a,b)=>a.id-b.id);
      const anchor=snapshot.players.find(p=>p.id===listener&&p.alive);
      if(!ready||round!==snapshot.id){ready=true;round=snapshot.id;lastId=events.at(-1)?.id||0;anchorId=anchor?.id;travel=anchor?.travel;weapon=anchor?.weapon;stepDistance=0;return 0;}
      let count=0;
      if(anchor&&snapshot.status==='running'){
        if(anchorId!==anchor.id){anchorId=anchor.id;travel=anchor.travel;weapon=anchor.weapon;stepDistance=0;}
        else{
          if(anchor.weapon&&anchor.weapon!==weapon&&play('equip',{local:true,distance:0}))count++;
          weapon=anchor.weapon;
          if(finite(anchor.travel)&&finite(travel)&&anchor.travel>=travel){
            stepDistance+=Math.min(1.2,meters(anchor.travel-travel));
            const running=meters(Math.hypot(anchor.vx||0,anchor.vy||0))>3;
            if(stepDistance>=(running?.85:.62)){stepDistance=0;if(play(running?'run':'step',{distance:0,local:true}))count++;}
          }
          travel=anchor.travel;
        }
      }else{anchorId=null;travel=null;weapon=null;stepDistance=0;}
      for(const e of events){
        if(e.id<=lastId)continue;
        lastId=e.id;
        if(finite(snapshot.now)&&finite(e.time)&&snapshot.now-e.time>900)continue;
        if(!anchor||!finite(anchor.x)||!finite(anchor.y))continue;
        const distance=meters(Math.hypot(e.x-anchor.x,e.y-anchor.y));
        if(distance<=28&&typeof play==='function'&&play(e.kind,{distance,local:e.owner===listener}))count++;
      }
      return count;
    }
  });
}
