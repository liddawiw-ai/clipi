import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {canEditPublishedVideo, safeMediaRevision, revisionQuery, validateEditSource, editorPosterUri, initialEditor, addEditorSource, EDIT_PART_SIZE} from '../short-editor-model.mjs';
import {editPublishedSource,uploadEditorDraft,publishEditor} from '../short-editor-client.mjs';
import {communityPath} from '../community-path.mjs';
const clip='7836c221-9483-4ca2-873c-0cc8f7802a93',job='f867ba8b-94a9-4f81-913a-7fdf8c802711',revision='a'.repeat(64);
const info={url:'/shorts/editor-source/'+clip+'?revision='+revision,revision,size:12,duration:2,title:'Episode',allowDownload:false};
test('only exact post owner can enter editor, no admin or photo override',()=>{
  assert.equal(canEditPublishedVideo({id:clip},'owner','owner'),true);
  for(const item of [{id:clip}, {id:clip,canDelete:true}])assert.equal(canEditPublishedVideo(item,'owner','admin'),false);
  assert.equal(canEditPublishedVideo({id:clip,photoCount:1},'owner','owner'),false);
  assert.equal(canEditPublishedVideo({id:clip},null,'owner'),false);
});
test('source path bound to exact authenticated clip/revision, rejecting arbitrary URLs and invalid size',async()=>{
  const request=async(path,payload)=>{assert.equal(communityPath(path,payload),'/mobile-community/account-number');assert.deepEqual(payload,{op:'shortEditSource',clip});return info;};
  assert.deepEqual(await editPublishedSource(request,clip),info);
  for(const invalid of [{...info,url:'https://evil.test'}, {...info,url:info.url+'&x=1'}, {...info,revision:'bad'}, {...info,size:0}])assert.throws(()=>validateEditSource(clip,invalid));
});
test('replacement upload immutable revision and final receipt same original id',async()=>{
  const d=addEditorSource({...initialEditor(),title:info.title,allowDownload:info.allowDownload,replace:{clip,revision}}, {kind:'video',uri:'file:///video.mp4',size:12,duration:2});
  const calls=[];
  const request=async(path,p)=>{calls.push(p);
    if(p.op==='shortEditBegin'){assert.equal(p.replaceClip,clip);assert.equal(p.replaceRevision,revision);assert.equal(p.title,'Episode');assert.equal(p.allowDownload,false);return{id:job,state:'uploading',partSize:EDIT_PART_SIZE};}
    if(p.op==='shortEditFinish')return{id:job,state:'processing'};
    if(p.op==='shortEditPublish'){if(calls.length===3)assert.equal(Object.hasOwn(p,'allowDownload'),false);return{id:job,clip:{id:clip},state:'ready'};}
  };
  const preview=await uploadEditorDraft({draft:d,request,id:job,profile:{},makePart:async()=>null,uploadPart:async()=>({partNumber:1,etag:'etag'}),removePart:async()=>{},saveReceipt:async()=>{}});
  assert.equal(preview.state,'processing');assert.equal(calls.some(p=>p.op==='shortEditPublish'),false);
  assert.equal((await publishEditor(request,job,clip)).clip.id,clip);
  await assert.rejects(()=>publishEditor(request,job));
});
test('new media and poster revision are cache-busted with same id, rejecting untrusted queries',()=>{
  assert.equal(safeMediaRevision(job),job);
  assert.equal(revisionQuery(job),'?v='+job);
  assert.equal(editorPosterUri('https://clipi.test',{id:clip,poster:'/shorts/media/'+clip+'?poster=1',mediaRevision:job}),'https://clipi.test/shorts/media/'+clip+'?poster=1&v='+job);
  assert.equal(revisionQuery('x&download=1'),'');
});
test('real owner menu and profile use same publication path, retain original metadata, and isolate draft',()=>{
  const home=fs.readFileSync('ShortVideoHome.js','utf8'),profile=fs.readFileSync('ProfileShorts.js','utf8'),editor=fs.readFileSync('AdvancedShortEditor.js','utf8'),files=fs.readFileSync('ShortEditorFiles.js','utf8');
  assert.match(home,/canEditVideo\?\[\{label:translate\('تعديل الفيديو'\)/);
  assert.match(home,/existingClip=\{editing.id\}/);
  assert.match(home,/op:'shortLookup',clip:id/);
  assert.match(home,/item.id===id\?\{...item,...clip\}:item/);
  assert.match(profile,/item.id===clip.id\?\{...item,...clip\}:item/);
  assert.match(editor,/replacementDraftKey\(uid,existingClip\)/);
  assert.match(editor,/disabled=\{!!existingClip\}.*checked:draft.allowDownload/);
  assert.match(editor,/shortEditCancel/);
  assert.match(files,/Authorization:'Bearer '\+token/);
  assert.match(files,/size!==info.size/);
});
