import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {communityPath} from '../community-path.mjs';
import {uploadProgress, sendVideoUpload, normalizeStreamProgress, streamTerminal, readStreamProgress} from '../short-upload-progress.mjs';
test('native byte counter is truthful, unknown total indeterminate, never 100 before publication',()=>{
  assert.deepEqual(uploadProgress({totalBytesSent:40,totalBytesExpectedToSend:100}),{percent:40,complete:false});
  assert.deepEqual(uploadProgress({totalBytesSent:99,totalBytesExpectedToSend:100}),{percent:99,complete:false});
  assert.deepEqual(uploadProgress({totalBytesSent:100,totalBytesExpectedToSend:100}),{percent:99,complete:true});
  for(const event of [null,{totalBytesSent:30,totalBytesExpectedToSend:0},{totalBytesSent:NaN,totalBytesExpectedToSend:10}])
    assert.deepEqual(uploadProgress(event),{percent:null,complete:false});
});
test('actual Expo task adapter preserves authenticated PUT and reports real callback events, returns confirmed id',async()=>{
  const seen=[]; const context={FileSystemUploadType:{BINARY_CONTENT:0},createUploadTask(url,uri,options,callback){
    assert.equal(url,'https://host/shorts/media/clip');assert.equal(uri,'file://video.mp4');assert.deepEqual(options,{httpMethod:'PUT',uploadType:0,headers:{Authorization:'Bearer token','Content-Type':'video/mp4'}});
    return {async uploadAsync(){callback({totalBytesSent:10,totalBytesExpectedToSend:100});callback({totalBytesSent:100,totalBytesExpectedToSend:100});return {status:200,body:'{"id":"clip"}'};}};
  }};
  assert.equal(await sendVideoUpload(context,'https://host/shorts/media/clip',{uri:'file://video.mp4'},'token',p=>seen.push(p)),'clip');
  assert.deepEqual(seen,[{percent:10,complete:false},{percent:99,complete:true}]);
});
test('non-2xx and malformed success are never treated as publication',async()=>{
  for(const result of [{status:503,body:'{"error":"retry"}'},{status:200,body:'{}'},null]){
    const context={FileSystemUploadType:{BINARY_CONTENT:0},createUploadTask:()=>({uploadAsync:async()=>result})};
    await assert.rejects(sendVideoUpload(context,'url',{uri:'file'},'token'));
  }
});
test('provider progress only: queued, processing, ready, error and unknown status distinguishable',()=>{
  assert.deepEqual(normalizeStreamProgress({published:true,phase:'queued',percent:25}),{phase:'queued',percent:null});
  assert.deepEqual(normalizeStreamProgress({published:true,phase:'processing',percent:42.7}),{phase:'processing',percent:42});
  assert.deepEqual(normalizeStreamProgress({published:true,phase:'processing',percent:100}),{phase:'processing',percent:99});
  assert.deepEqual(normalizeStreamProgress({published:true,phase:'processing',percent:null}),{phase:'processing',percent:null});
  assert.deepEqual(normalizeStreamProgress({published:true,phase:'ready',percent:null}),{phase:'ready',percent:null});
  assert.deepEqual(normalizeStreamProgress({published:true,phase:'ready',percent:100}),{phase:'ready',percent:100});
  assert.deepEqual(normalizeStreamProgress({published:true,phase:'error',percent:70}),{phase:'error',percent:null});
  assert.equal(normalizeStreamProgress({published:false,phase:'ready',percent:100}),null);
  assert.equal(streamTerminal({phase:'processing'}),false);assert.equal(streamTerminal({phase:'unavailable'}),true);
});
test('owner-status request uses authenticated community operation and composer confirms exact clip before showing 100',async()=>{
  assert.equal(communityPath('/account-number',{op:'shortAndroidStatus'}),'/mobile-community/account-number');
  assert.equal(communityPath('/account-number',{op:'shortDownloadPolicy'}),'/mobile-community/account-number');
  assert.equal(communityPath('/account-number',{op:'paymentApprove'}),'/account-number');
  assert.deepEqual(await readStreamProgress(async(path,payload)=>{assert.equal(path,'/account-number');assert.deepEqual(payload,{op:'shortAndroidStatus',clip:'test'});return {published:true,phase:'processing',percent:7}},'test'),{phase:'processing',percent:7});
  const composer=fs.readFileSync('PostComposer.js','utf8'),media=fs.readFileSync('ShortMedia.js','utf8');
  assert.match(composer,/receipt!==job.current/);
  assert.match(composer,/setPublishedClip\(\{id:job.current,uid\}\)/);
  assert.match(composer,/publishedClip\?\.uid===uid&&publishedClip\?\.id/);
  assert.match(composer,/readStreamProgress\(request,publishedClip.id\)/);
  assert.match(composer,/if\(!alive\|\|currentUid.current!==uid\)return/);
  assert.match(composer,/label=\{ui\('اكتمل النشر'\)\} percent=\{100\}/);
  assert.match(composer,/onPress=\{\(\)=>onDone\(publishedClip.id\)\}/);
  assert.match(media,/return sendVideoUpload\(FS,url,file,token,onProgress\)/);
});
