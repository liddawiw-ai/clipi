// Original, synthetic, game-only sound effects. No samples, music or network I/O.
// These are abstract game timbres, not recordings or models of actual weapons.
import {meters} from './arena-world.mjs';
export const ARENA_SOUND_KINDS=Object.freeze(['pistol','auto','shotgun','scout','blast','out','win']);
const soundKinds=new Set(ARENA_SOUND_KINDS);
const profiles=Object.freeze({
  pistol:{duration:.22,decay:29,brightness:.62,body:168,fall:85,weight:.42},
  auto:{duration:.15,decay:42,brightness:.85,body:224,fall:125,weight:.24},
  shotgun:{duration:.32,decay:17,brightness:.43,body:104,fall:46,weight:.60},
  scout:{duration:.38,decay:14,brightness:.74,body:132,fall:62,weight:.47},
  blast:{duration:.62,decay:7,brightness:.21,body:73,fall:31,weight:.81},
  out:{duration:.25,decay:13,brightness:.1,body:198,fall:92,weight:.85},
  win:{duration:.35,decay:8,brightness:.04,body:640,fall:420,weight:.96}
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
  let lp=0,slow=0,phase=0;
  for(let i=0;i<length;i++){
    const t=i/sr,n=random(),start=Math.min(1,t*sr/11);
    lp+=.2*(n-lp);slow+=.022*(n-slow);
    const texture=(n-lp)*p.brightness+lp*(1-p.brightness)+slow*(kind==='blast'?1.2:.2);
    phase+=2*Math.PI*(p.fall+(p.body-p.fall)*Math.exp(-t*17))/sr;
    const body=Math.sin(phase)*.75+Math.sin(phase*2.01)*.22;
    const env=Math.exp(-p.decay*t),tail=Math.exp(-(p.decay*.48)*t)*.14;
    // A little secondary texture distinguishes heavier fictional game cues.
    const ripple=kind==='shotgun'?(.78+.22*Math.cos(2*Math.PI*28*t)):1;
    const release=Math.min(1,(p.duration-t)*22);
    data[i]=Math.tanh((texture*(1-p.weight)*env+body*p.weight*env+slow*tail)*1.35)*start*release*ripple;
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

/** Quiet, opt-in mixing on the existing arena AudioContext, independent of LiveKit. */
export function createArenaEffects(ctx,{volume=.10,maxVoices=5}={}){
  const voices=new Set(),last=new Map(),gainVolume=limit(Number(volume)||0,0,.16),voiceCap=limit(Math.floor(Number(maxVoices)||5),1,8);
  let disposed=false,enabled=false;
  function stopAll(){
    for(const v of voices){try{v.source.stop();}catch{}try{v.source.disconnect();v.gain.disconnect();}catch{}}
    voices.clear();
  }
  function play(kind,{distance=0}={}){
    if(disposed||!enabled||ctx?.state!=='running'||!soundKinds.has(kind))return false;
    const now=ctx.currentTime;
    if(!finite(distance)||distance>28)return false;
    const previous=last.get(kind)??-Infinity;
    const cooldown=kind==='auto'?.045:kind==='blast'?.16:.065;
    if(now-previous<cooldown||voices.size>=voiceCap)return false;
    try{
      const source=ctx.createBufferSource(),gain=ctx.createGain();
      source.buffer=getBuffer(ctx,kind);
      if(!source.buffer)return false;
      const attenuation=1/(1+Math.max(0,distance)/8);
      gain.gain.value=limit(gainVolume*attenuation*(kind==='blast'?1.25:1),0,.16);
      source.connect(gain).connect(ctx.destination);
      const voice={source,gain};
      voices.add(voice);source.onended=()=>{voices.delete(voice);try{source.disconnect();gain.disconnect();}catch{}};
      last.set(kind,now);source.start();
      return true;
    }catch{return false}
  }
  return Object.freeze({
    play,
    setEnabled(value){enabled=!disposed&&value===true;if(!enabled)stopAll();},
    dispose(){enabled=false;disposed=true;stopAll();last.clear();},
    activeCount:()=>voices.size
  });
}

/** Bounded cursor of authoritative shot events. Initial/reconnected snapshots are
 * baselines, never replayed. A newer event can only play once per round. */
export function createArenaSoundCursor(){
  let round=null,lastId=0,ready=false;
  return Object.freeze({
    reset(){round=null;lastId=0;ready=false;},
    observe(snapshot,listener,play){
      if(!snapshot||!Array.isArray(snapshot.players))return 0;
      const candidates=Array.isArray(snapshot.soundEvents)?snapshot.soundEvents:Array.isArray(snapshot.shots)?snapshot.shots:[];
      const events=candidates.filter(e=>Number.isSafeInteger(e?.id)&&e.id>0&&soundKinds.has(e.kind)&&finite(e.x)&&finite(e.y)).sort((a,b)=>a.id-b.id);
      if(!ready||round!==snapshot.id){ready=true;round=snapshot.id;lastId=events.at(-1)?.id||0;return 0;}
      const anchor=snapshot.players.find(p=>p.id===listener&&p.alive);
      let count=0;
      for(const e of events){
        if(e.id<=lastId)continue;
        lastId=e.id;
        if(finite(snapshot.now)&&finite(e.time)&&snapshot.now-e.time>900)continue;
        if(!anchor||!finite(anchor.x)||!finite(anchor.y))continue;
        const distance=meters(Math.hypot(e.x-anchor.x,e.y-anchor.y));
        if(distance<=28&&typeof play==='function'&&play(e.kind,{distance}))count++;
      }
      return count;
    }
  });
}
