import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGuardianAudio,synthGuardianCue} from '../android-arcade/source/sky-guardian-audio.mjs';

function fixture(){
  const sources=[],urls={hit:'hit',boss:'boss',defeat:'defeat',engine:'engine'};
  const context={state:'suspended',currentTime:0,destination:{},
    resume(){this.state='running';return Promise.resolve()},
    async decodeAudioData(value){return {kind:value}},
    createBufferSource(){
      const source={started:false,stopped:false,connect(){},disconnect(){},start(){this.started=true},stop(){this.stopped=true;this.onended?.()}};
      sources.push(source);return source
    },
    createGain(){return {connect(){},disconnect(){},gain:{value:0}}}
  };
  const audio=createGuardianAudio(context,urls,async url=>({ok:true,arrayBuffer:async()=>url}));
  return {context,sources,audio,playing:()=>sources.filter(s=>s.started&&!s.stopped)};
}
test('owner recordings load but play only after explicit resume; the engine loops',async()=>{
  const {audio,playing}=fixture();audio.setEngine(true);await audio.ready;
  assert.equal(playing().length,0);
  audio.resume();await Promise.resolve();assert.equal(playing()[0].buffer.kind,'engine');assert.equal(playing()[0].loop,true);
  audio.setEngine(true);assert.equal(playing().length,1);
  audio.setMuted(true);assert.equal(playing().length,0);assert.equal(audio.play('hit'),null);
  audio.setMuted(false);assert.equal(playing().length,1);
  audio.setActive(false);assert.equal(playing().length,0);audio.play('boss');assert.equal(playing().length,0);
  audio.resume();await Promise.resolve();assert.equal(playing().length,1);
  audio.dispose();assert.equal(playing().length,0);audio.resume();assert.equal(playing().length,0);
});
test('hit, boss and loss use distinct buffers; rapid hits are capped; finale stops engine',async()=>{
  const {audio,context,playing}=fixture();await audio.ready;audio.setEngine(true);audio.resume();await Promise.resolve();
  assert.equal(audio.play('hit').source.buffer.kind,'hit');assert.equal(audio.play('hit'),null);
  context.currentTime=.2;audio.play('hit');context.currentTime=.4;audio.play('hit');
  assert.equal(playing().filter(v=>v.buffer.kind==='hit').length,2);
  assert.equal(audio.play('boss').source.buffer.kind,'boss');
  assert.deepEqual(playing().map(v=>v.buffer.kind),['boss']);
  audio.setEngine(true);assert.equal(playing().map(v=>v.buffer.kind).includes('engine'),true);
  assert.equal(audio.play('defeat').source.buffer.kind,'defeat');
  assert.deepEqual(playing().map(v=>v.buffer.kind),['defeat']);
  audio.setMuted(true);assert.equal(playing().length,0);
});
test('a delayed asset cannot start an engine after disposal or a pause',async()=>{
  const {context,sources}=fixture();let resolve;
  const pending=new Promise(r=>resolve=r);
  const audio=createGuardianAudio(context,{engine:'engine'},()=>pending);
  audio.setEngine(true);audio.resume();audio.setActive(false);
  resolve({ok:true,arrayBuffer:async()=> 'engine'});await audio.ready;assert.equal(sources.length,0);
  audio.dispose();audio.resume();assert.equal(sources.length,0);
});
test('all uploaded audio is bundled and attached to the correct gameplay events',()=>{
  const source=readFileSync(new URL('../android-arcade/source/ClipiSkyGuardian.jsx',import.meta.url),'utf8');
  for(const kind of ['hit','boss','defeat','engine']){
    assert.match(source,new RegExp('guardian-audio/'+kind+'\\.mp3'));
    const data=readFileSync(new URL('../android-arcade/source/assets/guardian-audio/'+kind+'.mp3',import.meta.url));
    assert.ok(data.length>1000&&data.length<120000);
  }
  assert.match(source,/addExplosion\(s,s\.boss\.x,s\.boss\.y,'boss'\)[\s\S]{0,400}effects\.play\('boss'\)/);
  assert.match(source,/addExplosion\(state,state\.player\.x,state\.player\.y,'player'\)[\s\S]{0,100}effects\.play\('defeat'\)/);
});


test('original fictional fire, enemy and boss PCM cues are distinct, audible and bounded',()=>{
 const cues=['fire','enemy','boss'].map(k=>synthGuardianCue(k));
 assert.ok(cues[0].length<cues[1].length&&cues[1].length<cues[2].length);
 for(const cue of cues){let peak=0,energy=0;for(const sample of cue){assert.ok(Number.isFinite(sample));peak=Math.max(peak,Math.abs(sample));energy+=sample*sample;}
 assert.ok(peak>.1&&peak<=.881&&energy/cue.length>.0003);}
});
