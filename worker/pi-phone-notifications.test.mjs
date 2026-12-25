import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {roomStore} from './room-controls.mjs';
import {communityPath} from './community-path.mjs';
import {piPhoneAccount,deliverPiPhoneNotifications} from './pi-phone-notifications.mjs';
import {registerSocialPush,deliverSocialPush,piNotificationSettings,enqueueLivePush} from './social-push.mjs';
import {notificationAccount} from './notification-center.mjs';
const json=(body,status=200)=>({body,status});
const A='phoneA',B='phoneB',P='pi:a',Q='pi:b',R='pi:c';
const token='ExpoPushToken[abcdefgh12345]',other='ExponentPushToken[zzzzzzzzzzzz]';

async function setup(){
  const db=new DatabaseSync(':memory:');
  const mock={prepare(statement){return {bind:(...args)=>({
    all:()=>({results:db.prepare(statement).all(...args)}),
    first:()=>db.prepare(statement).get(...args),
    run:()=>({meta:db.prepare(statement).run(...args)}),
  })}},batch(statements){db.exec('BEGIN');try{for(const s of statements)s.bind().run();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}};
  const q=await roomStore(mock);
  const act=(uid,op,data={},edition=uid.startsWith('pi:')?'pi':'phone')=>piPhoneAccount(q,uid,edition,{op,...data},json);
  const enroll=(uid=A,tok=token,op='pushRegister')=>registerSocialPush(q,uid,{op,token:tok,locale:'en'},json);
  const pair=async(pi=P,phone=A,tok=token)=>{
    await enroll(phone,tok);
    const start=await act(phone,'phonePiCode',{token:tok,consent:true});
    assert.equal(start.status,200,JSON.stringify(start));
    const done=await act(pi,'piPhonePair',{code:start.body.code,consent:true});
    assert.equal(done.status,200,JSON.stringify(done));
    return start.body.code;
  };
  const feed=(uid,actor,id)=>db.prepare('INSERT INTO clipi_notification(id,uid,actor,kind,target,created) VALUES(?,?,?,?,?,unixepoch())').run(id,uid,actor,'follow',actor);
  const receive=[];const transport=async(url,req)=>{
    assert.ok(url.startsWith('https://exp.host/--/api/v2/push/'));
    const data=JSON.parse(req.body);if(url.endsWith('/getReceipts'))return Response.json({data:Object.fromEntries(data.ids.map(id=>[id,{status:'ok'}]))});
    receive.push(...data);return Response.json({data:data.map(()=>({status:'ok'}))});
  };
  return {db,q,act,enroll,pair,feed,receive,transport};
}

test('pairing routes authenticate correct edition and registered Android device with explicit dual consent',async()=>{
  const {db,q,act,enroll}=await setup();
  for(const op of ['phonePiStatus','phonePiCode','phonePiRevoke'])
    assert.equal(communityPath('/account-number',{op}),'/mobile-community/account-number');
  assert.equal(communityPath('/account-number',{op:'piPhonePair'}),'/account-number');
  assert.equal((await act(A,'phonePiCode',{token,consent:true})).status,403);
  await enroll();
  assert.equal((await act(B,'phonePiCode',{token,consent:true})).status,403);
  assert.equal((await act(P,'phonePiCode',{token,consent:true})).status,403);
  assert.equal((await act(A,'piPhonePair',{code:'A'.repeat(20),consent:true})).status,403);
  assert.equal((await act(A,'phonePiCode',{token})).status,400);
  const {body:{code}}=await act(A,'phonePiCode',{token,consent:true});
  assert.match(code,/^[A-F0-9]{20}$/);
  const row=db.prepare('SELECT * FROM pi_phone_challenge').get();
  assert.equal(row.phone_uid,A);assert.notEqual(row.code_hash,code);assert.equal(row.code_hash.length,64);
  assert.equal((await act(P,'piPhonePair',{code,consent:false})).status,400);
  assert.deepEqual((await act(P,'piPhoneStatus')).body,{enabled:false});
  assert.deepEqual((await act(P,'piPhonePair',{code:code.match(/.{4}/g).join('-'),consent:true})).body,{enabled:true});
  assert.deepEqual((await act(A,'phonePiStatus',{token})).body,{enabled:true});
  assert.deepEqual((await act(Q,'piPhoneStatus')).body,{enabled:false});
  assert.equal((await act(B,'phonePiStatus',{token})).status,403);
  assert.equal((await act(Q,'piPhonePair',{code,consent:true})).status,409);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM pi_phone_challenge').get().n,0);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM pi_phone_link').get().n,1);
  assert.equal((await act(A,'phonePiCode',{token,consent:true})).status,409);
  await act(P,'piPhoneRevoke');
  assert.equal((await act(Q,'piPhonePair',{code,consent:true})).status,409,'revocation must not revive consumed code');
  const fresh=(await act(A,'phonePiCode',{token,consent:true})).body.code;
  assert.notEqual(fresh,code);
  await q('UPDATE pi_phone_challenge SET expires=unixepoch()').run();
  assert.equal((await act(Q,'piPhonePair',{code:fresh,consent:true})).status,409);
  db.close();
});

test('account and device isolation, event delivery without Pi IDs/content, duplicates, preferences and revocation',async()=>{
  const {db,q,pair,feed,receive,transport,act,enroll}=await setup();
  feed(P,Q,'pre-pair-event');
  await pair();
  await enroll(B,other);
  feed(Q,R,'unpaired-event');
  db.exec("INSERT INTO short_follow VALUES('pi:a','pi:b'),('pi:b','pi:a')");
  db.exec("INSERT INTO short_clip VALUES('video','pi:a','Demo','cloud/video')");
  db.exec("INSERT INTO short_like VALUES('video','pi:b')");
  db.exec("INSERT INTO short_comment VALUES('video','pi:b','nonce','secret-comment')");
  db.exec("INSERT INTO direct_message(low,high,sender,nonce,body,created) VALUES('pi:a','pi:b','pi:b','nonce','SECRET MESSAGE',unixepoch())");
  db.exec("INSERT INTO room_host VALUES('room','pi:b')");
  db.exec("INSERT INTO room_member(room,uid,seen) VALUES('room','pi:b',unixepoch())");
  await enqueueLivePush(q,'room',Q,'audio');
  await deliverPiPhoneNotifications(q,{},transport);
  assert.ok(receive.length>=5,JSON.stringify(receive));
  for(const row of receive){
    assert.equal(row.to,token);assert.deepEqual(row.data,{kind:'piRelay',recipient:A});
    assert.doesNotMatch(JSON.stringify(row),/pi:[abc]|SECRET MESSAGE|secret-comment|pre-pair-event|unpaired-event/);
  }
  const first=receive.length;
  await deliverPiPhoneNotifications(q,{},transport);assert.equal(receive.length,first);
  await q("INSERT INTO clipi_notification_pref VALUES(?, 'follows', 0)",P).run();
  feed(P,R,'optout-pi');
  await deliverPiPhoneNotifications(q,{},transport);assert.equal(receive.length,first);
  await q("DELETE FROM clipi_notification_pref WHERE uid=?",P).run();
  await q("INSERT INTO clipi_notification_pref VALUES(?, 'follows', 0)",A).run();
  feed(P,R,'optout-phone');
  await deliverPiPhoneNotifications(q,{},transport);assert.equal(receive.length,first);
  await q('DELETE FROM clipi_notification_pref WHERE uid=?',A).run();
  await q('INSERT INTO direct_block VALUES(?,?,1)',P,R).run();
  feed(P,R,'blocked');
  await q('DELETE FROM pi_phone_delivery WHERE event IN (?,?)','optout-pi','optout-phone').run();
  await deliverPiPhoneNotifications(q,{},transport);assert.equal(receive.length,first);
  feed(P,Q,'before-revoke');
  assert.equal((await act(A,'phonePiRevoke',{token})).body.enabled,false);
  await deliverPiPhoneNotifications(q,{},transport);assert.equal(receive.length,first);
  assert.equal((await q('SELECT count(*) n FROM pi_phone_delivery').first()).n,0);
  db.close();
});

test('logout, account reassignment, expiry, account deletion invalidate pending and active pairing',async()=>{
  const {db,q,act,enroll,pair,feed,receive,transport}=await setup();
  await pair();feed(P,Q,'queued');
  await enroll(B,token); // device ownership transfer
  assert.equal((await act(P,'piPhoneStatus')).body.enabled,false);
  assert.equal((await act(B,'phonePiStatus',{token})).body.enabled,false);
  await deliverPiPhoneNotifications(q,{},transport);assert.equal(receive.length,0);
  const pending=(await act(B,'phonePiCode',{token,consent:true})).body.code;
  await enroll(B,token,'pushUnregister');
  assert.equal((await act(P,'piPhonePair',{code:pending,consent:true})).status,409);
  await pair();
  feed(P,Q,'logout-queued');
  await enroll(A,token,'pushUnregister');
  assert.equal((await act(P,'piPhoneStatus')).body.enabled,false);
  await deliverPiPhoneNotifications(q,{},transport);assert.equal(receive.length,0);
  await pair(); feed(P,Q,'delete-queued');
  await q("INSERT INTO pi_account_deletion(uid,actor,token,number,reason) VALUES(?,?,?,?,?)",P,'owner','id','123','test').run();
  assert.equal((await act(P,'piPhoneStatus')).body.enabled,false);
  assert.equal((await act(A,'phonePiStatus',{token})).body.enabled,false);
  await deliverPiPhoneNotifications(q,{},transport);assert.equal(receive.length,0);
  db.close();
});

test('legacy Pi provider disabled; native regular notifications retain normal destinations',async()=>{
  const {db,q,enroll,receive,transport}=await setup();
  await enroll();
  await q("INSERT INTO social_push_device VALUES('pi-notify:pi:a','pi:a','en',unixepoch())").run();
  assert.equal((await piNotificationSettings(q,P,{op:'piNotificationEnable'},{},json)).status,410);
  // Even retained old platform rows cannot reach Pi's provider.
  await q("INSERT INTO social_push_device VALUES('pi-notify:pi:b','pi:b','en',unixepoch())").run();
  db.exec("INSERT INTO short_follow VALUES('phoneA','sender'),('sender','phoneA'),('pi:b','pi:c'),('pi:c','pi:b')");
  db.exec("INSERT INTO direct_message(low,high,sender,nonce,body,created) VALUES('phoneA','sender','sender','nonce','private phone text',unixepoch())");
  db.exec("INSERT INTO direct_message(low,high,sender,nonce,body,created) VALUES('pi:b','pi:c','pi:c','nonce','private Pi text',unixepoch())");
  await deliverSocialPush(q,{PI_NETWORK_API_KEY:'test-only'},transport);
  assert.equal(receive.filter(row=>row.data.kind==='message').length,1);
  assert.equal(receive.find(row=>row.data.kind==='message').data.target,'sender');
  assert.equal(receive.some(row=>row.to.startsWith('pi-notify:')),false);
  assert.equal((await q("SELECT COUNT(*) n FROM social_push_device WHERE token LIKE 'pi-notify:%'").first()).n,0);
  db.close();
});

test('scoped founder notices use generic source and provider receipt can revoke unregistered device',async()=>{
  const {db,q,pair,receive,act}=await setup();await pair();
  const insert=(id,platform,recipient,stamp)=>q(`INSERT INTO owner_admin_revision(id,section,platform,revision,enabled,archived,document,actor,changed_at,operation,position)
    VALUES(?,'notifications',?,1,1,0,?,'founder',unixepoch(),'add',0)`,id,platform,JSON.stringify({recipient,sendAt:stamp,nameEn:'PRIVATE OWNER',bodyEn:'PRIVATE OWNER BODY'})).run();
  // The actual owner schema is verified by roomStore; use real field names below if changed.
  await q('UPDATE pi_phone_link SET consented_ms=consented_ms-2000').run();
  const stamp=Math.floor(Date.now()/1000)*1000;
  await insert('right','pi',P,stamp);
  await insert('wrong','phone',P,stamp);await insert('other','pi',Q,stamp);
  await deliverPiPhoneNotifications(q,{},async(url,{body})=>{
    const data=JSON.parse(body);
    if(url.endsWith('/getReceipts'))return Response.json({data:{ticket:{status:'error',details:{error:'DeviceNotRegistered'}}}});
    receive.push(...data);
    return Response.json({data:data.map(()=>({status:'ok',id:'ticket'}))});
  });
  assert.equal(receive.length,1);assert.doesNotMatch(JSON.stringify(receive),/PRIVATE OWNER/);
  await q("UPDATE pi_phone_delivery SET next=0 WHERE ticket='ticket'").run();
  await deliverPiPhoneNotifications(q,{},async(url)=>{assert.ok(url.endsWith('/getReceipts'));return Response.json({data:{ticket:{status:'error',details:{error:'DeviceNotRegistered'}}}});});
  assert.equal((await act(P,'piPhoneStatus')).body.enabled,false);
  db.close();
});
