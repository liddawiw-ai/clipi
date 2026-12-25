import {test} from 'node:test';
import assert from 'node:assert/strict';
import {notificationDestination,notificationLink,mergeNoticeItems,noticeKinds,noticeCategories} from '../notification-targets.mjs';

test('only valid internal notification kinds and validated identifiers become destinations',()=>{
 const target='1234abcd-1234-4321-ab12-123456789abc';
 const cases={like:['video',true],comment:['video',true],video:['video',false],follow:['profile'],message:['message'],audioLive:['room'],videoLive:['room'],gift:['room'],invite:['room'],event:['event']};
 for(const kind of noticeKinds){
  const [page,comments]=cases[kind];assert.deepEqual(notificationDestination({kind,target}),{page,id:target,...(comments===undefined?{}:{comments}),...(kind==='like'?{tab:'comments'}:{})});
 }
 for(const bad of ['https://evil.example/','javascript:alert(1)','../private','a/b','a?b','<img>','',null,{}]){
  assert.equal(notificationDestination({kind:'video',target:bad}),null);
 }
 assert.equal(notificationDestination({kind:'arbitrary',target}),null);
 assert.equal(notificationDestination({kind:'like',target,reaction:'love'}).tab,'love');
 assert.equal(notificationDestination({kind:'like',target,reaction:'<img>'}).tab,'comments');
 assert.equal(notificationDestination({id:'founder:notice',kind:'event',target:'notice'}),null);
 assert.equal(noticeCategories.length,9);
});
test('notification links accept only center route and opaque notice id, not arbitrary redirect',()=>{
 const id=JSON.stringify(['like','clip-id','pi:sender']);
 assert.equal(notificationLink({href:'https://clipi5129.pinet.com/room?open=notifications&notification='+encodeURIComponent(id)}).id,id);
 assert.equal(notificationLink({href:'https://clipi5129.pinet.com/room?open=notifications&notification='+encodeURIComponent('bad\n')}).id,null);
 assert.equal(notificationLink({href:'https://clipi5129.pinet.com/other?open=notifications'}),null);
 assert.equal(notificationLink({href:'https://clipi5129.pinet.com/room?open=wallet'}),null);
 assert.deepEqual(mergeNoticeItems([{id,created:2,read:false}],[{id,created:2,read:true},{id:'founder:new',created:3}]).map(x=>[x.id,x.read]),[['founder:new',undefined],[id,true]]);
});
