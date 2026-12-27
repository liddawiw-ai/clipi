import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {initialEditor} from '../short-editor-model.mjs';import {publishEditor} from '../short-editor-client.mjs';import {communityPath} from '../community-path.mjs';
test('new normal and complete editor default unchecked; restored draft resets without altering terms or published replacement',()=>{
 const composer=fs.readFileSync('PostComposer.js','utf8'),editor=fs.readFileSync('AdvancedShortEditor.js','utf8');
 assert.equal(initialEditor().allowDownload,false);
 assert.match(composer,/\[allowDownload,setAllowDownload\]=useState\(false\)/);
 assert.match(composer,/if\(saved\)[\s\S]*?setAllowDownload\(false\)[\s\S]*?setAccepted\(!!saved.accepted\)/);
 assert.match(composer,/function selectMedia[\s\S]*?setAllowDownload\(false\)/);
 assert.match(composer,/onRestore=\{\(\)=>\{setAllowDownload\(false\);setStudio\(false\)/);
 assert.match(composer,/applyDraftDownloadPolicy\(request,job.current,allowDownload\)/);
 assert.match(composer,/if\(!accepted\)/);
 assert.match(editor,/const fresh=existingClip\?restored:\{\.\.\.restored,allowDownload:false\}/);
 assert.match(editor,/allowDownload:info.allowDownload/);
 assert.match(editor,/setRecoveryAllow\(false\)/);
 assert.match(editor,/preview_ready'&&!!preview&&!existingClip&&<Pressable accessibilityRole="switch"/);
 assert.match(editor,/if\(!accepted\)/);
 assert.equal(communityPath('/account-number',{op:'shortDraftDownloadPolicy'}),'/mobile-community/account-number');
});
test('actual final editor publication transport sends only explicit true for new video and never overrides replacement',async()=>{
 const calls=[],id='job',clip='existing';
 const request=async(path,p)=>{calls.push(p);return {id,clip:{id:calls.length===4?clip:id},state:'ready'};};
 await publishEditor(request,id);
 await publishEditor(request,id,null,'true');
 await publishEditor(request,id,null,true);
 await publishEditor(request,id,clip,true);
 assert.deepEqual(calls,[{op:'shortEditPublish',id,allowDownload:false},{op:'shortEditPublish',id,allowDownload:false},{op:'shortEditPublish',id,allowDownload:true},{op:'shortEditPublish',id}]);
});
