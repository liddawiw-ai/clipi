import assert from 'node:assert/strict';
import test from 'node:test';
import {isFrontCamera,openCaptureCamera} from '../camera-facing.mjs';

test('capture requests the selected camera before allowing a browser fallback',async()=>{
  const calls=[],stream={};
  const devices={async getUserMedia(request){
    calls.push(request.video.facingMode);
    if(request.video.facingMode.exact==='user')throw Object.assign(new Error(),{name:'OverconstrainedError'});
    return stream;
  }};
  assert.equal(await openCaptureCamera(devices,'user'),stream);
  assert.equal(await openCaptureCamera(devices,'environment'),stream);
  assert.deepEqual(calls,[{exact:'user'},{ideal:'user'},{exact:'environment'}]);
});

test('camera orientation uses actual facing before requested facing',()=>{
  assert.equal(isFrontCamera({getSettings:()=>({facingMode:'environment'}),getConstraints:()=>({facingMode:'user'})},'user'),false);
  assert.equal(isFrontCamera({getSettings:()=>({facingMode:'user'})},'environment'),true);
});

test('an iPhone returning the rear camera on front capture is retried by device ID',async()=>{
  const calls=[];
  let released=false;
  const rear={getVideoTracks:()=>[{label:'Back Camera',getSettings:()=>({facingMode:'environment'})}],
    getTracks:()=>[{stop(){released=true;}}]};
  const front={getVideoTracks:()=>[{label:'Front Camera',getSettings:()=>({})}]};
  const devices={
    async getUserMedia({video}){calls.push(video);return video.deviceId?front:rear;},
    async enumerateDevices(){return [{kind:'videoinput',label:'Front Camera',deviceId:'front'}];}
  };
  assert.equal(await openCaptureCamera(devices,'user'),front);
  assert.equal(released,true);
  assert.deepEqual(calls,[{facingMode:{exact:'user'}},{deviceId:{exact:'front'}}]);
  assert.equal(isFrontCamera(front.getVideoTracks()[0],'environment'),true);
});

test('older camera tracks use known constraints or the requested facing',()=>{
  assert.equal(isFrontCamera({getConstraints:()=>({facingMode:{exact:['environment']}})},'user'),false);
  assert.equal(isFrontCamera({getConstraints:()=>({facingMode:{ideal:'user'}})},'environment'),true);
  assert.equal(isFrontCamera({},'environment'),false);
  assert.equal(isFrontCamera({},'user'),true);
});
