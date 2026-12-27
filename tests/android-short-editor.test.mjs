import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initialEditor,addEditorSource,removeEditorSource,editorLength,splitEditorSegment,reorderEditorSegment,outputTimeForSource,sourceAtOutputTime,validateEditorDraft,editorPartRanges,editorPreviewPaths,editorPosterUri,validateEditorStatus,EDIT_PART_SIZE} from '../short-editor-model.mjs';
import {uploadEditorDraft,editorStatus,publishEditor,listEditorJobs} from '../short-editor-client.mjs';
import {communityPath} from '../community-path.mjs';
const id='7836c221-9483-4ca2-873c-0cc8f7802a93';
function fixture(){
  let d=initialEditor();d=addEditorSource(d,{kind:'video',uri:'file:///first.mp4',size:EDIT_PART_SIZE-4,duration:4});
  d=addEditorSource(d,{kind:'video',uri:'file:///second.mp4',size:8,duration:6});
  d=addEditorSource(d,{kind:'audio',uri:'file:///rights-cleared.m4a',size:8,duration:2});
  d.manifest.segments=splitEditorSegment(d.manifest.segments,0,2);
  d.manifest.segments=reorderEditorSegment(d.manifest.segments,2,-1);
  d.manifest.segments[1]={...d.manifest.segments[1],in:1,out:5,speed:2,volume:.25,filter:'cinematic',effect:'fade'};
  d.manifest.overlays=[{kind:'text',text:'مرحبا بالعالم',font:'bold',color:'#FF00AA',start:.1,end:1.5,x:.2,y:.5,size:.06},{kind:'sticker',sticker:'star',start:2,end:4,x:.75,y:.2,size:.15}];
  d.manifest.audio=[{kind:'sfx',effect:'whoosh',at:1,volume:.5},{kind:'source',source:2,at:3,in:0,out:2,volume:.8}];
  d.manifest.cover={time:2.25,title:'عنوان عربي واضح',font:'serif',color:'#FFFFFF',x:.5,y:.8,size:.07};
  d.title='Episode 1';d.allowDownload=false;d.job={id,parts:[]};return d;
}
test('complete timeline supports trim, split, reorder, join, speed, audio, timed Arabic text and stickers, cover',()=>{
  const d=fixture();assert.equal(validateEditorDraft(d),6);assert.equal(editorLength(d.manifest.segments),6);
  assert.equal(outputTimeForSource(d.manifest.segments,1,3),3);
  assert.deepEqual(sourceAtOutputTime(d.manifest.segments,2.25),{index:1,sourceTime:1.5});
  assert.equal(d.manifest.cover.title,'عنوان عربي واضح');assert.equal(d.manifest.overlays[0].text,'مرحبا بالعالم');
  const editable={...d,job:null};const removed=removeEditorSource(editable,0);
  assert.equal(removed.sources.length,2);assert.deepEqual(removed.manifest.segments.map(s=>s.source),[0]);assert.equal(removed.manifest.audio[1].source,1);
  assert.throws(()=>validateEditorDraft({...d,manifest:{...d.manifest,cover:{...d.manifest.cover,time:6.5}}}));
});
test('ordered multipart crossing source boundaries remains bounded and upload is authenticated client-contract exact',async()=>{
  const d=fixture(),calls=[],receipts=[],progress=[],parts=[];
  const request=async(path,payload)=>{assert.equal(communityPath(path,payload),'/mobile-community/account-number');calls.push(payload);
    if(payload.op==='shortEditBegin'){assert.deepEqual(payload.sources,d.sources.map(({kind,size,duration})=>({kind,size,duration})));assert.equal(payload.allowDownload,false);assert.equal(payload.manifest.overlays[0].text,'مرحبا بالعالم');return {id,state:'uploading',partSize:EDIT_PART_SIZE};}
    if(payload.op==='shortEditFinish'){assert.deepEqual(payload.parts,[{partNumber:1,etag:'etag1'},{partNumber:2,etag:'etag2'}]);return {id,state:'processing'};}
    throw Error(payload.op);};
  const result=await uploadEditorDraft({draft:d,request,id,profile:{name:'fixture'},
    makePart:async ranges=>{parts.push(ranges);return 'file://part'+parts.length;},uploadPart:async(file,job,n,onBytes)=>{assert.equal(job,id);assert.equal(file,'file://part'+n);onBytes(n===1?EDIT_PART_SIZE:12);return {partNumber:n,etag:'etag'+n};},removePart:async()=>{},saveReceipt:async p=>receipts.push(p),onProgress:n=>progress.push(n)});
  assert.equal(result.state,'processing');assert.equal(parts.length,2);
  assert.deepEqual(parts[0],[{index:0,position:0,length:EDIT_PART_SIZE-4},{index:1,position:0,length:4}]);
  assert.deepEqual(parts[1],[{index:1,position:4,length:4},{index:2,position:0,length:8}]);
  assert.equal(receipts.at(-1).length,2);assert.ok(progress.every(n=>n<100));assert.ok(!calls.some(c=>c.op==='shortEditPublish'));
});
test('resume reuses exact preview job and existing part receipt; publication only explicit after server preview',async()=>{
  const d=fixture();d.job.parts=[{partNumber:1,etag:'old'}];let uploads=0;
  const request=async(path,payload)=>{if(payload.op==='shortEditBegin')return{id,state:'uploading',partSize:EDIT_PART_SIZE};
    if(payload.op==='shortEditFinish'){assert.equal(payload.parts[0].etag,'old');return{id,state:'processing'};}
    if(payload.op==='shortEditStatus')return{id,state:'preview_ready',phase:'preview',percent:null,previewReady:true,previewUrl:'/shorts/editor-preview/'+id,posterUrl:'/shorts/editor-preview/'+id+'?poster=1'};
    if(payload.op==='shortEditPublish')return{id,clip:{id,poster:'/shorts/media/'+id+'?poster=1'},state:'ready'};throw Error(payload.op);};
  await uploadEditorDraft({draft:d,request,id,makePart:async()=> 'file://p',uploadPart:async(_,job,n)=>{uploads++;assert.equal(n,2);return{partNumber:n,etag:'new'}},removePart:async()=>{},saveReceipt:async()=>{}});
  assert.equal(uploads,1);const status=await editorStatus(request,id);assert.ok(editorPreviewPaths(id,status));assert.equal(status.percent,null);
  assert.equal(editorPreviewPaths(id,{...status,previewUrl:'https://attacker.invalid'}),null);
  const result=await publishEditor(request,id);assert.equal(result.id,id);
  assert.equal(editorPosterUri('https://clipi.example/',result.clip),'https://clipi.example/shorts/media/'+id+'?poster=1');
  assert.equal(editorPosterUri('https://clipi.example',{id,poster:'https://attacker.invalid'}),null);
  await assert.rejects(publishEditor(async()=>({id,state:'processing'}),id));
});
test('real entry point, feed/profile and owner-auth route integration; no premature publication or external audio',()=>{
  const app=fs.readFileSync('App.js','utf8'),composer=fs.readFileSync('PostComposer.js','utf8'),editor=fs.readFileSync('AdvancedShortEditor.js','utf8'),native=fs.readFileSync('ShortEditorFiles.js','utf8'),feed=fs.readFileSync('ShortVideoHome.js','utf8'),profile=fs.readFileSync('ProfileShorts.js','utf8');
  assert.match(app,/<ShortUpload key=\{user.uid\}/);assert.match(composer,/<AdvancedShortEditor uid=\{uid\}/);
  assert.match(editor,/stage\?\.state==='preview_ready'&&!!preview/);assert.match(editor,/if\(!preview\|\|stage\?\.state!=='preview_ready'\|\|!\(recovery\?recoveryAccepted:accepted\)\)return/);
  assert.match(editor,/downloadEditorPreview\(endpoint,getToken,paths\)/);assert.match(editor,/setPublishedId\(result.clip.id\)/);
  assert.match(native,/Authorization:'Bearer '\+token/);assert.match(native,/Math.min\(1024\*1024,range.length-offset\)/);
  assert.match(native,/getDocumentAsync\(\{type:'audio\/\*',copyToCacheDirectory:true\}\)/);
  assert.match(profile,/editorPosterUri\(endpoint,clip\)/);assert.match(feed,/editorPosterUri\(endpoint,item\)/);assert.match(feed,/renderedCoverKey!==coverKey/);
  for(const op of ['shortEditList','shortEditBegin','shortEditFinish','shortEditStatus','shortEditPublish','shortEditRetry','shortEditCancel'])assert.equal(communityPath('/account-number',{op}),'/mobile-community/account-number');
  assert.equal(communityPath('/account-number',{op:'paymentApprove'}),'/account-number');
});

test('lost local draft can recover only valid owner editor jobs',async()=>{const items=await listEditorJobs(async(path,payload)=>{assert.equal(communityPath(path,payload),'/mobile-community/account-number');assert.equal(payload.op,'shortEditList');return{items:[{id,state:'preview_ready',title:'old preview'},{id:'invalid',state:'processing'},{id,state:'ready'}]}});assert.equal(items.length,1);assert.equal(items[0].id,id);});
