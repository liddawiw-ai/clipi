import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {downloadAllowed,canChangeDownloadPolicy,downloadPolicyPayload,confirmDownloadPolicy,shortDownloadUrl,applyDraftDownloadPolicy} from '../short-download-policy.mjs';

test('legacy, enabled, locked and photo clips; authoritative fresh policy can unlock stale feed state',()=>{
  assert.equal(downloadAllowed({},null),true);
  assert.equal(downloadAllowed({allowDownload:true},null),true);
  assert.equal(downloadAllowed({allowDownload:false},{}),false);
  assert.equal(downloadAllowed({allowDownload:false},{allowDownload:true}),true);
  assert.equal(downloadAllowed({allowDownload:true},{allowDownload:false}),false);
  assert.equal(downloadAllowed({photoCount:3,allowDownload:false},null),true);
});
test('only authenticated exact clip owner can change video download policy; no photo or moderator override',()=>{
  assert.equal(canChangeDownloadPolicy({},'author','author'),true);
  assert.equal(canChangeDownloadPolicy({},'author','moderator'),false);
  assert.equal(canChangeDownloadPolicy({},'author',null),false);
  assert.equal(canChangeDownloadPolicy({photoCount:1},'author','author'),false);
});
test('request contract and rejection if backend does not confirm actual policy',()=>{
  assert.deepEqual(downloadPolicyPayload(false),{allowDownload:false});
  assert.deepEqual(downloadPolicyPayload(true),{allowDownload:true});
  assert.equal(confirmDownloadPolicy({allowDownload:false},false),false);
  assert.throws(()=>confirmDownloadPolicy({allowDownload:true},false));
  assert.throws(()=>confirmDownloadPolicy({},false));
  assert.throws(()=>confirmDownloadPolicy(null,true));
});
test('official protected video URL is server-enforced; source routes remain separate',()=>{
  assert.equal(shortDownloadUrl('https://host/','clip/a'),'https://host/shorts/media/clip%2Fa?download=1');
  const home=readFileSync('ShortVideoHome.js','utf8'),media=readFileSync('ShortMedia.js','utf8'),composer=readFileSync('PostComposer.js','utf8');
  assert.match(home,/allowDownload&&<Button label=.appText\(isPhotoPost\?"تنزيل الصورة":"تنزيل الفيديو"\)/);
  assert.match(home,/if\(!allowDownload\)return;[\s\S]*?shortDownloadUrl\(endpoint,item.id\)/);
  assert.match(home,/if\(!canEditDownloadPolicy\|\|!sameReactionAccount\(\)\|\|policyLock.current\)return/);
  assert.match(home,/confirmDownloadPolicy\(result,wanted\);[\s\S]*?alive.current&&sameReactionAccount\(\)/);
  assert.match(media,/res.status===403/);
  assert.match(composer,/if\(saved\)[\s\S]*?setAllowDownload\(false\)/);
  assert.match(composer,/!photos\?\{allowDownload:allowDownload===true\}:\{\}/);
  assert.match(composer,/accessibilityRole="switch"/);
});

test('draft policy requires literal fresh opt-in; published conflict is read-only reconciliation',async()=>{
 const calls=[];const request=async(path,p)=>{calls.push(p);return {allowDownload:p.allowDownload};};
 for(const value of [undefined,false,true,'true'])await applyDraftDownloadPolicy(request,'clip',value);
 assert.deepEqual(calls.map(c=>c.allowDownload),[false,false,true,false]);
 assert(calls.every(c=>c.op==='shortDraftDownloadPolicy'&&c.clip==='clip'));
 const conflict=async(path,p)=>{if(p.op==='shortDraftDownloadPolicy')throw Object.assign(Error('already public'),{status:409});return {published:true};};
 assert.deepEqual(await applyDraftDownloadPolicy(conflict,'clip',false),{alreadyPublished:true});
 await assert.rejects(()=>applyDraftDownloadPolicy(async(path,p)=>{if(p.op==='shortDraftDownloadPolicy')throw Object.assign(Error('conflict'),{status:409});return {published:false};},'clip',false));
});
