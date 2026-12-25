import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {notificationAccount, notificationSchema, enqueueLiveNotification} from './notification-center.mjs';
import {socialPushSchema,deliverSocialPush,piNotificationSettings} from './social-push.mjs';

const fixtures=[
 'CREATE TABLE pi_account_deletion(uid PRIMARY KEY)',
 'CREATE TABLE short_clip(id,owner,object_key)',
 'CREATE VIEW visible_short_clips AS SELECT * FROM short_clip WHERE object_key IS NOT NULL',
 'CREATE TABLE short_like(clip,uid, PRIMARY KEY(clip,uid))',
 'CREATE TABLE short_comment(clip,uid,nonce,body, PRIMARY KEY(uid,nonce))',
 'CREATE VIEW visible_short_comments AS SELECT rowid,* FROM short_comment',
 'CREATE TABLE short_comment_meta(uid,nonce,clip,parent)',
 'CREATE TABLE short_follow(viewer,owner,PRIMARY KEY(viewer,owner))',
 'CREATE VIEW visible_short_follow AS SELECT * FROM short_follow',
 'CREATE TABLE direct_block(uid,peer,blocked)',
 'CREATE TABLE direct_message(id,low,high,sender,text)',
 'CREATE TABLE paid_room_gift(sender,nonce,room,host,PRIMARY KEY(sender,nonce))',
 ...['phone_trial_gift','diamond_gift','support_gift'].map(x=>'CREATE TABLE '+x+'(sender,nonce,room,recipient)'),
 'CREATE TABLE broadcast_invite(room,recipient,sender,title,created,dismissed DEFAULT 0)',
 'CREATE TABLE moral_support_activity(uid,nonce,delta,room,recipient)',
 'CREATE TABLE live_event(id,owner,room)',
 'CREATE TABLE live_reminder(event,uid)',
 'CREATE TABLE room_host(room,uid)',
 'CREATE TABLE room_member(room,uid,seen)',
 'CREATE TABLE short_profile(uid,name)',
 'CREATE TABLE owner_admin_current(id,platform,section,enabled,archived,document)'
];
function setup(){
 const db=new DatabaseSync(':memory:');
 for(const sql of [...fixtures,...socialPushSchema,...notificationSchema])db.exec(sql);
 const q=(sql,...args)=>({
   run:()=>({meta:db.prepare(sql).run(...args)}),
   all:()=>({results:db.prepare(sql).all(...args)}),
   first:()=>db.prepare(sql).get(...args),
 });
 const batch={batch:async xs=>{db.exec('BEGIN');try{xs.forEach(x=>x.run());db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}};
 const act=(uid,op,rest={},edition=uid.startsWith('pi:')?'pi':'phone')=>notificationAccount(q,uid,edition,{op,...rest},(body,status=200)=>({body,status}),{locale:'en',db:batch});
 return {db,q,act};
}
test('persisted audience, all types, block and unfollow recheck, exact read and edition isolation',async()=>{
 const {db,q,act}=setup();
 db.exec("INSERT INTO short_clip VALUES ('x','pi:a','video'),('y','pi:b',NULL); INSERT INTO short_follow VALUES('pi:a','pi:b'),('pi:b','pi:a'); INSERT INTO short_like VALUES('x','pi:b'),('x','pi:a'),('x','native'); INSERT INTO short_comment VALUES('x','pi:c','p','secret-parent'); INSERT INTO short_comment_meta SELECT 'pi:b','b','x',rowid FROM short_comment WHERE nonce='p'; INSERT INTO short_comment VALUES('x','pi:b','b','secret-reply'); INSERT INTO direct_message VALUES('1','pi:a','pi:b','pi:b','PRIVATE'); UPDATE short_clip SET object_key='video' WHERE id='y'; INSERT INTO paid_room_gift VALUES('pi:b','g','room','pi:a'); INSERT OR IGNORE INTO paid_room_gift VALUES('pi:b','g','room','pi:a'); INSERT INTO paid_room_gift VALUES('pi:b','g2','short/x',''); INSERT INTO broadcast_invite(room,recipient,sender,created) VALUES('room','pi:a','pi:b',unixepoch()); INSERT INTO live_event VALUES('event','pi:b',''); INSERT INTO live_reminder VALUES('event','pi:a'); UPDATE live_event SET room='room' WHERE id='event';");
 await enqueueLiveNotification(q,'live','pi:b','audio');
 const {body}=await act('pi:a','notificationList');
 assert.deepEqual(new Set(body.items.map(i=>i.kind)),new Set(['like','comment','message','video','gift','invite','event','audioLive','follow']));
 assert.equal(body.items.filter(i=>i.kind==='gift').length,1);
 assert.equal(body.items.filter(i=>i.kind==='like').length,2);
 db.exec("DELETE FROM short_like WHERE uid='native'; INSERT INTO short_like VALUES('x','native')");
 assert.equal((await act('pi:a','notificationList')).body.items.filter(i=>i.kind==='like').length,2);
 assert.equal(body.items.some(i=>/PRIVATE|secret/.test(i.body)),false);
 assert.equal((await act('pi:c','notificationList')).body.items.filter(i=>i.kind==='comment').length,1);
 assert.equal((await act('pi:a','notificationList',{},'phone')).status,403);
 await act('pi:c','notificationRead',{id:body.items[0].id});
 assert.equal((await act('pi:a','notificationList')).body.unread,body.unread);
 await act('pi:a','notificationReadAll');
 assert.equal((await act('pi:a','notificationList')).body.unread,0);
 db.exec("DELETE FROM short_follow WHERE viewer='pi:a'; INSERT INTO direct_block VALUES('pi:a','pi:b',1);");
 assert.deepEqual(new Set((await act('pi:a','notificationList')).body.items.map(i=>i.kind)),new Set(['like','comment']));
 db.exec(`INSERT INTO pi_account_deletion VALUES('pi:c')`);
 assert.deepEqual((await act('pi:a','notificationList')).body.items.map(i=>i.kind),['like']);
});
test('settings, stable pagination, and scoped existing founder announcements',async()=>{
 const {db,q,act}=setup();
 assert.equal((await act('pi:a','notificationSettings',{settings:{nonsense:false}})).status,400);
 await act('pi:a','notificationSettings',{settings:{messages:false}});
 db.exec("INSERT INTO direct_message VALUES('1','pi:a','pi:b','pi:b','secret')");
 assert.equal((await act('pi:a','notificationList')).body.unread,0);
 q("INSERT INTO owner_admin_current VALUES('n','pi','notifications',1,0,?)",JSON.stringify({recipient:'pi:a',nameEn:'Announcement',bodyEn:'Update',sendAt:Date.now()-1000})).run();
 for(let i=0;i<33;i++)q("INSERT INTO clipi_notification(id,uid,actor,kind,target,created) VALUES(?, 'pi:a','pi:c','follow','pi:c',unixepoch())",'x'+i).run();
 assert.equal((await act('pi:b','notificationList')).body.unread,0);
 const first=(await act('pi:a','notificationList')).body;
 const next=(await act('pi:a','notificationList',{cursor:first.nextCursor})).body;
 assert.equal(first.items.length,30);assert.equal(next.items.length,4);
 assert.equal(new Set([...first.items,...next.items].map(i=>i.id)).size,34);
 assert.equal(next.items.find(i=>i.id==='founder:n').title,'Announcement');
 await act('pi:a','notificationRead',{id:'founder:n'});
 assert.equal((await act('pi:a','notificationList')).body.unread,33);
});
test('mock provider: consent verified, caps, terminal omitted, Expo privacy and preference opt-out',async()=>{
 const {db,q,act}=setup();
 const json=(body,status=200)=>({body,status});
 const env={PI_NETWORK_API_KEY:'mock-only'};
 const enable=(uid,consent)=>piNotificationSettings(q,uid,{op:'piNotificationEnable',accessToken:'mock',locale:'en'},env,json,async()=>Response.json({uid:uid.slice(3),credentials:{scopes:consent?['in_app_notifications']:[]}}));
 assert.equal((await enable('pi:denied',false)).status,403);
 for(let i=0;i<22;i++){
  db.prepare('INSERT INTO short_follow VALUES(?,?),(?,?)').run('pi:r'+i,'pi:s','pi:s','pi:r'+i);
  await enable('pi:r'+i,true);
  db.prepare('INSERT INTO direct_message VALUES(?,?,?,?,?)').run('p'+i,'pi:r'+i,'pi:s','pi:s','secret payload');
 }
 // Reusing the same stable delivery id is idempotent, including provider omission.
 for(let i=0;i<48;i++)q("INSERT INTO clipi_pi_notify_budget VALUES('pi:r0',unixepoch(),?)",'prior'+i).run();
 db.exec("INSERT INTO short_follow VALUES('native','android-sender'),('android-sender','native')");
 q("INSERT INTO social_push_device VALUES('ExpoPushToken[abcdefgh]','native','en',unixepoch())").run();
 db.exec("INSERT INTO direct_message VALUES('a','native','android-sender','android-sender','private words')");
 await act('pi:r20','notificationSettings',{settings:{messages:false}});
 const calls=[];
 const transport=async(url,{body})=>{
  calls.push([url,JSON.parse(body)]);
  if(url.endsWith('/notify')){
    const {notifications}=JSON.parse(body);
    return Response.json({success:true,delivered_notifications:notifications.slice(1).map((notice,i)=>({...notice,id:'provider'+i}))});
  }
  if(url.endsWith('/send'))return Response.json({data:[{status:'ok',id:'exp-ticket'}]});
  throw Error('Unexpected mock request');
 };
 await deliverSocialPush(q,env,transport);
 const pi=calls.find(([url])=>url.endsWith('/notify'))[1].notifications;
 assert.equal(pi.length,19);
 assert.equal(pi.some(n=>['r0','r20','r21'].includes(n.user_uid)),false);
 assert.equal(q('SELECT count(*) c FROM clipi_pi_notify_admission').first().c,20);
 assert.equal(q("SELECT count(*) c FROM social_push_delivery WHERE token LIKE 'pi-notify:%' AND sent=-1").first().c,1);
 const android=calls.find(([url])=>url.endsWith('/send'))[1][0];
 assert.equal(android.body,'Open Clipi to read it.');
 assert.equal(JSON.stringify(calls).includes('private words'),false);
 assert.equal(JSON.stringify(calls).includes('secret payload'),false);
 await deliverSocialPush(q,env,transport);
 assert.equal(calls.length,2);
});

test('official founder notification opens the authenticated notification center',async()=>{
 const {q}=setup();
 const env={PI_NETWORK_API_KEY:'mock-only'};
 await piNotificationSettings(q,'pi:reader',{op:'piNotificationEnable',accessToken:'mock',locale:'en'},env,
  (body,status=200)=>({body,status}),async()=>Response.json({uid:'reader',credentials:{scopes:['in_app_notifications']}}));
 q("INSERT INTO owner_admin_current VALUES('notice','pi','notifications',1,0,?)",JSON.stringify({recipient:'pi:reader',nameEn:'Notice',bodyEn:'Update',nameAr:'إعلان',bodyAr:'تحديث',sendAt:Date.now()-1000})).run();
 q("INSERT INTO social_push_delivery(event,token,recipient,actor,kind,target,created) VALUES('founder-notice','pi-notify:pi:reader','pi:reader','pi:founder','ownerNotice','notice',unixepoch())").run();
 const received=[];
 await deliverSocialPush(q,env,async(url,{body})=>{
  assert.ok(url.endsWith('/notify'));
  const {notifications}=JSON.parse(body);received.push(...notifications);
  return Response.json({success:true,delivered_notifications:notifications.map(n=>({...n,id:'provider-id'}))});
 });
 assert.equal(received.length,1);
 assert.equal(received[0].subroute,'/room?open=notifications&notification=founder%3Anotice');
});
