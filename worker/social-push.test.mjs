import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {communityPath} from './community-path.mjs';
import {roomStore} from './room-controls.mjs';
import {deliverSocialPush,enqueueLivePush,piNotificationSettings,registerSocialPush} from './social-push.mjs';

async function store(){
  const sql=new DatabaseSync(':memory:');
  const q=await roomStore({
    prepare(statement){
      return {bind:(...args)=>({
        all:()=>({results:sql.prepare(statement).all(...args)}),
        first:()=>sql.prepare(statement).get(...args),
        run:()=>({meta:sql.prepare(statement).run(...args)}),
      })};
    },
    batch(statements){for(const statement of statements)statement.bind().run();},
  });
  return {q,sql};
}
const json=(body,status=200)=>({body,status});

test('social push targets only the relevant active devices, deduplicates events and removes expired devices',async()=>{
  for(const op of ['pushRegister','pushUnregister'])
    assert.equal(communityPath('/account-number',{op}),'/mobile-community/account-number');
  const {q,sql}=await store();
  const register=(uid,locale)=>registerSocialPush(q,uid,{op:'pushRegister',token:'ExpoPushToken['+uid.padEnd(12,'X')+']',locale},json);
  for(const uid of ['host','follower','friend','blocked','other'])await register(uid,uid==='host'?'ar':'en');
  await q("INSERT INTO short_profile VALUES('host','Clipi Host',''),('friend','Clipi Friend','')").run();
  await q("INSERT INTO direct_block VALUES('host','blocked',1)").run();
  await q("INSERT INTO short_follow VALUES('follower','host'),('friend','host'),('host','friend'),('blocked','host')").run();
  await q("INSERT INTO short_clip VALUES('video','host','Demo',NULL),('photo','host','Photo',NULL)").run();
  await q("UPDATE short_clip SET object_key=CASE id WHEN 'video' THEN 'cloud/video' ELSE 'photos/photo/key' END").run();
  await q("INSERT OR IGNORE INTO short_like VALUES('video','friend'),('video','friend'),('video','host')").run();
  await q("INSERT INTO short_comment VALUES('video','friend','nonce','comment')").run();
  await q("INSERT INTO direct_message(low,high,sender,nonce,body,created) VALUES('friend','host','friend','nonce','private text',unixepoch())").run();
  await q("INSERT INTO room_host VALUES('audio','host'),('videoRoom','host')").run();
  await q("INSERT INTO room_member(room,uid,seen) VALUES('audio','host',unixepoch()),('videoRoom','host',unixepoch())").run();
  await enqueueLivePush(q,'audio','host','audio');
  await enqueueLivePush(q,'audio','host','audio');
  await enqueueLivePush(q,'videoRoom','host','video');
  const sent=[];
  const send=async(url,request)=>{
    if(url.endsWith('/getReceipts')){
      assert.deepEqual(JSON.parse(request.body).ids,['ticket-0']);
      return Response.json({data:{'ticket-0':{status:'error',details:{error:'DeviceNotRegistered'}}}});
    }
    const rows=JSON.parse(request.body);
    sent.push(...rows);
    return Response.json({data:rows.map((_,i)=>({status:'ok',...(i===0?{id:'ticket-0'}:{})}))});
  };
  await deliverSocialPush(q,{},send);
  const matching=(kind,uid)=>sent.filter(row=>row.data.kind===kind&&row.data.recipient===uid);
  assert.equal(matching('like','host').length,1);
  assert.equal(matching('comment','host').length,1);
  assert.equal(matching('message','host').length,1);
  assert.equal(matching('follow','host').length,2);
  for(const kind of ['video','audioLive','videoLive']){
    assert.equal(matching(kind,'follower').length,1);
    assert.equal(matching(kind,'friend').length,1);
  }
  assert.equal(sent.length,12);
  assert.equal(sent.some(row=>row.body.includes('private text')),false);
  assert.equal(sent.some(row=>row.data.recipient==='blocked'||row.data.recipient==='other'),false);
  const used=await q("SELECT token FROM social_push_delivery WHERE ticket='ticket-0'").first();
  await q("UPDATE social_push_delivery SET next=0 WHERE ticket IS NOT NULL").run();
  await deliverSocialPush(q,{},send);
  assert.equal(await q('SELECT token FROM social_push_device WHERE token=?',used.token).first(),undefined);
  assert.equal(sent.length,12);
  sql.close();
});

test('Pi requires consent for the same account and delivers without exposing private messages',async()=>{
  const {q,sql}=await store();
  const uid='pi:recipient';
  const env={PI_NETWORK_API_KEY:'test-key'};
  const settings=(op,send)=>piNotificationSettings(q,uid,{op,accessToken:'consent',locale:'ar'},env,json,send);
  const verify=(uid,scopes)=>async(url,{headers})=>{
    assert.equal(url,'https://api.minepi.com/v2/me');
    assert.equal(headers.Authorization,'Bearer consent');
    return Response.json({uid,credentials:{scopes}});
  };
  assert.equal((await settings('piNotificationEnable',verify('someone-else',['in_app_notifications']))).status,403);
  assert.equal((await settings('piNotificationEnable',verify('recipient',['username']))).status,403);
  assert.deepEqual((await settings('piNotificationStatus')).body,{enabled:false});
  assert.deepEqual((await settings('piNotificationEnable',verify('recipient',['in_app_notifications']))).body,{enabled:true});
  await q("INSERT INTO short_follow(viewer,owner) VALUES('pi:actor','pi:recipient'),('pi:recipient','pi:actor')").run();
  await q("DELETE FROM social_push_delivery WHERE kind='follow'").run();
  await q("INSERT INTO direct_message(low,high,sender,nonce,body,created) VALUES('pi:actor','pi:recipient','pi:actor','nonce','private text',unixepoch())").run();
  const sent=[];
  await deliverSocialPush(q,env,async(url,request)=>{
    assert.equal(url,'https://api.minepi.com/v2/in_app_notifications/notify');
    assert.equal(request.headers.Authorization,'Key test-key');
    sent.push(...JSON.parse(request.body).notifications);
    return Response.json({success:true,delivered_notifications:sent.map((n,i)=>({...n,id:'mock-'+i}))},{status:201});
  });
  assert.equal(sent.length,1);
  assert.equal(sent[0].user_uid,'recipient');
  assert.equal(sent[0].subroute,'/?notice=message&target=pi%3Aactor');
  assert.equal(sent[0].body.includes('private text'),false);
  await settings('piNotificationDisable');
  assert.deepEqual((await settings('piNotificationStatus')).body,{enabled:false});
  sql.close();
});
