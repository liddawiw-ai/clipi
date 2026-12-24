import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {applyRoomReceiveVolume,preferredRoomAudioOutput,restoreRoomOutput} from '../room-audio-output.mjs';
import {monitorMicrophone} from '../microphone-recovery.mjs';
const code=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('speaker switch restores all actual remote tracks without touching local mic or blocked participants',()=>{
 const calls=[];
 const p=id=>({identity:id,setVolume:(volume,source)=>calls.push([id,volume,source])});
 const local=p('local'),late=p('late'),blocked=p('blocked'),bad={identity:'stale',setVolume(){throw Error('stale')}};
 const room={remoteParticipants:new Map([['stale',bad],['late',late],['blocked',blocked]])};
 const source={Microphone:'mic',ScreenShareAudio:'screen'};
 applyRoomReceiveVolume(room,[local],local,true,['blocked'],source);
 applyRoomReceiveVolume(room,[local],local,false,['blocked'],source);
 assert.deepEqual(calls,[['late',0,'mic'],['late',0,'screen'],['blocked',0,'mic'],['blocked',0,'screen'],['late',1,'mic'],['late',1,'screen'],['blocked',0,'mic'],['blocked',0,'screen']]);
});
test('room speaker restoration preserves external audio and never applies obsolete routing after room exit',async()=>{
 assert.equal(preferredRoomAudioOutput(['speaker','bluetooth','headset']),'bluetooth');
 assert.equal(preferredRoomAudioOutput(['speaker','headset']),'headset');
 assert.equal(preferredRoomAudioOutput(['earpiece','speaker']),'speaker');
 let active=true,selected=[];
 await restoreRoomOutput({getAudioOutputs:async()=>['speaker'],selectAudioOutput:async route=>selected.push(route)},()=>active);
 await restoreRoomOutput({getAudioOutputs:async()=>{active=false;return ['speaker']},selectAudioOutput:async route=>selected.push(route)},()=>active);
 assert.deepEqual(selected,['speaker']);
});
test('explicit retry repairs waiting publication; automatic retry never cycles a muted or waiting room mic',async()=>{
 let publication={track:null,isMuted:false},allowed=true,changes=[];
 const participant={getTrackPublication:()=>publication,setMicrophoneEnabled:async value=>changes.push(value),on(){},off(){}};
 const monitor=monitorMicrophone({participant,source:'mic',foreground:()=>allowed,onReady(){},publish:async()=>changes.push('auto'),schedule:()=>1,cancel(){}});
 await monitor.retry(async()=>changes.push(true));assert.deepEqual(changes,[false,true]);
 publication.isMuted=true;await monitor.retry(async()=>changes.push(true));assert.deepEqual(changes,[false,true]);
 publication.isMuted=false;allowed=false;await monitor.retry(async()=>changes.push(true));assert.deepEqual(changes,[false,true]);
 monitor.stop();
});
test('actual room entry retains intent across keyed token/role reconnect and explicitly guards manual retry',()=>{
 const app=code('App.js');
 assert.match(app,/const audioIntent=useRef\(null\),cameraIntent=useRef\(null\),startupAttempted=useRef\(false\)/);
 assert.match(app,/RoomMediaSession key=.*audioIntent=\{audioIntent\}/);
 assert.match(app,/if\(!mediaMounted.current\|\|!micPermissionCurrent.current\)return/);
 assert.match(app,/if\(!micAllowed&&isMicrophoneEnabled\)/);
 assert.match(app,/applyRoomReceiveVolume\(voiceRoom,participants,localParticipant,speakerMuted,blocked,Track.Source\)/);
 assert.match(app,/restoreRoomOutput\(runtime.AudioSession/);
});
