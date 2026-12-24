import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {parseChatPhoto,maxChatPhotoBytes,upgradeChatPhotos} from './chat-photos.mjs';
import {directMessages} from './direct-messages.mjs';
import {roomStore,roomControls} from './room-controls.mjs';
import {communityPath} from './community-path.mjs';
const jpeg='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAAMABgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDAh03/AGavw6b0+WteGCP0q/DBH6Vy1MVI83BY2WhkQ6b/ALNFdNDBHxxRXDLFSufWUcbLkP/Z';
const prefix='data:image/jpeg;base64,';
const encoded=bytes=>prefix+Buffer.from(bytes).toString('base64');
const json=(body,status=200)=>({status,...body});

function fixture(t){
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  const db={prepare(query){return {query,bind(...args){return {
    query,
    run:()=>({meta:sql.prepare(query).run(...args)}),
    all:()=>({results:sql.prepare(query).all(...args)}),
    first:()=>sql.prepare(query).get(...args)
  }}}},async batch(statements){
    sql.exec('SAVEPOINT photo_batch');
    try{
      const results=statements.map(s=>!s.run?sql.exec(s.query):/RETURNING/i.test(s.query)?s.all():s.run());
      sql.exec('RELEASE photo_batch');return results;
    }catch(error){sql.exec('ROLLBACK TO photo_batch; RELEASE photo_batch');throw error;}
  }};
  const objects=new Map();
  const CLIP_MEDIA={getByName(key){
    assert.match(key,/^chat-photo\/[a-f0-9-]{36}$/);
    return {async fetch(path,options={}){
      if(options.method==='PUT'){assert.match(path,/\/photo$/);objects.set(key,new Uint8Array(options.body));return new Response(null,{status:204});}
      if(options.method==='DELETE'){objects.delete(key);return new Response(null,{status:204});}
      const content=objects.get(key);
      return content?new Response(content):new Response(null,{status:404});
    }};
  }};
  return {db,objects,env:{PI_GIFTS_DB:db,CLIP_MEDIA,LIVEKIT_API_SECRET:'fixture',CLIPI_OWNER_UID:'pi:host',PI_GIFTS_NETWORK:'mainnet'},sql};
}
test('JPEG parser bounds size and real JPEG frame dimensions, strips metadata and rejects active/trailing content',()=>{
  const p=parseChatPhoto(jpeg);assert.equal(p.width,24);assert.equal(p.height,12);
  assert.equal(parseChatPhoto('data:image/svg+xml;base64,PHN2Zz4='),null);
  assert.equal(parseChatPhoto(prefix+'AAAA'),null);
  assert.equal(parseChatPhoto(encoded(Buffer.alloc(maxChatPhotoBytes+1))),null);
  const src=Buffer.from(jpeg.slice(prefix.length),'base64');
  const metadata=Buffer.from('GPS private coordinates');
  const exif=Buffer.concat([Buffer.from([255,225,0,metadata.length+2]),metadata]);
  const tagged=Buffer.concat([src.subarray(0,2),exif,src.subarray(2)]);
  assert.equal(Buffer.from(parseChatPhoto(encoded(tagged)).bytes).includes(metadata),false);
  assert.equal(parseChatPhoto(encoded(Buffer.concat([src,Buffer.from('<svg>')]))),null);
  const forged=Buffer.from(src),sof=forged.indexOf(Buffer.from([255,192]));assert.ok(sof>0);
  forged.writeUInt16BE(5000,sof+7);assert.equal(parseChatPhoto(encoded(forged)),null);
});
test('photo schema upgrade is additive, repeatable and preserves old text rows',async t=>{
  const {db,sql}=fixture(t);
  sql.exec("CREATE TABLE direct_message(id INTEGER PRIMARY KEY,body TEXT); INSERT INTO direct_message VALUES(1,'old'); CREATE TABLE room_chat(id INTEGER PRIMARY KEY,text TEXT); INSERT INTO room_chat VALUES(1,'legacy')");
  const q=(query,...args)=>db.prepare(query).bind(...args);
  await upgradeChatPhotos(db,q);await upgradeChatPhotos(db,q);
  assert.equal(q('SELECT body,photoId FROM direct_message').first().body,'old');
  assert.equal(q('SELECT text,photoId FROM room_chat').first().photoId,null);
});
test('DM attachment is private to current friends, cross-edition denied, retries stable and bytes not in polling',async t=>{
  const {db,env,objects}=fixture(t),q=await roomStore(db);
  const dm=(uid,op,fields={},mobile=false)=>directMessages(q,uid,{op,...fields},json,{env,mobile});
  const follow=(a,b)=>q('INSERT INTO short_follow VALUES(?,?)',a,b).run();
  const a='pi:a',b='pi:b',c='pi:c';
  follow(a,b);follow(b,a);follow(c,b);follow(b,c);
  const nonce=crypto.randomUUID(),input={peer:b,nonce,body:'عرض صورة',photo:jpeg};
  const sent=await dm(a,'dmSend',input);
  assert.equal(sent.status,200);assert.ok(sent.message.photoId);assert.equal(sent.message.body,'عرض صورة');
  assert.equal(objects.size,1);
  assert.deepEqual(await dm(a,'dmSend',input),sent);
  assert.equal(objects.size,1);
  assert.notEqual((await dm(a,'dmSend',{...input,body:'changed'})).status,200);
  assert.equal(objects.size,1);
  const result=await dm(b,'dmThread',{peer:a});assert.equal(result.messages[0].photoId,sent.message.photoId);
  assert.equal(JSON.stringify(result).includes(prefix),false);
  assert.equal((await dm(b,'dmInbox')).threads[0].photoId,sent.message.photoId);
  const photo=await dm(b,'dmPhoto',{peer:a,photoId:sent.message.photoId});assert.equal(photo.status,200);
  assert.equal(parseChatPhoto(photo.photo).width,24);
  assert.equal((await dm(c,'dmPhoto',{peer:b,photoId:sent.message.photoId})).status,404);
  assert.equal((await dm('native-user','dmPhoto',{peer:a,photoId:sent.message.photoId},true)).status,404);
  await dm(b,'dmBlock',{peer:a,blocked:true});
  assert.equal((await dm(a,'dmPhoto',{peer:b,photoId:sent.message.photoId})).status,404);
  assert.equal((await dm(a,'dmSend',{...input,nonce:crypto.randomUUID()})).status,403);
  assert.equal(objects.size,1);
  follow('phone-a','phone-b');follow('phone-b','phone-a');
  const phone=await dm('phone-a','dmSend',{peer:'phone-b',nonce:crypto.randomUUID(),body:'',photo:jpeg},true);
  assert.equal(phone.status,200);
  assert.equal((await dm('phone-b','dmPhoto',{peer:'phone-a',photoId:phone.message.photoId},true)).status,200);
  assert.equal(communityPath('/account-number',{op:'dmPhoto'}),'/mobile-community/account-number');
});
test('room photo shares only with active matching visit and edition, retains moderation/remove semantics',async t=>{
  const {db,env,objects}=fixture(t),q=await roomStore(db);
  const visits=new Map(),host='pi:host',sender='pi:sender',audience='pi:viewer';
  const call=async(user,op,extra={},room='chat-photo-room',mobile=false,ownerUid=host)=>{
    const key=room+user;if(!visits.has(key))visits.set(key,crypto.randomUUID());
    return roomControls({env,input:{op,session:visits.get(key),name:user,...extra},room,user,host:user===ownerUid,ownerUid,type:'audio',path:'/room-control',json,disconnect:async()=>{},mobile});
  };
  assert.equal((await call(host,'join')).status,200);
  assert.equal((await call(sender,'join')).status,200);
  assert.equal((await call(audience,'join')).status,200);
  const sent=await call(sender,'message',{text:'',photo:jpeg});
  assert.equal(sent.status,200);
  await call(host,'settings',{slow:15,words:['forbidden']});
  assert.equal((await call(sender,'message',{text:'forbidden',photo:jpeg})).status,422);
  assert.equal((await call(sender,'message',{text:'',photo:jpeg})).status,429);
  assert.equal(objects.size,1,'denied second photo uploads are cleaned up');
  const message=sent.chat.at(-1),photoId=message.photoId;
  assert.ok(photoId);assert.equal(message.text,'');
  assert.equal(JSON.stringify(sent).includes(prefix),false);
  assert.equal((await call(audience,'poll')).chat.at(-1).photoId,photoId);
  assert.equal((await call(audience,'roomPhoto',{photoId})).status,200);
  assert.equal((await call('pi:outsider','roomPhoto',{photoId})).status,403);
  assert.equal((await call(audience,'roomPhoto',{photoId,session:crypto.randomUUID()})).status,403);
  await call(host,'join',{},'another-room');await call(audience,'join',{},'another-room');
  assert.equal((await call(audience,'roomPhoto',{photoId},'another-room')).status,404);
  await call('native-viewer','join',{},'chat-photo-room',true);
  assert.equal((await call('native-viewer','roomPhoto',{photoId},'chat-photo-room',true)).status,404);
  await q('INSERT INTO direct_block(uid,peer,blocked) VALUES(?,?,1)',audience,sender).run();
  assert.equal((await call(audience,'roomPhoto',{photoId})).status,404);
  assert.equal((await call(host,'pinMessage',{id:message.id})).pinned.photoId,photoId);
  assert.equal((await call(host,'deleteMessage',{id:message.id})).status,200);
  assert.equal((await call(audience,'roomPhoto',{photoId})).status,404);
  assert.equal(objects.size,0);
  assert.equal(communityPath('/room-control',{op:'roomPhoto'}),'/mobile-community/room-control');
});

test('validated stickers remain compatible with oldest clients and photo nonce handling',async t=>{
  const {db,env,objects}=fixture(t),q=await roomStore(db);
  const dm=(uid,op,fields={},mobile=false)=>directMessages(q,uid,{op,...fields},json,{env,mobile});
  for(const [a,b] of [['pi:a','pi:b'],['pi:b','pi:a'],['phone-a','phone-b'],['phone-b','phone-a']])await q('INSERT INTO short_follow VALUES(?,?)',a,b).run();
  const request={peer:'pi:b',nonce:crypto.randomUUID(),body:'',stickerId:'happy'};
  const sent=await dm('pi:a','dmSend',request);
  assert.equal(sent.status,200);assert.equal(sent.message.body,'😊');assert.equal(sent.message.stickerId,'happy');
  assert.deepEqual(await dm('pi:a','dmSend',request),sent);
  assert.notEqual((await dm('pi:a','dmSend',{...request,stickerId:'love'})).status,200);
  const thread=await dm('pi:b','dmThread',{peer:'pi:a'});
  assert.equal(thread.messages[0].stickerId,'happy');
  assert.equal((await dm('pi:b','dmInbox')).threads[0].stickerId,'happy');
  for(const invalid of ['__proto__','https://example.invalid/sticker.png',{},null,[]])assert.equal((await dm('pi:a','dmSend',{...request,nonce:crypto.randomUUID(),stickerId:invalid})).status,400);
  assert.equal((await dm('pi:a','dmSend',{...request,peer:'phone-b',nonce:crypto.randomUUID()})).status,403);
  const combined={...request,nonce:crypto.randomUUID(),body:'caption',photo:jpeg,stickerId:'love'};
  const both=await dm('pi:a','dmSend',combined);assert.equal(both.status,200);assert.ok(both.message.photoId);assert.equal(both.message.stickerId,'love');
  assert.deepEqual(await dm('pi:a','dmSend',combined),both);
  assert.equal((await dm('pi:a','dmSend',{...combined,stickerId:'wow'})).status,409);assert.equal(objects.size,1);
  await dm('pi:b','dmBlock',{peer:'pi:a',blocked:true});
  assert.equal((await dm('pi:a','dmSend',request)).status,403);
  const phone=await dm('phone-a','dmSend',{peer:'phone-b',nonce:crypto.randomUUID(),body:'',stickerId:'party'},true);
  assert.equal(phone.status,200);assert.equal(phone.message.stickerId,'party');
});
test('room sticker-only, caption and photo obey visit, filter, ban, pin and delete',async t=>{
 const {db,env}=fixture(t),q=await roomStore(db),host='pi:host',sender='pi:sender',audience='pi:viewer',room='sticker-room',visits=new Map();
 const call=async(user,op,extra={})=>{
  if(!visits.has(user))visits.set(user,crypto.randomUUID());
  return roomControls({env,input:{op,session:visits.get(user),name:user,...extra},room,user,host:user===host,ownerUid:host,type:'audio',path:'/room-control',json,disconnect:async()=>{},mobile:false});
 };
 for(const u of [host,sender,audience])assert.equal((await call(u,'join')).status,200);
 assert.equal((await call('pi:outsider','message',{text:'',stickerId:'happy'})).status,403);
 assert.equal((await call(sender,'message',{text:'',stickerId:'unknown'})).status,400);
 assert.equal((await call(sender,'message',{text:'',stickerId:'happy',session:crypto.randomUUID()})).status,403);
 const sent=await call(sender,'message',{text:'',stickerId:'happy'});
 assert.equal(sent.status,200);const m=sent.chat.at(-1);assert.equal(m.stickerId,'happy');assert.equal(m.text,'😊');
 const poll=await call(audience,'poll');assert.equal(poll.chat.at(-1).stickerId,'happy');
 const pin=await call(host,'pinMessage',{id:m.id});assert.equal(pin.pinned.stickerId,'happy');
 const combined=await call(sender,'message',{text:'caption',stickerId:'love',photo:jpeg});assert.equal(combined.status,200);assert.equal(combined.chat.at(-1).stickerId,'love');assert.ok(combined.chat.at(-1).photoId);
 await call(host,'settings',{slow:15,words:['forbidden']});
 assert.equal((await call(sender,'message',{text:'forbidden',stickerId:'love'})).status,422);
 assert.equal((await call(sender,'message',{text:'',stickerId:'love'})).status,429);
 assert.equal((await call(host,'deleteMessage',{id:m.id})).status,200);
 assert.ok(!(await call(audience,'poll')).chat.some(row=>row.id===m.id));
});
