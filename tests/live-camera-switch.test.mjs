import assert from 'node:assert/strict';
import test from 'node:test';
import {switchAndroidLiveCamera} from '../live-camera-switch.mjs';

function setup({facingMode='environment',previousFacing='user',open,frames,publishNew,timeout=50}={}){
  let joined=true,publication;
  const calls=[];
  const previous={
    enabled:true,readyState:'live',
    getSettings:()=>({facingMode:previousFacing,width:1280,height:720,frameRate:30}),
    release(){this.released=true;}
  };
  const replacement={getSettings:()=>({facingMode})};
  const stream={
    getVideoTracks:()=>[replacement],
    release(releaseTracks=true){this.releasedTracks=releaseTracks;}
  };
  const track={mediaStreamTrack:previous,stop(){previous.enabled=false;}};
  publication=track;
  const run=()=>switchAndroidLiveCamera({
    track,timeout,
    isCurrent:()=>joined&&publication===track,canContinue:()=>joined,
    getUserMedia:constraints=>{
      assert.equal(previous.enabled,false);
      assert.deepEqual(constraints,{
        audio:false,video:{facingMode:previousFacing==='environment'?'user':'environment',width:640,height:480,frameRate:24}
      });
      return open?open(stream):Promise.resolve(stream);
    },
    waitForFrames:()=>frames?frames():Promise.resolve(),
    async unpublish(value,stop){
      assert.equal(stop,false);
      assert.equal(value,track);
      calls.push('unpublish old');
      publication=null;
    },
    async publish(value){
      calls.push(value===replacement?'publish new':'restore old');
      if(value===replacement&&publishNew)await publishNew();
      publication=value;
      return {track:value};
    }
  });
  return {run,previous,stream,calls,close:()=>{joined=false;}};
}

test('verifies actual frames before swapping the publication in either direction',async()=>{
  for(const [previousFacing,facingMode] of [['user','environment'],['environment','user']]){
    let firstFrame;
    const {run,previous,stream,calls}=setup({previousFacing,facingMode,frames:()=>new Promise(resolve=>{firstFrame=resolve;})});
    const switching=run();
    await Promise.resolve();
    assert.deepEqual(calls,[]);
    firstFrame();
    await switching;
    assert.deepEqual(calls,['unpublish old','publish new']);
    assert.equal(previous.released,true);
    assert.equal(stream.releasedTracks,false);
  }
});

test('does not publish a black camera and restores the original capture on timeout',async()=>{
  const {run,previous,stream,calls}=setup({timeout:5,frames:()=>new Promise(()=>{})});
  await assert.rejects(run(),/timed out/);
  assert.deepEqual(calls,[]);
  assert.equal(previous.enabled,true);
  assert.equal(stream.releasedTracks,true);
});

test('rolls back the camera publication when publishing the replacement fails',async()=>{
  const {run,previous,stream,calls}=setup({publishNew:()=>Promise.reject(Error('publish failed'))});
  await assert.rejects(run(),/publish failed/);
  assert.deepEqual(calls,['unpublish old','publish new','restore old']);
  assert.equal(previous.enabled,true);
  assert.equal(stream.releasedTracks,true);
});

test('discards a late camera capture after the room closes',async()=>{
  let complete;
  const {run,close,previous,stream,calls}=setup({open:value=>new Promise(resolve=>{complete=()=>resolve(value);})});
  const switching=run();
  close();
  complete();
  await switching;
  assert.deepEqual(calls,[]);
  assert.equal(previous.enabled,false);
  assert.equal(stream.releasedTracks,true);
});
