import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENA_SOUND_KINDS,synthesizeArenaSound,createArenaEffects,createArenaSoundCursor} from '../arena-sounds.mjs';
import {arenaVoiceMode,executeArenaVoiceAction} from '../arena-voice-controls.mjs';

test('all original game effects are distinct, finite, bounded PCM with natural fades',()=>{
  const checks=[];
  for(const kind of ARENA_SOUND_KINDS){
    const x=synthesizeArenaSound(kind);
    assert.ok(x instanceof Float32Array);assert.ok(x.length>=1800&&x.length<50000);
    assert.equal(Math.abs(x[0]),0);assert.ok(Math.abs(x.at(-1))<.002);
    let peak=0,total=0;for(const v of x){assert.ok(Number.isFinite(v));peak=Math.max(peak,Math.abs(v));total+=v*v}
    assert.ok(peak>(kind==='ambient'?.002:.02)&&peak<=1);checks.push([x.length,Math.round(total*100)]);
    assert.deepEqual(synthesizeArenaSound(kind),x);
  }
  assert.equal(new Set(checks.map(String)).size,ARENA_SOUND_KINDS.length);
  assert.equal(synthesizeArenaSound('unknown'),null);
});
function fixture(){
 const sources=[],gains=[];
 const ctx={state:'running',currentTime:0,sampleRate:22050,destination:{},
  createBuffer(channels,size,rate){assert.equal(channels,1);assert.equal(rate,22050);return {copyToChannel(x){assert.equal(x.length,size)}}},
  createBufferSource(){const s={started:false,stopped:false,connect(g){return g},disconnect(){},start(){this.started=true;},stop(){this.stopped=true;this.onended?.()}};sources.push(s);return s;},
  createGain(){const g={gain:{value:0},connect(d){return d},disconnect(){}};gains.push(g);return g;}
 };
 return {ctx,sources,gains};
}
test('game sound is opt-in, quiet, rate limited, distance attenuated, and stops on mute',()=>{
 const {ctx,sources,gains}=fixture(),effects=createArenaEffects(ctx,{maxVoices:2});
 assert.equal(effects.play('pistol'),false);
 effects.setEnabled(true);
 assert.ok(effects.play('pistol'));assert.equal(effects.play('pistol'),false);
 ctx.currentTime=.1;assert.ok(effects.play('auto',{distance:18}));assert.ok(gains[1].gain.value<gains[0].gain.value);
 assert.equal(effects.play('scout'),false);assert.equal(effects.activeCount(),2);
 effects.setEnabled(false);assert.equal(effects.activeCount(),0);assert.ok(sources.every(s=>s.stopped));
 assert.equal(effects.play('blast'),false);
 effects.setEnabled(true);assert.equal(effects.play('blast',{distance:40}),false);
 effects.dispose();effects.setEnabled(true);assert.equal(effects.play('win'),false);
});
test('server sound events are deduped, baseline on reconnect, spatially limited and never replayed',()=>{
 const played=[],cursor=createArenaSoundCursor(),p=(kind,options)=>{played.push({kind,...options});return true;};
 const state=(id,soundEvents)=>({id,players:[{id:'me',alive:true,x:10,y:10}],soundEvents});
 assert.equal(cursor.observe(state('r',[{id:1,kind:'pistol',x:10,y:10}]),'me',p),0);
 assert.equal(cursor.observe(state('r',[{id:1,kind:'pistol',x:10,y:10},{id:2,kind:'shotgun',x:12,y:14},{id:3,kind:'scout',x:2200,y:2200}]),'me',p),1);
 assert.equal(played[0].kind,'shotgun');
 assert.equal(cursor.observe(state('r',[{id:2,kind:'shotgun',x:12,y:14}]),'me',p),0);
 cursor.reset();assert.equal(cursor.observe(state('r',[{id:7,kind:'auto',x:12,y:14}]),'me',p),0);
 assert.equal(cursor.observe(state('next',[{id:1,kind:'auto',x:12,y:14}]),'me',p),0);
});
test('voice access derives only from existing room controls and explicit valid action',async()=>{
 let calls=0;const voice={eligible:true,mediaControls:{mic:async()=>{calls++},micOn:false}};
 assert.equal(arenaVoiceMode(voice,false),'hidden');
 assert.equal(await executeArenaVoiceAction(voice,false,'enable'),false);
 assert.equal(await executeArenaVoiceAction({...voice,locked:true},true,'enable'),false);
 assert.equal(await executeArenaVoiceAction({...voice,muted:true},true,'enable'),false);
 assert.equal(await executeArenaVoiceAction({...voice,mediaControls:{...voice.mediaControls,busy:true}},true,'enable'),false);
 assert.equal(calls,0);assert.equal(arenaVoiceMode(voice,true),'off');
 assert.equal(await executeArenaVoiceAction(voice,true,'mute'),false);
 assert.equal(await executeArenaVoiceAction(voice,true,'enable'),true);
 assert.equal(calls,1);
 assert.equal(await executeArenaVoiceAction({...voice,mediaControls:{...voice.mediaControls,micOn:true}},true,'mute'),true);
 assert.equal(calls,2);
});
test('unseated voice participant requests existing permission; never invokes mic directly',async()=>{
 let calls=0;const voice={eligible:false,canRequest:true,mediaControls:{mic:()=>{throw Error('mic forbidden')}},onRequest:()=>calls++,onCancel:()=>calls++,onReturn:()=>calls++};
 assert.equal(await executeArenaVoiceAction(voice,true,'enable'),false);
 assert.equal(await executeArenaVoiceAction(voice,true,'request'),true);
 assert.equal(await executeArenaVoiceAction({...voice,waiting:true},true,'cancel'),true);
 assert.equal(await executeArenaVoiceAction({...voice,canRequest:false},true,'return'),true);assert.equal(calls,3);
});
