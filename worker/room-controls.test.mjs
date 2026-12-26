import {luckMultiplier,sendLuckGiftTest,readLuckGiftTest} from './luck-gift-test.mjs';
import {roomGiftLabel,giftQuantityPresets,giftQuantities} from '../room-gift-presentation.mjs';
import worker from './worker.mjs';
import {invitationInbox} from './broadcast-access.mjs';
import {reserveBroadcast} from './room-history.mjs';
import {supportCase} from './support-case.mjs';
import {piGifts} from './pi-gifts.mjs';
import {nativeGameBalance,readWallet} from './diamond-wallet.mjs';
import {dailyLoginReward,interactiveBalance} from './moral-support.mjs';
import {piOwnerAction} from './pi-owner-actions.mjs';
import {phoneTrialGrant,phoneTrialBalance} from './phone-trial-wallet.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {account,price} from './identity.mjs';
import {pkSnapshot} from './pk-challenges.mjs';
import {helpRoomId,roomStore,roomControls} from './room-controls.mjs';
import {exchangePhoneGiftPoints,readPhoneGiftEarnings} from './phone-gift-earnings.mjs';

test('audio seating, moderation, PIN, chat and visit expiry', async t=>{
  const sql=new DatabaseSync(':memory:');
  // Exercise the same SQL and parameter binding as D1, including its change count.
  const db={prepare(query){return {bind(...args){return {
    run:()=>({meta:sql.prepare(query).run(...args)}),
    all:()=>({results:sql.prepare(query).all(...args)}),
    first:()=>sql.prepare(query).get(...args)
  }},query}},batch(statements){
    sql.exec('SAVEPOINT d1_test_batch');
    try{const results=statements.map(statement=>statement.all?statement.all():sql.exec(statement.query));sql.exec('RELEASE d1_test_batch');return Promise.resolve(results);}
    catch(error){sql.exec('ROLLBACK TO d1_test_batch; RELEASE d1_test_batch');throw error;}
  }};
  const visits=new Map(), kicks=[],permissions=[];
  const call=async(user,op,extra={},path='/room-control',room='test',ownerUid='host',type='audio',options={})=>{
    if(!visits.has(user))visits.set(user,crypto.randomUUID());
    const result=await roomControls({env:{PI_GIFTS_DB:db,LIVEKIT_API_SECRET:'fixture',CLIPI_OWNER_UID:'host',PI_GIFTS_NETWORK:options.network},mobile:options.mobile,room,user,ownerUid,host:user===ownerUid,type,path,notifyGift:options.notifyGift,waitUntil:options.waitUntil,
      input:{name:user,op,session:visits.get(user),...extra},json:(body,status=200)=>({status,...body}),disconnect:async uid=>kicks.push(uid),
      updateParticipant:async(uid,sources)=>permissions.push({uid,sources}),mediaToken:async canPublish=>({canPublish})});
    return result;
  };
  await t.test('Pi foreground recovery uses the same expired visit, renews exact admission, respects moderation, PIN and newer visits',async()=>{
    const room='pi-resume-fixture',owner='resume-owner',guest='resume-guest';
    const act=(uid,op,input={},mobile=false)=>call(uid,op,input,'/room-control',room,owner,'audio',{mobile,network:'mainnet'});
    const expire=uid=>sql.prepare('UPDATE room_member SET seen=unixepoch()-91 WHERE room=? AND uid=?').run(room,uid);
    assert.equal((await act(owner,'join')).status,200);
    const ownVisit=visits.get(owner);
    expire(owner);
    assert.equal((await act(owner,'poll')).code,'ROOM_VISIT_EXPIRED');
    assert.equal((await act(owner,'poll',{},true)).code,undefined);
    assert.equal((await act(owner,'join',{resumeVisit:true})).status,200);
    assert.equal(sql.prepare('SELECT visit FROM room_member WHERE room=? AND uid=?').get(room,owner).visit,ownVisit);
    await act(guest,'join');await act(guest,'request',{slot:2});
    await act(owner,'approve',{uid:guest});await act(owner,'mute',{uid:guest});expire(guest);
    assert.equal((await act(guest,'poll')).code,'ROOM_VISIT_EXPIRED');
    await act(owner,'settings',{pin:'1357'});
    const requiresPin=await act(guest,'join',{resumeVisit:true});
    assert.equal(requiresPin.pinRequired,true);
    const restored=await act(guest,'join',{resumeVisit:true,pin:'1357'});
    assert.equal(restored.status,200);
    assert.equal(restored.people.find(p=>p.uid===guest).seat,0);
    assert.equal(restored.people.find(p=>p.uid===guest).muted,1);
    const previousVisit=visits.get(guest);
    visits.delete(guest);await act(guest,'join',{pin:'1357'});
    assert.equal((await act(guest,'join',{session:previousVisit,resumeVisit:true,pin:'1357'})).code,'ROOM_VISIT_REVOKED');
    assert.notEqual(sql.prepare('SELECT visit FROM room_member WHERE room=? AND uid=?').get(room,guest).visit,previousVisit);
    await act(owner,'eject',{uid:guest});
    assert.equal((await act(guest,'poll')).code,undefined);
    assert.equal((await act(guest,'join',{resumeVisit:true,pin:'1357'})).code,'ROOM_VISIT_REVOKED');
    await act(guest,'join',{pin:'1357'});await act(owner,'ban',{uid:guest});
    assert.equal((await act(guest,'join',{resumeVisit:true,pin:'1357'})).status,403);
    // An explicit host step-down survives expiry rather than reopening its mic.
    await act(owner,'stepDown');expire(owner);
    const hostRenewed=await act(owner,'join',{resumeVisit:true});
    assert.equal(hostRenewed.status,200);
    assert.equal(hostRenewed.people.find(p=>p.uid===owner).seat,-1);
  });
  await t.test('owner luck gifts use only a separate test ledger, with funded odds and replay protection',async t=>{
    const q=await roomStore(db);
    sql.exec('SAVEPOINT luck_gifts_fixture');
    t.after(()=>sql.exec('ROLLBACK TO luck_gifts_fixture; RELEASE luck_gifts_fixture'));
    const room='luck-test-room';
    const act=(uid,op,input={},mobile=false)=>call(uid,op,input,'/room-control',room,'host','audio',{mobile,network:'mainnet'});
    assert.deepEqual([74,75,98,99].map(luckMultiplier),[0,1,1,10]);
    await act('host','join');
    assert.equal((await act('guest','join')).luckTest,undefined);
    const gift={gift:'ورقة الحظ',cost:20,nonce:crypto.randomUUID()};
    assert.equal((await act('guest','luckGiftTest',gift)).status,403);
    for(const op of ['paidGift','moralGift','phoneTrialGift'])assert.equal((await act('host',op,gift)).status,400);
    assert.deepEqual((await act('host','poll')).luckTest,{balance:10000,fund:20000});
    const send=(input,roll)=>sendLuckGiftTest({q,uid:'host',scope:'pi',room,input,
      json:(body,status=200)=>({status,...body}),roll:()=>roll});
    const wins=await Promise.all([send(gift,99),send(gift,0)]);
    assert.deepEqual(wins[0],wins[1]);
    assert.deepEqual(wins[0].receipt,{...gift,award:200,multiplier:10,hostShare:4,agentShare:0,platformShare:-184});
    assert.deepEqual(wins[0].luckTest,{balance:10180,fund:19800});
    const stake={gift:'كيس الذهب',cost:200};
    const loss=await send({...stake,nonce:crypto.randomUUID()},74);
    assert.equal(loss.receipt.hostShare,40);
    assert.equal(loss.receipt.agentShare,0);
    assert.equal(loss.receipt.platformShare,160);
    for(let i=0;i<9;i++)assert.equal((await send({...stake,nonce:crypto.randomUUID()},99)).status,200);
    const before=await readLuckGiftTest(q,'host','pi');
    assert.equal(before.fund,1800);
    assert.equal((await send({...stake,nonce:crypto.randomUUID()},0)).status,409);
    assert.deepEqual(await readLuckGiftTest(q,'host','pi'),before);
    assert.deepEqual(await readLuckGiftTest(q,'host','phone'),{balance:10000,fund:20000});
    assert.equal((await readWallet(q,'host')).diamonds,0);
    assert.equal((await readWallet(q,'host')).receivedDiamonds,0);
    assert.equal((await readPhoneGiftEarnings(q,'host',false)).hostUnits,0);
  });
  await t.test('a multi-gift sends one receipt with real room names to the recipient and audience',async t=>{
    const q=await roomStore(db);
    sql.exec('SAVEPOINT gift_quantity');
    t.after(()=>sql.exec('ROLLBACK TO gift_quantity; RELEASE gift_quantity'));
    for(const mobile of [false,true]){
      const scope=mobile?'phone':'pi',room='batch-room-'+scope;
      const sender='sender-'+scope,recipient='recipient-'+scope,audience='observer-'+scope;
      const act=(uid,op,extra)=>call(uid,op,extra,'/room-control',room,recipient,'audio',{mobile,network:'mainnet'});
      await act(recipient,'join',{name:'اهتمام'});
      await act(sender,'join',{name:'بشير'});
      await act(audience,'join',{name:'مشاهد'});
      const purchase=mobile?'owner-recharge:batch-1':'batch-1';
      await q('INSERT INTO diamond_purchase VALUES(?,?,?,?)',purchase,sender,100,room).run();
      const input={gift:'وردة الحب',cost:40,quantity:4,recipient,nonce:crypto.randomUUID()};
      assert.equal((await act(sender,'paidGift',{...input,quantity:3})).status,400);
      assert.equal((await act(sender,'paidGift',{...input,cost:10})).status,400);
      const [a,b]=await Promise.all([act(sender,'paidGift',input),act(sender,'paidGift',input)]);
      assert.deepEqual(a,b);
      assert.equal(a.receipt.diamonds,40);
      assert.equal(a.senderDiamonds,60);
      assert.equal((await act(sender,'paidGift',{...input,quantity:2,cost:20})).status,409);
      for(const uid of [recipient,audience]){
        const [event]= (await act(uid,'poll')).giftEvents;
        assert.ok(event);
        assert.deepEqual([event.senderName,event.recipientName,event.quantity],['بشير','اهتمام',4]);
        assert.equal(roomGiftLabel(event,['🌹',input.gift],uid,key=>key),uid===recipient
          ?'بشير أهداك 4 × وردة الحب':'قام بشير بإهداء 4 × وردة الحب إلى اهتمام');
      }
      // New large preset values use the same atomic authoritative debit. The old
      // 6/10/20 receipts remain recognized for installed clients and history.
      assert.deepEqual(giftQuantityPresets,[1,2,4,8,16,32,64]);
      assert.deepEqual(giftQuantities,[1,2,4,6,8,10,16,20,32,64]);
      const high={gift:'وردة الحب',cost:640,quantity:64,recipient,nonce:crypto.randomUUID()};
      assert.equal((await act(sender,'paidGift',high)).status,409);
      await q('INSERT INTO diamond_purchase VALUES(?,?,?,?)',mobile?'owner-recharge:batch-topup':'batch-topup',sender,2000,'batch-topup-'+scope).run();
      for(const qty of [16,32,64,6,10,20]){
        const batch={...high,quantity:qty,cost:qty*10,nonce:crypto.randomUUID()};
        assert.equal((await act(sender,'paidGift',{...batch,cost:1})).status,400);
        assert.equal((await act(sender,'paidGift',{...batch,quantity:128,cost:1280})).status,400);
        const [x,y]=await Promise.all([act(sender,'paidGift',batch),act(sender,'paidGift',batch)]);
        assert.equal(x.status,200,JSON.stringify(x));assert.deepEqual(x,y);
        assert.equal(x.receipt.diamonds,qty*10);
        assert.equal((await act(sender,'paidGift',{...batch,quantity:2,cost:20})).status,409);
        for(const uid of [recipient,audience]){
          const event=(await act(uid,'poll')).giftEvents.find(e=>e.nonce===batch.nonce);
          assert.equal(event.quantity,qty);
        }
      }
      assert.equal((await readWallet(q,sender,null,mobile)).diamonds,60+2000-(16+32+64+6+10+20)*10);
    }
  });
  await t.test('luxury videos charge the selected paid or interactive wallet once',async t=>{
    const q=await roomStore(db);
    sql.exec('SAVEPOINT luxury_gifts_fixture');
    t.after(()=>sql.exec('ROLLBACK TO luxury_gifts_fixture; RELEASE luxury_gifts_fixture'));
    for(const mobile of [false,true]){
      const scope=mobile?'phone':'pi';
      const room='luxury-room-'+scope,host='luxury-host-'+scope,sender='luxury-sender-'+scope;
      const act=(uid,op,input={})=>call(uid,op,input,'/room-control',room,host,'audio',{mobile,network:'mainnet'});
      await act(host,'join');
      await act(sender,'join');
      const payment=mobile?'owner-recharge:luxury-phone':'luxury-pi';
      const funded=mobile?540000:880000;
      await q('INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES(?,?,?,?)',payment,sender,funded,'luxury-transaction-'+scope).run();
      if(!mobile)await q('INSERT INTO moral_support_activity(uid,nonce,delta) VALUES(?,?,?)',sender,'luxury-interactive',funded).run();
      const retired={gift:'وردة حمراء',cost:10,recipient:host,nonce:crypto.randomUUID()};
      for(const op of ['paidGift','moralGift','phoneTrialGift'])assert.equal((await act(sender,op,retired)).status,400);
      assert.equal((await readWallet(q,sender,null,mobile)).diamonds,funded);
      const phoenixCost=mobile?90000:120000;
      for(const [gift,cost] of [
        ['قلب الأسد الذهبي',90000],['أسد كليبي الملتهب',70000],['كورفيت حمراء مشتعلة',60000],
        ['العنقاء الناري',phoenixCost],['زفاف الأحلام',mobile?160000:500000],
        ['وردة الحب',10],['نجمة ذهبية',20],['قلب لامع',35],['دبدوب الحب',50],['صندوق القبلات',75],['تاج ذهبي',100]
      ]){
        const input={gift,cost,recipient:host,nonce:crypto.randomUUID()};
        assert.equal((await act(sender,'paidGift',{...input,cost:cost-1})).status,400);
        if(gift==='العنقاء الناري')assert.equal((await act(sender,'paidGift',{...input,cost:mobile?120000:90000})).status,400);
        if(gift==='زفاف الأحلام')assert.equal((await act(sender,'paidGift',{...input,cost:mobile?500000:160000})).status,400);
        if(mobile){
          assert.equal((await act(sender,'phoneTrialGift',input)).status,403);
          assert.equal((await act(sender,'moralGift',input)).status,403);
        }else{
          assert.equal((await act(sender,'moralGift',{...input,cost:cost-1})).status,400);
          const interactive=await act(sender,'moralGift',input);
          assert.equal(interactive.status,200);
          assert.equal(interactive.receipt.moral,true);
          assert.deepEqual(await act(sender,'moralGift',input),interactive);
          const paid=await q('SELECT COUNT(*) AS total FROM paid_room_gift WHERE sender=? AND nonce=?',sender,input.nonce).first();
          assert.equal(paid.total,0);
        }
        const receipt=await act(sender,'paidGift',input);
        assert.equal(receipt.status,200);
        assert.deepEqual(await act(sender,'paidGift',input),receipt);
      }
      assert.equal((await readWallet(q,sender,null,mobile)).diamonds,mobile?69710:39710);
      assert.equal((await readWallet(q,sender,null,!mobile)).diamonds,0);
      if(!mobile)assert.equal(await interactiveBalance(q,sender),39710);
    }
  });
  await t.test('paid phone gifts allocate 70/14/16 once and snapshot the agency without changing Pi',async t=>{
    await roomStore(db);
    sql.exec('SAVEPOINT phone_allocation_fixture');
    t.after(()=>sql.exec('ROLLBACK TO phone_allocation_fixture; RELEASE phone_allocation_fixture'));
    const room='phone-earnings-room',host='phone-earnings-host',agent='phone-earnings-agent',sender='phone-earnings-buyer';
    const act=(uid,op,input={},mobile=true)=>call(uid,op,input,'/room-control',room,host,'audio',{mobile,network:'mainnet'});
    await act(host,'join');
    await act(sender,'join');
    const q=await roomStore(db);
    const add=await q('INSERT INTO clipi_agency(name,agent) VALUES(?,?) RETURNING id','phone-earnings-agency',agent).first();
    await q('INSERT INTO clipi_agency_member(uid,agency) VALUES(?,?)',host,add.id).run();
    const gift={recipient:host,nonce:crypto.randomUUID(),gift:'أسد كليبي الملتهب',cost:70000};
    assert.equal((await act(sender,'paidGift',gift)).status,409);
    assert.equal((await readPhoneGiftEarnings(q,host,false)).hostUnits,0);
    await q('INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES(?,?,?,?)','owner-recharge:phone-test-payment',sender,1000000,'phone-test-transaction').run();
    assert.equal((await act(sender,'paidGift',gift)).status,200);
    assert.equal((await act(sender,'paidGift',gift)).status,200);
    assert.equal((await readPhoneGiftEarnings(q,host,false)).hostUnits,4900000);
    assert.equal((await readPhoneGiftEarnings(q,host,false)).platformUnits,undefined);
    assert.equal((await readPhoneGiftEarnings(q,agent,false)).agentUnits,980000);
    assert.equal((await readPhoneGiftEarnings(q,'host',true)).platformUnits,1120000);
    await q('DELETE FROM clipi_agency_member WHERE uid=?',host).run();
    assert.equal((await act(sender,'paidGift',{...gift,nonce:crypto.randomUUID()})).status,200);
    const piGift={...gift,nonce:crypto.randomUUID()};
    assert.equal((await act(sender,'paidGift',piGift,false)).status,409);
    assert.equal((await readWallet(q,sender,null)).diamonds,0);
    assert.equal((await readWallet(q,sender,null,true)).diamonds,860000);
    await q('INSERT INTO diamond_purchase VALUES(?,?,?,?)','pi-payment',sender,90000,'pi-test-transaction').run();
    assert.equal((await act(sender,'paidGift',piGift,false)).status,200);
    assert.equal((await act(sender,'paidGift',piGift,true)).status,409);
    assert.equal((await readWallet(q,sender,null)).diamonds,20000);
    assert.equal((await readWallet(q,sender,null,true)).diamonds,860000);
    assert.equal((await readPhoneGiftEarnings(q,host,false)).hostUnits,9800000);
    assert.equal((await readPhoneGiftEarnings(q,agent,false)).agentUnits,980000);
    assert.equal((await readPhoneGiftEarnings(q,'host',true)).platformUnits,3220000);
  });
  await t.test('phone point exchange debits and credits exactly once without creating a paid purchase',async t=>{
    const q=await roomStore(db);
    sql.exec('SAVEPOINT phone_exchange_fixture');
    t.after(()=>sql.exec('ROLLBACK TO phone_exchange_fixture; RELEASE phone_exchange_fixture'));
    const uid='exchange-host',sender='exchange-sender';
    const reply=(body,status=200)=>({status,...body});
    const run=nonce=>exchangePhoneGiftPoints(q,uid,nonce,reply);
    assert.equal((await run('invalid')).status,400);
    assert.equal((await run(crypto.randomUUID())).status,409);
    await q('INSERT INTO paid_room_gift(sender,nonce,room,host,gift,cost,hostUnits) VALUES(?,?,?,?,?,?,?)',sender,'exchange-gift','test',uid,'fixture',1928,0).run();
    await q('INSERT INTO phone_gift_earnings VALUES(?,?,?,?,?,?,?,?)',sender,'exchange-gift',uid,null,1928,134960,0,57840).run();
    const nonce=crypto.randomUUID();
    const results=await Promise.all([run(nonce),run(nonce),run(crypto.randomUUID())]);
    assert.deepEqual(results.map(r=>r.status),[200,200,409]);
    assert.deepEqual(results[0],{status:200,diamonds:1000,points:1000,nonce});
    assert.equal((await readPhoneGiftEarnings(q,uid,false)).exchangeAvailableUnits,34960);
    const wallet=await readWallet(q,uid,null,true);
    assert.equal(wallet.diamonds,1000);
    assert.equal(wallet.purchases.length,0);
    assert.equal((await q('SELECT '+nativeGameBalance+' AS diamonds',uid,uid).first()).diamonds,0);
    assert.equal((await exchangePhoneGiftPoints(q,'someone-else',nonce,reply)).status,409);
    assert.equal((await exchangePhoneGiftPoints(q,uid,nonce,reply,2000)).status,409);
    assert.equal((await exchangePhoneGiftPoints(q,uid,crypto.randomUUID(),reply,1500)).status,400);
    assert.equal((await exchangePhoneGiftPoints(q,uid,crypto.randomUUID(),reply,null)).status,400);
    await q('INSERT INTO paid_room_gift(sender,nonce,room,host,gift,cost,hostUnits) VALUES(?,?,?,?,?,?,?)',sender,'exchange-more','test',uid,'fixture',4000,0).run();
    await q('INSERT INTO phone_gift_earnings VALUES(?,?,?,?,?,?,?,?)',sender,'exchange-more',uid,null,4000,280000,0,120000).run();
    const multi=crypto.randomUUID();
    assert.deepEqual(await exchangePhoneGiftPoints(q,uid,multi,reply,3000),{status:200,diamonds:3000,points:3000,nonce:multi});
    assert.deepEqual(await exchangePhoneGiftPoints(q,uid,multi,reply,3000),{status:200,diamonds:3000,points:3000,nonce:multi});
    assert.equal((await readPhoneGiftEarnings(q,uid,false)).exchangeAvailableUnits,14960);
    assert.equal((await readWallet(q,uid,null,true)).diamonds,4000);
  });
  for(const type of ['audio','video']){
    await t.test(type+' stage request reaches the host and resolves for the viewer',async()=>{
      const act=(uid,op,extra)=>call(uid,op,extra,'/room-control','requests-'+type,'request-host',type);
      const host='request-host',viewer='request-viewer';
      await act(host,'join');await act(viewer,'join');
      for(const decision of ['cancel','reject','approve']){
        await act(viewer,'request');
        const snapshot=await act(host,'poll');
        assert.equal(snapshot.people.find(p=>p.uid===viewer).waiting,1);
        if(decision==='cancel')await act(viewer,'cancel');
        else assert.equal((await act(host,decision,{uid:viewer})).status,200);
        const self=(await act(viewer,'poll')).people.find(p=>p.uid===viewer);
        assert.equal(self.waiting,0);
        assert.equal(self.seat>0,decision==='approve');
      }
    });
  }
  await t.test('video guest controls and comment restrictions work across clients; bans survive rejoin until lifted',async()=>{
    const owner='moderation-owner',guest='moderation-guest',other='moderation-viewer',room='moderation-video';
    const act=(uid,op,extra={},path='/room-control')=>call(uid,op,extra,path,room,owner,'video',{mobile:uid===guest,network:'mainnet'});
    await act(owner,'join');await act(guest,'join');await act(other,'join');
    await act(guest,'request',{callMode:'video'});await act(owner,'approve',{uid:guest});
    assert.equal((await act(other,'videoGuestControl',{uid:guest,source:'camera',locked:true})).status,403);
    assert.equal((await act(owner,'videoGuestControl',{uid:guest,source:'other',locked:true})).status,400);
    assert.equal((await act(owner,'videoGuestControl',{uid:guest,source:'camera',locked:true})).status,200);
    assert.deepEqual(permissions.at(-1),{uid:guest,sources:['MICROPHONE']});
    assert.equal((await act(owner,'videoGuestControl',{uid:guest,source:'mic',locked:true})).status,200);
    assert.deepEqual(permissions.at(-1),{uid:guest,sources:[]});
    assert.equal((await act(guest,'poll',{},'/token')).cameraAllowed,false);
    assert.equal((await act(guest,'poll',{},'/token')).micAllowed,false);
    await act(owner,'videoGuestControl',{uid:guest,source:'camera',locked:false});
    assert.deepEqual(permissions.at(-1),{uid:guest,sources:['CAMERA']});
    await act(owner,'videoGuestEnd',{uid:guest});
    assert.equal((await act(guest,'poll',{},'/token')).publisher,false);
    assert.equal((await act(guest,'poll')).people.find(p=>p.uid===guest).seat,0);
    await act(owner,'videoCommentMute',{uid:guest,locked:true});
    assert.equal((await act(guest,'message',{text:'muted'})).status,403);
    assert.equal((await act(other,'message',{text:'visible'})).status,200);
    await act(owner,'videoCommentMute',{uid:guest,locked:false});
    assert.equal((await act(guest,'message',{text:'unmuted'})).status,200);
    await act(owner,'ban',{uid:guest});
    assert.equal(kicks.at(-1),guest);
    assert.equal((await act(guest,'poll')).status,403);
    assert.equal((await act(guest,'poll',{},'/token')).status,403);
    assert.equal((await act(guest,'join',{session:crypto.randomUUID()})).status,403);
    assert.deepEqual((await act(owner,'roomBans')).bans.map(({uid})=>uid),[guest]);
    assert.equal((await act(other,'liftRoomBan',{uid:guest})).status,403);
    assert.deepEqual((await act(owner,'liftRoomBan',{uid:guest})).bans,[]);
    assert.equal((await act(guest,'join')).status,200);
    await call(owner,'join',{},'/room-control','mod-audio',owner,'audio');
    await call(guest,'join',{},'/room-control','mod-audio',owner,'audio');
    assert.equal((await call(owner,'videoCommentMute',{uid:guest},'/room-control','mod-audio',owner,'audio')).status,403);
  });
  await t.test('Android host joins with media and can restrict either track of a seated app owner',async()=>{
    const owner='android-video-owner',guest='host',room='android-host-media';
    const act=(uid,op,extra={},path='/room-control')=>call(uid,op,extra,path,room,owner,'video',{mobile:true,network:'mainnet'});
    const joined=await act(owner,'join',{fastVideoJoin:true});
    assert.equal(joined.bootstrap,true);
    assert.equal(joined.media.canPublish,true);
    await act(guest,'join',{fastVideoJoin:true});
    await act(guest,'request',{callMode:'video'});
    assert.equal((await act(guest,'poll',{waitingForVideoGuest:true})).media,undefined);
    await act(owner,'approve',{uid:guest});
    assert.equal((await act(guest,'poll',{waitingForVideoGuest:true})).media.canPublish,true);
    const camera=await act(owner,'videoGuestControl',{uid:guest,source:'camera',locked:true});
    assert.equal(camera.people.find(p=>p.uid===guest).videoCameraLocked,1);
    assert.equal((await act(guest,'poll',{},'/token')).cameraAllowed,false);
    assert.equal((await act(guest,'poll',{},'/token')).micAllowed,true);
    assert.deepEqual(permissions.at(-1),{uid:guest,sources:['MICROPHONE']});
    await act(owner,'videoGuestControl',{uid:guest,source:'mic',locked:true});
    assert.deepEqual(permissions.at(-1),{uid:guest,sources:[]});
    await act(owner,'videoGuestControl',{uid:guest,source:'camera',locked:false});
    assert.deepEqual(permissions.at(-1),{uid:guest,sources:['CAMERA']});
    assert.equal((await act(owner,'videoGuestEnd',{uid:guest})).status,403);
  });
  await t.test('a free audio seat grants the mic immediately and stepping down returns listener access',async()=>{
    const act=(uid,op,extra)=>call(uid,op,extra,'/room-control','quick-seats','seat-owner');
    assert.equal((await act('seat-owner','join')).media.canPublish,true);
    assert.equal((await act('seat-guest','join')).media.canPublish,false);
    assert.equal((await act('seat-guest','move',{slot:0})).status,409);
    assert.equal((await act('seat-guest','move',{slot:1})).media.canPublish,true);
    assert.equal((await act('seat-guest','poll')).media,undefined);
    assert.equal((await act('seat-guest','stepDown')).media.canPublish,false);
    assert.equal((await act('seat-guest','request',{slot:2})).media.canPublish,true);
  });
  await t.test('audio mic frames follow each account entitlement across both viewers',async()=>{
    const act=(uid,op,extra)=>call(uid,op,extra,'/room-control','mic-frames','framed-host');
    const q=await roomStore(db);
    await q("INSERT INTO clipi_app_owner VALUES('framed-host')").run();
    await q("INSERT INTO premium_owner_access VALUES('framed-host')").run();
    await q("INSERT INTO premium_gift VALUES('frame-fixture','framed-host','framed-guest','royal-limited',unixepoch(),unixepoch()+60)").run();
    await q("INSERT INTO premium_look VALUES('framed-host','frame','golden-phoenix'),('framed-guest','frame','naval-crown'),('unframed-guest','frame','silver-sapphire')").run();
    await act('framed-host','join');
    const listener=await act('framed-guest','join');
    assert.equal(listener.people.find(person=>person.uid==='framed-guest').premiumFrame,undefined);
    await act('framed-guest','move',{slot:1});
    await act('unframed-guest','join');
    await act('unframed-guest','move',{slot:2});
    for(const uid of ['framed-host','framed-guest']){
      const snapshot=await act(uid,'poll');
      const frames=Object.fromEntries(snapshot.people.map(person=>[person.uid,person.premiumFrame]));
      assert.equal(frames['framed-host'],'golden-phoenix');
      assert.equal(frames['framed-guest'],'naval-crown');
      assert.equal(frames['unframed-guest'],undefined);
    }
    const hostPhoto='data:image/jpeg;base64,/9j/abcd';
    const guestPhoto='data:image/jpeg;base64,/9j/efgh';
    await q('INSERT INTO gift_avatar VALUES(?,?)','framed-host',hostPhoto).run();
    await q('INSERT INTO short_profile VALUES(?,?,?)','unframed-guest','Guest',guestPhoto).run();
    await q('INSERT INTO short_profile VALUES(?,?,?)','outside','Outside',guestPhoto).run();
    const portraits=await act('framed-guest','micPortraits',{uids:['framed-host','unframed-guest','outside']});
    assert.deepEqual(Object.fromEntries(portraits.portraits.map(({uid,avatar})=>[uid,avatar])),{
      'framed-host':hostPhoto,'unframed-guest':guestPhoto,
    });
    await act('framed-host','join',{avatar:''});
    assert.equal((await act('framed-guest','micPortraits',{uids:['framed-host']})).portraits[0].avatar,hostPhoto);
    await act('unframed-guest','stepDown');
    assert.deepEqual((await act('framed-guest','micPortraits',{uids:['unframed-guest']})).portraits,[]);
    await q("UPDATE premium_gift SET expires=unixepoch() WHERE id='frame-fixture'").run();
    assert.equal((await act('framed-host','poll')).people.find(person=>person.uid==='framed-guest').premiumFrame,undefined);
  });
  await t.test('the designated Pi owner can send a billion-grant gift without generating any rewards',async()=>{
    const q=await roomStore(db);
    const room='moral-test',recipient='moral-recipient',options={network:'mainnet'};
    const act=(uid,op,extra,client=options)=>call(uid,op,extra,'/room-control',room,recipient,'audio',client);
    await act(recipient,'join');
    const first=await act('host','join');
    assert.equal(first.moralBalance,undefined);
    await q('INSERT INTO public_numbers(number,uid,cost) VALUES(?,?,0)','9056366','host').run();
    await q("INSERT INTO clipi_app_owner VALUES('secondary-owner')").run();
    assert.equal((await act('host','poll',{},{})).moralBalance,undefined);
    assert.equal((await act('host','poll',{}, {...options,mobile:true})).moralBalance,undefined);
    const grants=await Promise.all([act('host','poll'),act('host','poll')]);
    assert.ok(grants.every(result=>result.moralBalance===1_000_000_000));
    await act('secondary-owner','join');
    const gift={recipient,nonce:crypto.randomUUID(),gift:'أسد كليبي الملتهب',cost:70000};
    assert.equal((await act('secondary-owner','moralGift',gift)).status,403);
    assert.equal((await act('host','moralGift',gift,{...options,mobile:true})).status,403);
    assert.equal((await act('host','moralGift',{...gift,cost:1})).status,400);
    assert.equal((await act('host','paidGift',gift)).status,409);
    const receipts=await Promise.all([act('host','moralGift',gift),act('host','moralGift',gift)]);
    assert.ok(receipts.every(result=>result.moralBalance===999_930_000&&result.receipt.moral));
    assert.equal((await act('host','moralGift',{...gift,gift:'كورفيت حمراء مشتعلة',cost:60000})).status,409);
    const audience=await act(recipient,'poll');
    assert.equal(audience.moralBalance,undefined);
    assert.equal(audience.moralGiftEvents.length,1);
    assert.equal(audience.giftEvents.length,0);
    const ownerWallet=await readWallet(q,'host','host');
    assert.equal(ownerWallet.diamonds,0);
    assert.equal(ownerWallet.history.length,0);
    const recipientWallet=await readWallet(q,recipient);
    for(const metric of ['receivedDiamonds','collected','progress','earningsUnits','rewardPi']){
      assert.equal(recipientWallet[metric],0,metric);
    }
  });
  await t.test('Pi help room gifts reach the selected participant without a host present',async t=>{
    const q=await roomStore(db);
    sql.exec('SAVEPOINT pi_help_gift_fixture');
    t.after(()=>sql.exec('ROLLBACK TO pi_help_gift_fixture; RELEASE pi_help_gift_fixture'));
    const sender='help-gift-sender',recipient='help-gift-recipient',other='help-gift-other';
    const act=(uid,op,extra)=>call(uid,op,extra,'/room-control',helpRoomId,'','audio',{network:'mainnet'});
    for(const uid of [sender,recipient,other])assert.equal((await act(uid,'join')).status,200);

    await q('INSERT INTO moral_support_activity(uid,nonce,delta) VALUES(?,?,?)',sender,'help-grant',130000).run();
    await q('INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES(?,?,?,?)','help-payment',sender,130000,'help-tx').run();
    const gift={gift:'أسد كليبي الملتهب',cost:70000,recipient,nonce:crypto.randomUUID()};
    const moral=await act(sender,'moralGift',gift);
    assert.equal(moral.receipt?.recipient,recipient);
    assert.equal(moral.moralBalance,60000);
    assert.equal((await act(sender,'moralGift',gift)).moralBalance,60000);
    assert.equal((await act(sender,'moralGift',{...gift,nonce:crypto.randomUUID()})).status,409);

    const paidGift={...gift,nonce:crypto.randomUUID()};
    const paid=await act(sender,'paidGift',paidGift);
    assert.equal(paid.receipt?.recipient,recipient);
    assert.equal(paid.senderDiamonds,60000);
    assert.equal((await act(sender,'paidGift',paidGift)).senderDiamonds,60000);
    assert.equal((await act(recipient,'poll')).moralGiftEvents.filter(event=>event.nonce===gift.nonce).length,1);
    assert.equal((await readWallet(q,other)).receivedDiamonds,0);

    await act(recipient,'leave');
    const affordable={gift:'كورفيت حمراء مشتعلة',cost:60000,recipient,nonce:crypto.randomUUID()};
    assert.equal((await act(sender,'moralGift',affordable)).status,409);
    assert.equal((await act(sender,'paidGift',affordable)).status,409);
    assert.equal(await interactiveBalance(q,sender),60000);
    assert.equal((await readWallet(q,sender)).diamonds,60000);

    const liveRoom='help-gift-regular-room',host='help-gift-live-host';
    const live=(uid,op,extra)=>call(uid,op,extra,'/room-control',liveRoom,host,'audio',{network:'mainnet'});
    for(const uid of [host,sender,other])assert.equal((await live(uid,'join')).status,200);
    await live(host,'leave');
    assert.equal((await live(sender,'moralGift',{...affordable,recipient:other})).status,409);
    assert.equal((await live(sender,'paidGift',{...affordable,recipient:other})).status,409);
  });
  await t.test('daily claims reward consecutive days once and fund only interaction gifts',async()=>{
    const q=await roomStore(db);
    const uid='daily-viewer',host='daily-host',room='daily-room';
    const options={network:'mainnet'};
    const at=day=>Date.UTC(2026,11,day,21);
    const offers=[10,15,20,25,30,35,40,10];
    for(const [index,amount] of offers.entries()){
      const now=at(index+1), offer=await dailyLoginReward(q,uid,null,now);
      assert.equal(offer.date,new Date(now+10800000).toISOString().slice(0,10));
      assert.equal(offer.claimed,false);
      assert.equal(offer.amount,amount);
      const before=await interactiveBalance(q,uid);
      if(index===0){
        assert.equal(before,null);
        const stale=await dailyLoginReward(q,uid,'2026-12-01',now);
        assert.equal(stale.claimed,false);
        assert.equal(await interactiveBalance(q,uid),null);
      }
      const receipts=await Promise.all([
        dailyLoginReward(q,uid,offer.date,now),dailyLoginReward(q,uid,offer.date,now)
      ]);
      assert.ok(receipts.every(receipt=>receipt.claimed&&receipt.amount===amount));
      assert.equal(await interactiveBalance(q,uid),(before??0)+amount);
    }
    const missed=await dailyLoginReward(q,uid,null,at(10));
    assert.equal(missed.amount,10);
    assert.equal(missed.day,0);
    assert.equal(await interactiveBalance(q,uid),185);
    const act=(account,op,extra,client=options)=>call(account,op,extra,'/room-control',room,host,'audio',client);
    await act(host,'join');
    assert.equal((await act(uid,'join')).moralBalance,185);
    await q('INSERT INTO moral_support_activity(uid,nonce,delta) VALUES(?,?,?)',uid,'test-gift-funding',70000).run();
    const gift={gift:'أسد كليبي الملتهب',cost:70000,recipient:host,nonce:crypto.randomUUID()};
    assert.equal((await act(uid,'paidGift',gift)).status,409);
    assert.equal((await act(uid,'moralGift',gift,{...options,mobile:true})).status,403);
    const sent=await act(uid,'moralGift',gift);
    assert.equal(sent.moralBalance,185);
    assert.equal(sent.receipt.moral,true);
    assert.equal((await act(host,'poll')).moralGiftEvents.length,1);
    const receiver=await readWallet(q,host);
    assert.equal(receiver.receivedDiamonds,0);
    assert.equal(receiver.rewardPi,0);
    assert.equal(receiver.earningsUnits,0);
    assert.equal(await interactiveBalance(q,host),null);
  });
  await t.test('video admission returns primary media before PK, with invitations delivered on the host poll',async t=>{
    const enter=async(room,user,ownerUid)=>{
      const session=crypto.randomUUID();visits.set(user,session);
      return roomControls({env:{PI_GIFTS_DB:db},input:{op:'join',session},room,user,ownerUid,host:user===ownerUid,type:'video',
        path:'/room-control',json:body=>body,mediaToken:async publisher=>({publisher})});
    };
    const host='pi:pk-a',other='pi:pk-b',viewer='pi:pk-viewer';
    const act=(uid,op,extra={})=>call(uid,op,extra,'/room-control',uid===host?'pk-first':'pk-second',uid===host?host:other,'video');
    assert.equal((await enter('pk-first',host,host)).media.publisher,true);
    await enter('pk-second',other,other);
    const invitation=(await act(host,'pkInvite',{targetRoom:'pk-second'})).challenge;
    assert.equal((await act(other,'poll')).pkInvitationId,invitation.id);
    assert.equal((await act(viewer,'join')).pkInvitationId,null);
    assert.equal((await act(viewer,'poll')).pkInvitationId,null);
    await act(other,'pkAccept',{id:invitation.id});
    const joined=await enter('pk-second',viewer,other);
    assert.equal(joined.media.publisher,false);
    assert.equal(joined.pk,null);
    assert.equal((await act(viewer,'poll')).pk.state,'active');
    const q=await roomStore(db);
    for(const uid of [host,other,viewer])await q("INSERT OR IGNORE INTO registration_access VALUES(?,'existing')",uid).run();
    sql.exec('SAVEPOINT pk_gifts');t.after(()=>sql.exec('ROLLBACK TO pk_gifts; RELEASE pk_gifts'));
    const project='fixture',env={PI_GIFTS_NETWORK:'mainnet',FIREBASE_PROJECT_ID:project,PI_GIFTS_DB:db,LIVEKIT_API_KEY:'fixture',LIVEKIT_API_SECRET:'fixture',LIVEKIT_URL:'wss://example.test'};
    t.mock.method(globalThis,'fetch',async()=>Response.json({fields:{type:{stringValue:'video'},status:{stringValue:'open'},ownerUid:{stringValue:host}}}));
    for(const [uid,roomId,opponent,remoteRoom] of [[host,'pk-first',other,'pk-second'],[other,'pk-second',host,'pk-first']]){
      const part=Buffer.from(JSON.stringify({sub:uid,iss:'https://securetoken.google.com/'+project,aud:project,firebase:{sign_in_provider:'custom'}})).toString('base64url');
      const media=await worker.fetch(new Request('https://app.test/room-control',{method:'POST',headers:{Authorization:'Bearer x.'+part+'.x'},body:JSON.stringify({roomId,session:visits.get(uid),op:'pkMedia',id:invitation.id})}),env);
      assert.equal(media.status,200);
      const credentials=await media.json();
      assert.equal(credentials.uid,opponent);
      const {video}=JSON.parse(Buffer.from(credentials.token.split('.')[1],'base64url'));
      assert.deepEqual([video.room,video.canSubscribe,video.canPublish],['clipi:web:'+remoteRoom,true,false]);
    }
    const senderA='pi:viewer-a';
    await enter('pk-first',senderA,host);
    for(const [sender,recipient,roomId] of [[senderA,host,'pk-first'],[viewer,other,'pk-second']]){
      await q('INSERT INTO diamond_purchase VALUES(?,?,?,?)',sender,sender,100000,sender).run();
      const gift={gift:'أسد كليبي الملتهب',cost:70000,nonce:crypto.randomUUID(),recipient};
      const send=()=>call(sender,'paidGift',gift,'/room-control',roomId,recipient,'video');
      const result=await send();
      assert.equal(result.receipt.recipient,recipient);
      assert.deepEqual((await send()).receipt,result.receipt);
      const seen=await act(recipient,'poll');
      assert.equal(seen.giftEvents.filter(e=>e.nonce===gift.nonce).length,1);
      assert.equal((await readWallet(q,sender)).diamonds,30000);
      assert.equal((await readWallet(q,recipient)).progress,0);
    }
    for(const uid of [host,other,viewer]){
      const {pk}=await act(uid,'poll');
      assert.deepEqual([pk.first,pk.second],[70000,70000]);
    }
    const expected=[70000,70000];
    for(const [index,uid] of [host,other].entries()){
      await q('INSERT INTO diamond_purchase VALUES(?,?,?,?)','pk-self-'+index,uid,90000,'self-support-'+index).run();
      const selfGift={nonce:crypto.randomUUID(),recipient:uid,gift:'قلب الأسد الذهبي',cost:90000};
      const first=await act(uid,'paidGift',selfGift);
      assert.equal(first.receipt.diamonds,90000);
      assert.deepEqual((await act(uid,'paidGift',selfGift)).receipt,first.receipt);
      assert.equal((await act(uid,'paidGift',{...selfGift,nonce:crypto.randomUUID()})).status,409);
      assert.equal((await readWallet(q,uid)).diamonds,0);
      expected[index]+=90000;
      for(const observer of [host,other,viewer]){
        const {pk}=await act(observer,'poll');
        assert.deepEqual([pk.first,pk.second],expected);
      }
    }
    assert.equal((await act(host,'giftRecipient',{recipient:host})).recipient.uid,host);
    assert.equal((await act(viewer,'giftRecipient',{recipient:viewer})).status,409);
    await act(host,'pkEnd',{id:invitation.id});
    assert.equal((await act(viewer,'poll')).pk.state,'finished');
  });
  for(const [platform,mobile] of [['Pi',false],['Android',true]])await t.test(platform+' video rooms keep guest calls and PK mutually exclusive',async()=>{
    const left=platform+'-guest-pk-left',right=platform+'-guest-pk-right',guest=platform+'-guest-pk-viewer';
    const act=(room,uid,op,extra={})=>call(uid,op,extra,'/room-control',room,room,'video',{network:'mainnet',mobile});
    await act(left,left,'join');
    await act(right,right,'join');
    await act(left,guest,'join');
    await act(left,guest,'request',{callMode:'video'});
    assert.equal((await act(left,left,'approve',{uid:guest})).status,200);
    const invitation=(await act(left,left,'pkInvite',{targetRoom:right})).challenge;
    assert.equal((await act(right,right,'pkAccept',{id:invitation.id})).status,409);
    await act(left,guest,'stepDown');
    await act(left,guest,'request',{callMode:'audio'});
    assert.equal((await act(right,right,'pkAccept',{id:invitation.id})).status,200);
    assert.equal((await act(left,left,'approve',{uid:guest})).status,409);
    assert.equal((await act(left,guest,'request',{callMode:'video'})).status,409);
    await act(right,right,'pkEnd',{id:invitation.id});
    assert.equal((await act(left,left,'approve',{uid:guest})).status,200);
  });
  await t.test('new hosts play another PK round on the same connection',async()=>{
    const q=await roomStore(db);
    const left='series-left',right='series-right';
    const act=(uid,op,extra={})=>call(uid,op,{series:true,...extra},'/room-control',uid,uid,'video',{network:'mainnet'});
    await act(left,'join');
    await act(right,'join');
    await q("INSERT INTO android_owner_number(uid,number) VALUES(?,?)",right,'7654321').run();
    const listing=await act(left,'pkList',{query:'٧٦٥٤٣٢١',picker:true});
    assert.deepEqual(listing.hosts.map(({uid,number})=>[uid,number]),[[right,'7654321']]);
    const invite=(await act(left,'pkInvite',{targetRoom:right})).challenge;
    const accepted=(await act(right,'pkAccept',{id:invite.id})).challenge;
    assert.equal(accepted.series,true);
    assert.equal(accepted.round,1);
    assert.equal(accepted.expires,accepted.started+300);

    const first=await pkSnapshot(q,left,accepted.started+1);
    assert.equal(first.id,invite.id);
    for(let seen=accepted.started+60;seen<=accepted.expires;seen+=60)
      await q('UPDATE room_member SET seen=? WHERE room IN (?,?)',seen,left,right).run();
    await q("INSERT INTO phone_trial_gift(sender,nonce,room,recipient,gift,cost) VALUES('series-giver','series-gift',?,?,?,10)",right,right,'وردة حمراء').run();
    await q("UPDATE pk_trial_gift_clock SET stamp=? WHERE sender='series-giver'",accepted.expires-1).run();
    const second=await pkSnapshot(q,right,accepted.expires);
    assert.equal(second.id,invite.id);
    assert.equal(second.state,'active');
    assert.equal(second.round,2);
    assert.equal(second.expires,accepted.expires+300);
    assert.deepEqual({...second.previousRound},{round:1,first:0,second:0});
    assert.deepEqual([second.first,second.second],[0,0]);

    assert.equal((await act(right,'pkEnd',{id:invite.id})).status,200);
    assert.equal((await pkSnapshot(q,left,Math.floor(Date.now()/1000))).state,'finished');
  });
  await t.test('trial gifts retain effects and debits but never score or create earnings',async t=>{
    const q=await roomStore(db);
    sql.exec('SAVEPOINT trial_pk');
    t.after(()=>sql.exec('ROLLBACK TO trial_pk; RELEASE trial_pk'));
    const left='trial-pk-host-a',right='trial-pk-host-b',viewer='trial-pk-viewer';
    const pushed=[];
    const act=(uid,op,extra={})=>call(uid,op,{trialGifts:true,...extra},'/room-control',
      uid===left?'trial-pk-left':'trial-pk-right',uid===left?left:right,'video',{mobile:true,notifyGift:async event=>pushed.push(event),waitUntil:()=>{}});
    for(const uid of [left,right,viewer]){
      const joined=await act(uid,'join',{fastVideoJoin:true});
      assert.equal(joined.status,200);
      if(uid===viewer){
        assert.equal(joined.bootstrap,true);
        assert.equal(joined.media.canPublish,false);
        assert.equal((await act(uid,'poll')).bootstrap,undefined);
      }
      await q('INSERT INTO phone_trial_grant(actor,nonce,uid,number,diamonds) VALUES(?,?,?,?,700000)',
        'host',crypto.randomUUID(),uid,'12345').run();
    }
    const giftTo=recipient=>({recipient,nonce:crypto.randomUUID(),gift:'أسد كليبي الملتهب',cost:70000});
    const early=giftTo(right);
    assert.equal((await act(viewer,'phoneTrialGift',early)).status,200);
    assert.deepEqual(pushed.at(-1),{id:pushed.at(-1).id,sender:viewer,nonce:early.nonce,gift:early.gift,
      recipient:right,senderName:viewer,recipientName:right,total:early.cost,quantity:1,trial:true});
    assert.equal((await act(right,'phoneTrialGift',giftTo(right))).status,409);
    const challenge=(await act(left,'pkInvite',{targetRoom:'trial-pk-right'})).challenge;
    assert.equal((await act(right,'pkAccept',{id:challenge.id})).status,200);
    async function expectScores(first,second){
      for(const uid of [left,right,viewer]){
        const {pk}=await act(uid,'poll');
        assert.deepEqual([pk.first,pk.second],[first,second]);
      }
    }
    await expectScores(0,0);
    assert.equal((await act(viewer,'phoneTrialGift',early)).status,200);
    await expectScores(0,0);
    assert.equal((await act(viewer,'phoneTrialGift',giftTo(viewer))).status,400);
    for(const [sender,recipient] of [[left,left],[right,right],[viewer,right]]){
      const gift=giftTo(recipient);
      const sent=await act(sender,'phoneTrialGift',gift);
      assert.equal(sent.status,200);
      assert.equal(sent.receipt.trial,true);
      assert.deepEqual(await act(sender,'phoneTrialGift',gift),sent);
      const received=await act(recipient,'poll');
      assert.equal(received.giftEvents.filter(event=>event.nonce===gift.nonce).length,1);
    }
    await expectScores(0,0);
    assert.equal((await act(left,'poll')).supportBalance,630000);
    assert.equal((await act(right,'poll')).supportBalance,630000);
    assert.equal((await act(viewer,'poll')).supportBalance,560000);
    for(const host of [left,right])assert.equal((await readPhoneGiftEarnings(q,host,false)).hostUnits,0);
    const paid=giftTo(right);
    await q('INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES(?,?,?,?)',
      'store:pk-dual-paid',viewer,175000,'pk-dual-paid').run();
    assert.equal((await act(right,'paidGift',giftTo(right))).status,403);
    const paidReceipt=await act(viewer,'paidGift',paid);
    assert.equal(paidReceipt.status,200);
    assert.deepEqual(await act(viewer,'paidGift',paid),paidReceipt);
    const balances=await act(viewer,'poll',{dualGifts:true});
    assert.equal(balances.supportBalance,560000);
    assert.equal(balances.paidSupportBalance,105000);
    assert.equal(balances.paidGiftEvents.filter(event=>event.nonce===paid.nonce).length,1);
    assert.equal(balances.giftEvents.some(event=>event.nonce===paid.nonce),false);
    assert.equal((await act(viewer,'poll')).paidGiftEvents,undefined);
    assert.equal((await readPhoneGiftEarnings(q,right,false)).hostUnits,4900000);
    await expectScores(0,70000);
    assert.equal((await act(right,'pkEnd',{id:challenge.id})).status,200);
    assert.equal((await act(right,'phoneTrialGift',giftTo(right))).status,409);
    const rematch=(await act(left,'pkInvite',{targetRoom:'trial-pk-right'})).challenge;
    await q('UPDATE pk_gift_clock SET stamp=0 WHERE nonce=?',paid.nonce).run();
    assert.equal((await act(right,'pkAccept',{id:rematch.id})).status,200);
    await expectScores(0,0);
    await act(right,'pkEnd',{id:rematch.id});
    assert.equal((await act(right,'phoneTrialGift',{...giftTo(right),quickGifts:true})).status,200);
    assert.equal((await act(viewer,'phoneTrialGift',{...giftTo(viewer),quickGifts:true})).status,400);
  });
  for(const type of ['audio','video']){
    await t.test(type+' room admins manage the room, while host and unrelated rooms stay protected',async t=>{
      const q=await roomStore(db),room='role-'+type,owner='role-owner',admin='room-manager',guest='role-listener';
      sql.exec('SAVEPOINT room_roles');t.after(()=>sql.exec('ROLLBACK TO room_roles; RELEASE room_roles'));
      const act=(uid,op,extra={},id=room)=>call(uid,op,extra,'/room-control',id,owner,type);
      for(const uid of [owner,admin,guest])await act(uid,'join');
      for(const [a,b] of [[owner,admin],[admin,owner],[admin,guest],[guest,admin]])await q('INSERT OR IGNORE INTO short_follow VALUES(?,?)',a,b).run();
      assert.equal((await act(guest,'setRoomAdmin',{uid:guest,enabled:true})).status,403);
      assert.equal((await act(owner,'setRoomAdmin',{uid:guest,enabled:true})).status,403);
      assert.equal((await act(owner,'setRoomAdmin',{uid:admin,enabled:true})).ok,true);
      assert.deepEqual((await act(owner,'roomAdmins')).admins.map(v=>v.uid),[admin]);
      assert.equal((await act(admin,'settings',{words:['filter'],slow:5,pin:'1234',theme:'dunes'})).theme,'dunes');
      assert.deepEqual((await act(admin,'poll')).words,['filter']);
      assert.equal((await act(guest,'poll')).words,undefined);
      assert.equal((await act(admin,'inviteFriends',{uids:[guest]})).sent,1);
      assert.equal((await act(admin,'setRoomAdmin',{uid:owner,enabled:false})).status,403);
      const post=(await act(owner,'message',{text:'filter'})).chat.at(-1);
      assert.equal((await act(admin,'deleteMessage',{id:post.id})).status,403);
      assert.equal((await act(admin,'pinMessage',{id:post.id})).status,403);
      const other=(await act(guest,'message',{text:'ordinary comment'})).chat.at(-1);
      assert.equal((await act(admin,'pinMessage',{id:other.id})).pinned.id,other.id);
      assert.equal((await act(admin,'deleteMessage',{id:other.id})).chat.some(v=>v.id===other.id),false);
      for(const op of ['mute','kick','eject','demote','ban'])assert.equal((await act(admin,op,{uid:owner})).status,403);
      if(type==='audio'){
        for(const slot of [0,1,2,3,4,5,6,7,8,0,4]){
          await act(owner,'move',{slot});
          for(const action of ['mute','demote','eject'])assert.equal((await act(admin,action,{uid:owner})).status,403);
          assert.equal((await act(admin,'slot',{slot,locked:true})).status,403);
          assert.equal((await act(owner,'poll')).lockedSlots.includes(slot),false);
        }
        assert.equal((await act(admin,'slot',{slot:2,locked:true})).lockedSlots.includes(2),true);
        assert.equal((await act(admin,'settings',{micFree:false,locked:true})).micFree,false);
        assert.equal((await act(owner,'poll')).people.find(row=>row.uid===owner).seat,4);
      }
      const unrelated=room+'-other';await act(owner,'join',{},unrelated);await act(admin,'join',{},unrelated);
      assert.equal((await act(admin,'settings',{slow:0},unrelated)).status,403);
      await act(owner,'setRoomAdmin',{uid:admin,enabled:false});
      assert.equal((await act(admin,'settings',{slow:0})).status,403);
    });
  }
  await t.test('reopening a broadcast keeps its ledger, donors and mic permissions independent of new rooms',async t=>{
    const q=await roomStore(db);
    sql.exec('SAVEPOINT room_history');
    t.after(()=>sql.exec('ROLLBACK TO room_history; RELEASE room_history'));
    const root='original-room',separate='another-room',owner='walid';
    const act=(room,uid,op,input={})=>call(uid,op,input,'/room-control',room,owner);
    const total=async room=>(await act(room,owner,'hostCard',{roomTotal:true})).roomTotal;
    const gift=sql.prepare('INSERT OR IGNORE INTO paid_room_gift(sender,nonce,room,host,gift,cost,hostUnits) VALUES(?,?,?,?,?,?,0)');
    await act(root,owner,'join');
    await act(root,'alice','join',{name:'Alice'});
    await act(root,'bob','join',{name:'Bob'});
    await act(root,owner,'settings',{pin:'2468',locked:true});
    assert.equal(await total(root),0);
    gift.run('alice','g1',root,owner,'rose',650);
    gift.run('bob','g2',root,'alice','rose',100);
    await act(root,'alice','leave');await act(root,'bob','leave');
    assert.equal(await total(root),750);
    await act(root,owner,'leave');
    const next=await reserveBroadcast(q,root,owner);
    assert.equal(await reserveBroadcast(q,root,owner),next);
    await act(next,owner,'join');
    assert.equal(await total(next),750);
    const session=async (room,uid=owner,mobile=false)=>(await call(uid,'hostCard',{sessionTotal:true},'/room-control',room,owner,'audio',{mobile})).sessionTotal;
    assert.equal(await session(next),0);

    assert.equal((await act(next,'bob','join')).status,403);
    assert.equal((await act(next,'bob','join',{pin:'2468',name:'Bob'})).locked,true);
    gift.run('bob','g3',next,owner,'rose',50);
    gift.run('bob','g3',next,owner,'rose',50);
    assert.equal(await total(next),800);
    // All recipients count, duplicate paid nonces do not, and the live
    // current-session metric never includes earlier broadcasts or balances.
    gift.run('alice','session-peer',next,'bob','rose',75);
    sql.prepare('INSERT INTO moral_support_activity(uid,nonce,room,recipient,gift,delta) VALUES(?,?,?,?,?,?)').run('alice','session-moral',next,'bob','rose',-25);
    sql.prepare('INSERT INTO moral_support_activity(uid,nonce,delta) VALUES(?,?,?)').run('alice','session-grant',9000);
    assert.equal(await session(next),125);
    assert.equal(await session(next,'bob'),125);
    sql.prepare("INSERT INTO paid_room_gift(sender,nonce,room,host,gift,cost,hostUnits,wallet_scope) VALUES(?,?,?,?,?,?,0,'phone')").run('phone','session-phone',next,owner,'rose',90);
    sql.prepare('INSERT INTO phone_trial_gift(sender,nonce,room,recipient,gift,cost) VALUES(?,?,?,?,?,?)').run('phone','session-trial',next,'bob','rose',30);
    assert.equal(await session(next),215);
    assert.equal(await session(next,owner,true),215);
    sql.prepare('INSERT INTO diamond_gift(sender,nonce,room,recipient,gift,cost) VALUES(?,?,?,?,?,?)').run('pi:legacy','legacy-pi',next,'bob','rose',20);
    sql.prepare('INSERT INTO support_gift(sender,nonce,room,recipient,cost) VALUES(?,?,?,?,?)').run('pi:legacy','legacy-pi',next,'bob',10);
    assert.equal(await session(next),215); // Neither unverified historical receipt is real support.
    assert.equal(await session(next,owner,true),215);
    sql.exec("DELETE FROM diamond_gift WHERE nonce='legacy-pi'; DELETE FROM support_gift WHERE nonce='legacy-pi'");

    const sessionPeople=await act(next,owner,'hostCard',{sessionSupporters:true,sessionTotal:true});
    assert.equal(sessionPeople.sessionTotal,215);
    assert.deepEqual(sessionPeople.sessionSupporters.people.map(({uid,amount})=>[uid,amount]),[['alice',75],['bob',50],['phone',90]]);
    assert.equal((await act(next,'stranger','hostCard',{sessionSupporters:true})).status,403);
    // Roll back extra rows before existing historical room assertions.
    sql.exec("DELETE FROM paid_room_gift WHERE nonce IN ('session-peer','session-phone'); DELETE FROM moral_support_activity WHERE nonce IN ('session-moral','session-grant'); DELETE FROM phone_trial_gift WHERE nonce='session-trial'");

    assert.deepEqual((await act(next,owner,'hostCard',{supporters:true})).supporters.people.map(p=>p.name),['Alice','Bob']);
    const third=await reserveBroadcast(q,next,owner);
    await act(third,owner,'join');
    assert.equal(await total(third),800);
    assert.deepEqual((await act(third,owner,'hostCard',{sessionSupporters:true})).sessionSupporters.people,[]);
    await act(separate,owner,'join');
    assert.equal(await total(separate),0);
    assert.deepEqual((await act(separate,owner,'hostCard',{supporters:true})).supporters.people,[]);
    for(let i=0;i<45;i++)gift.run('donor'+String(i).padStart(2,'0'),'x',third,owner,'rose',10);
    const currentFirst=await act(third,owner,'hostCard',{sessionSupporters:true});
    const currentSecond=await act(third,owner,'hostCard',{sessionSupporters:true,after:currentFirst.sessionSupporters.next});
    assert.equal(currentFirst.sessionTotal,450);assert.equal(currentFirst.sessionSupporters.people.length,40);
    assert.equal(currentSecond.sessionSupporters.people.length,5);assert.equal(currentSecond.sessionSupporters.next,null);
    assert.equal([...currentFirst.sessionSupporters.people,...currentSecond.sessionSupporters.people].reduce((sum,p)=>sum+p.amount,0),450);
    assert.equal((await act(third,owner,'hostCard',{sessionSupporters:true,after:42})).status,400);
    const page=async after=>(await act(third,owner,'hostCard',{supporters:true,after})).supporters;
    const first=await page(''),second=await page(first.next);
    assert.equal(first.people.length,40);
    assert.equal(second.next,null);
    assert.equal(new Set([...first.people,...second.people].map(p=>p.uid)).size,47);
    assert.equal((await act(third,'stranger','hostCard',{supporters:true})).status,403);
  });
  await t.test('host cards separate room totals from lifetime received and sent diamonds',async t=>{
    await roomStore(db);
    sql.exec('SAVEPOINT host_card');
    t.after(()=>sql.exec('ROLLBACK TO host_card; RELEASE host_card'));
    const owner='card-owner',viewer='card-guest',room='card-audio';
    const action=(uid,op,extra={})=>call(uid,op,extra,'/room-control',room,owner);
    await action(owner,'join',{avatar:'🌸'});
    assert.equal((await action(viewer,'hostCard',{details:true})).status,403);
    await action(viewer,'join');
    assert.deepEqual(await action(viewer,'hostCard',{includeAvatar:true}),{status:200,avatar:'🌸'});
    const read=async()=>({...((await action(viewer,'hostCard',{details:true,ownerUid:viewer})).totals)});
    assert.deepEqual(await read(),{room:0,received:0,sent:0});
    const paid=sql.prepare('INSERT OR IGNORE INTO paid_room_gift(sender,nonce,room,host,gift,cost,hostUnits) VALUES(?,?,?,?,?,?,0)');
    paid.run(viewer,'a',room,owner,'gift',950);
    paid.run(viewer,'a',room,owner,'gift',950);
    paid.run('donor','a',room,viewer,'gift',1500);
    paid.run(owner,'b',room,viewer,'gift',350);
    paid.run(owner,'c','card-video',viewer,'gift',2000);
    paid.run(owner,'d','short/clip','','gift',500);
    paid.run('donor','b','card-video',owner,'gift',50);
    // Restored duplicate receipts retain the current ledger value.
    const old=sql.prepare('INSERT INTO diamond_gift VALUES(?,?,?,?,?,?)');
    old.run(viewer,'a',room,owner,'gift',950);
    old.run('legacy','e',room,owner,'gift',100);
    const support=sql.prepare('INSERT INTO support_gift VALUES(?,?,?,?,?)');
    support.run('legacy','e',room,owner,100);
    support.run('legacy','f',room,owner,50);
    assert.deepEqual(await read(),{room:2800,received:1000,sent:2350});
    await action(owner,'stepDown');
    assert.deepEqual(await read(),{room:2800,received:1000,sent:2350});
    assert.equal((await action(viewer,'hostCard',{session:crypto.randomUUID(),details:true})).status,403);
  });
  await t.test('founder-granted interaction gifts in both editions animate but only paid receipts count',async t=>{
    const q=await roomStore(db);
    sql.exec('SAVEPOINT real_support_fixture');
    t.after(()=>sql.exec('ROLLBACK TO real_support_fixture; RELEASE real_support_fixture'));
    const room='real-support-fixture',owner='real-support-host',pi='pi:real-support-viewer',phone='real-support-phone',piRecipient='pi:real-support-host';
    const founder='pi:real-support-founder',json=(body,status=200)=>({status,...body});
    await q('INSERT INTO clipi_app_owner(uid) VALUES(?)',founder).run();
    await q('INSERT INTO public_numbers(number,uid,cost) VALUES(?,?,0),(?,?,0)','84731101',pi,'84731102',phone).run();
    const act=(uid,op,extra={},mobile=false)=>call(uid,op,{...(mobile?{trialGifts:true,dualGifts:true}:{}),...extra},'/room-control',room,owner,'audio',{network:'mainnet',mobile});
    for(const [uid,mobile] of [[owner,true],[pi,false],[phone,true],[piRecipient,false]])assert.equal((await act(uid,'join',{},mobile)).status,200);
    const piGrant={op:'piOwnerGrantDiamonds',uid:pi,number:'84731101',diamonds:100000,token:crypto.randomUUID()};
    const phoneGrant={op:'phoneTrialGrant',uid:phone,number:'84731102',diamonds:100000,nonce:crypto.randomUUID()};
    assert.equal((await piOwnerAction(q,founder,piGrant,{CLIPI_OWNER_UID:'host',PI_GIFTS_DB:db},json)).status,200);
    assert.equal((await phoneTrialGrant(q,'host','host',phoneGrant,json)).status,200);
    const totals=async()=>Promise.all([act(pi,'hostCard',{roomTotal:true,sessionTotal:true,details:true,supporters:true}),act(phone,'hostCard',{roomTotal:true,sessionTotal:true,details:true,supporters:true},true)]);
    const assertTotals=async expected=>{
      for(const data of await totals()){
        assert.equal(data.roomTotal,expected);assert.equal(data.sessionTotal,expected);assert.equal(data.totals.received,expected/2);
        assert.equal(data.supporters.people.length,expected?2:0);
      }
    };
    await assertTotals(0);
    const gift=(recipient=owner)=>({gift:'وردة الحب',cost:10,recipient,nonce:crypto.randomUUID()});
    const moralGift=gift(piRecipient),trialGift=gift();
    const portrait=await act(pi,'giftRecipient',{recipient:owner});assert.equal(portrait.recipient.uid,owner);assert.equal(portrait.giftAllowed,false);
    for(const [uid,op,d,mobile] of [[pi,'moralGift',gift(owner),false],[phone,'phoneTrialGift',gift(piRecipient),true],[pi,'paidGift',gift(owner),false],[phone,'paidGift',gift(piRecipient),true]])assert.equal((await act(uid,op,d,mobile)).code,'GIFT_EDITION_MISMATCH');
    const moral=await act(pi,'moralGift',moralGift),trial=await act(phone,'phoneTrialGift',trialGift,true);
    assert.equal(moral.receipt.moral,true);assert.equal(trial.receipt.trial,true);
    assert.deepEqual(await act(pi,'moralGift',moralGift),moral);
    assert.deepEqual(await act(phone,'phoneTrialGift',trialGift,true),trial);
    assert.equal((await act(pi,'poll')).moralGiftEvents.filter(g=>g.nonce===moralGift.nonce).length,1);
    assert.equal((await act(phone,'poll',{},true)).giftEvents.filter(g=>g.nonce===trialGift.nonce).length,1);
    assert.equal(await interactiveBalance(q,pi),99990);
    assert.equal((await q('SELECT '+phoneTrialBalance+' AS diamonds',phone,phone,phone).first()).diamonds,99990);
    await assertTotals(0);
    assert.equal((await readWallet(q,owner,'host',false)).receivedDiamonds,0);
    assert.equal((await readWallet(q,owner,'host',true)).receivedDiamonds,0);
    assert.equal((await readPhoneGiftEarnings(q,owner,false)).hostUnits,0);
    assert.equal((await act(pi,'paidGift',gift(piRecipient))).status,409);
    assert.equal((await act(phone,'paidGift',gift(),true)).status,409);
    // Fixture credits stand in for verified Pi checkout and Play purchase, not real transactions.
    for(const [uid,credit,mobile] of [[pi,'fixture-pi-checkout',false],[phone,'store:fixture-phone-checkout',true]]){
      await q('INSERT INTO diamond_purchase(payment,uid,diamonds,txid) VALUES(?,?,?,?)',credit,uid,100,credit).run();
      const request=gift(mobile?owner:piRecipient),paid=await act(uid,'paidGift',request,mobile);
      assert.equal(paid.receipt.diamonds,10);
      assert.deepEqual(await act(uid,'paidGift',request,mobile),paid);
      assert.equal((await readWallet(q,uid,'host',mobile)).diamonds,90);
      assert.equal((await readWallet(q,uid,'host',!mobile)).diamonds,0);
    }
    await assertTotals(20);
    assert.equal(await interactiveBalance(q,pi),99990);
    assert.equal((await q('SELECT '+phoneTrialBalance+' AS diamonds',phone,phone,phone).first()).diamonds,99990);
    assert.equal((await readWallet(q,piRecipient,'host',false)).receivedDiamonds,10);
    assert.equal((await readWallet(q,owner,'host',true)).receivedDiamonds,10);
    assert.equal((await readPhoneGiftEarnings(q,owner,false)).hostUnits,700);
  });
  await t.test('room chat settings, word filtering and pinned deletion persist across sessions',async()=>{
    const room='audit-room',owner='audit-host',viewer='audit-viewer';
    const action=(uid,op,extra={})=>call(uid,op,extra,'/room-control',room,owner);
    await action(owner,'join');await action(viewer,'join');
    assert.equal((await action(viewer,'settings',{slow:5})).status,403);
    await action(owner,'settings',{slow:15,words:['blocked']});
    const state=await action(viewer,'poll');
    assert.equal(state.slow,15);
    assert.equal(state.words,undefined);
    assert.equal((await action(viewer,'message',{text:'BLOCKED phrase'})).status,422);
    const twins=await Promise.all(['hello','again'].map(text=>action(viewer,'message',{text})));
    assert.deepEqual(twins.map(r=>r.status).sort(),[200,429]);
    const first=twins.find(r=>r.status===200).chat[0];
    assert.equal((await action(viewer,'pinMessage',{id:first.id})).status,403);
    await action(owner,'pinMessage',{id:first.id});
    assert.equal((await action(viewer,'poll')).pinned.id,first.id);
    await action(viewer,'deleteMessage',{id:first.id});
    await action(owner,'message',{text:'welcome'});
    assert.equal((await action(owner,'poll')).pinned,null);
    assert.equal((await action(owner,'poll')).chatRevision,2);
    await action(owner,'settings',{slow:0,words:[]});
    assert.equal((await action(viewer,'message',{text:'blocked'})).status,200);
  });
  await t.test('support cases are scoped, retryable and visible to the operator',async()=>{
    const q=await roomStore(db);
    const run=(uid,input)=>supportCase(q,uid,'operator',input,(body,status=200)=>({...body,status}));
    const req={op:'caseCreate',kind:'purchase',detail:'Unexpected amount',subject:'receipt-123',id:crypto.randomUUID()};
    const r=await run('requester',req);
    assert.equal(r.id,req.id);
    assert.equal((await run('requester',req)).id,r.id);
    assert.equal((await run('other',{op:'caseList'})).cases.length,0);
    assert.equal((await run('other',{op:'caseQueue'})).status,403);
    assert.equal((await run('other',{op:'caseReviewed',id:r.id})).status,403);
    assert.equal((await run('operator',{op:'caseQueue'})).cases[0].subject,'receipt-123');
    await run('operator',{op:'caseReviewed',id:r.id});
    assert.equal((await run('requester',{op:'caseList'})).cases[0].state,'reviewed');
    const deletion={...req,id:crypto.randomUUID(),kind:'deletion'};
    const [a,b]=await Promise.all([run('requester',deletion),run('requester',{...deletion,id:crypto.randomUUID()})]);
    assert.equal(a.id,b.id);
    await run('operator',{op:'caseReviewed',id:a.id});
    assert.equal((await run('requester',{op:'caseList'})).deletion,a.id);
  });
  for(const type of ['audio','video']){
    await t.test(type+' gifts go to the chosen listener or default host exactly once',async t=>{
      sql.exec('SAVEPOINT gift_recipient');
      t.after(()=>sql.exec('ROLLBACK TO gift_recipient; RELEASE gift_recipient'));
      const host=type+'-gifter-host',sender=type+'-sender',listener=type+'-audience';
      const room=type+'-gift-room',q=await roomStore(db);
      const act=(uid,op,extra={})=>call(uid,op,extra,'/room-control',room,host,type);
      const gift={gift:'أسد كليبي الملتهب',cost:70000,nonce:crypto.randomUUID()};
      await act(host,'join');
      await act(sender,'join');
      await act(listener,'join',{avatar:'🌱'});
      await q('INSERT INTO diamond_purchase VALUES(?,?,?,?)',room,sender,200000,room).run();
      assert.equal((await act(sender,'giftRecipient',{recipient:listener})).recipient.avatar,'🌱');
      assert.equal((await act(sender,'paidGift',gift)).receipt.recipient,host);
      const chosen={...gift,nonce:crypto.randomUUID(),recipient:listener};
      const [one,two]=await Promise.all([act(sender,'paidGift',chosen),act(sender,'paidGift',chosen)]);
      assert.equal(one.receipt.recipient,listener);
      assert.deepEqual(two.receipt,one.receipt);
      assert.equal((await readWallet(q,listener)).receivedDiamonds,70000);
      assert.equal((await readWallet(q,host)).receivedDiamonds,70000);
      assert.equal((await act(host,'hostCard',{roomTotal:true})).roomTotal,140000);
      await act(listener,'leave');
      assert.equal((await act(sender,'paidGift',{...chosen,nonce:crypto.randomUUID()})).status,409);
      assert.equal((await act(sender,'giftRecipient',{recipient:listener})).status,409);
      assert.equal((await act(sender,'paidGift',{...gift,recipient:sender})).status,400);
      assert.equal((await readWallet(q,sender)).diamonds,60000);
    });
  }
  await t.test('microphone permission follows the chosen seat and only app staff moderates the host',async t=>{
    const q=await roomStore(db),room='mic-permission',owner='mic-owner';
    sql.exec('SAVEPOINT micAccess');t.after(()=>sql.exec('ROLLBACK TO micAccess; RELEASE micAccess'));
    const act=(uid,op,extra={})=>call(uid,op,extra,'/room-control',room,owner);
    await q('INSERT INTO room_admin VALUES(?,?)',room,'mod').run();
    await q('INSERT INTO clipi_app_admin VALUES(?)','staff').run();
    for(const uid of [owner,'mod','staff','guest','host'])await act(uid,'join');
    assert.equal((await act('guest','poll')).micFree,true);
    assert.equal((await act('mod','poll')).roomAdmin,true);
    assert.equal((await act('mod','poll')).appStaff,false);
    assert.equal((await act('staff','poll')).appStaff,true);
    assert.equal((await act('guest','settings',{micFree:false})).status,403);
    assert.equal((await act(owner,'settings',{micFree:false})).micFree,false);
    assert.equal((await act('guest','move',{slot:2})).status,409);
    assert.equal((await call('unjoined','token',{session:null},'/token',room,owner)).status,403);
    assert.equal((await act('guest','request',{slot:2})).people.find(p=>p.uid==='guest').seat,0);
    assert.equal((await act('guest','settings',{roomAdmin:true,micFree:true})).status,403);
    let data=await act('guest','request',{slot:2,permissionOnly:true});
    assert.equal(data.people.find(p=>p.uid==='guest').seat,0);
    assert.equal((await act('guest','approve',{uid:'guest'})).status,403);
    data=await act('mod','approve',{uid:'guest'});
    assert.equal(data.people.find(p=>p.uid==='guest').seat,2);
    await act('guest','stepDown');
    await act('guest','request',{slot:6,permissionOnly:true});await act('mod','reject',{uid:'guest'});
    assert.equal((await act('mod','approve',{uid:'guest'})).status,409);
    await act(owner,'move',{slot:4});
    for(const op of ['eject','kick','demote','mute'])assert.equal((await act('mod',op,{uid:owner})).status,403);
    assert.equal((await act('staff','mute',{uid:owner})).people.find(p=>p.uid===owner).muted,1);
    await act('host','unmute',{uid:owner});
    assert.equal((await act('host','demote',{uid:owner})).people.find(p=>p.uid===owner).seat,-1);
    await act(owner,'settings',{micFree:true});
    assert.equal((await act('guest','move',{slot:3})).people.find(p=>p.uid==='guest').seat,3);
    assert.equal((await act('staff','eject',{uid:owner})).status,200);
    assert.equal((await act(owner,'poll')).status,403);
  });
  for(const type of ['audio','video']){
    await t.test(type+' invitations use mutual friends, opt-in and a private recipient inbox',async t=>{
      const q=await roomStore(db),owner='invitations-host',room=type+'-invitations';
      sql.exec('SAVEPOINT invitations');t.after(()=>sql.exec('ROLLBACK TO invitations; RELEASE invitations'));
      const follow=(a,b)=>q('INSERT OR IGNORE INTO short_follow VALUES(?,?)',a,b).run();
      function friend(uid){follow(uid,owner);follow(owner,uid)}
      friend('a-friend');friend('b-friend');follow('follower',owner);
      const act=(uid,op,extra={},id=room)=>call(uid,op,extra,'/room-control',id,owner,type);
      const inbox=async uid=>(await invitationInbox(q,uid,{op:'roomInviteInbox'},x=>x)).invitations;
      await act(owner,'join');await act('follower','join',{inviteFriends:true});
      assert.equal((await inbox('a-friend')).length,0);
      assert.equal((await act('follower','inviteFriends',{all:true})).status,403);
      assert.equal((await act('follower','inviteAtStart')).status,403);
      assert.deepEqual((await act(owner,'inviteChoices')).friends.map(p=>p.uid),['a-friend','b-friend']);
      assert.deepEqual((await act(owner,'inviteFriends',{uids:['a-friend','follower']})).invited,['a-friend']);
      assert.equal((await inbox('b-friend')).length,0);
      assert.equal((await inbox('follower')).length,0);
      assert.equal((await inbox('a-friend'))[0].room,room);
      await invitationInbox(q,'a-friend',{op:'dismissRoomInvite',room},x=>x);
      assert.equal((await inbox('a-friend')).length,0);
      await act(owner,'join',{},room+'-new');
      assert.equal((await inbox('b-friend')).length,0);
      await act(owner,'inviteAtStart',{},room+'-new');
      assert.equal((await inbox('a-friend'))[0].room,room+'-new');
      assert.equal((await inbox('b-friend'))[0].room,room+'-new');
      friend('new-friend');await act(owner,'inviteAtStart',{},room+'-new');
      assert.equal((await inbox('new-friend')).length,0);
      assert.equal((await inbox('follower')).length,0);
      await act(owner,'leave',{},room+'-new');
      assert.equal((await inbox('b-friend')).length,0);
    });
  }
  await t.test('moves preserve occupancy, microphone permissions and gifts including the main mic',async()=>{
    const room='moving-mics',host='owner',guest='speaker',other='listener';
    const act=(uid,op,args={},path='/room-control')=>call(uid,op,args,path,room,host);
    const seat=(state,uid)=>state.people.find(p=>p.uid===uid).seat;
    const publisher=async uid=>(await act(uid,'token',{},'/token')).publisher;
    await act(host,'join');
    await act(guest,'join');
    await act(other,'join');
    assert.equal((await act(guest,'move',{slot:0})).status,409);
    assert.equal(seat(await act(host,'move',{slot:3}),host),3);
    assert.equal(seat(await act(guest,'move',{slot:0}),guest),9);
    assert.equal((await act(host,'move',{slot:0})).status,409);
    assert.equal(seat(await act(host,'poll'),host),3);
    assert.equal(await publisher(guest),true);
    assert.equal((await act(other,'giftRecipient',{recipient:guest})).recipient.uid,guest);
    const [one,two]=await Promise.all([act(guest,'move',{slot:8}),act(other,'move',{slot:8})]);
    assert.deepEqual([one.status,two.status].sort(),[200,409]);
    const current=await act(host,'poll');
    assert.equal(current.people.filter(p=>p.seat===8).length,1);
    const target=current.people.find(p=>p.seat===8).uid;
    await act(host,'mute',{uid:target});
    assert.equal(seat(await act(target,'move',{slot:2}),target),2);
    assert.equal(await publisher(target),false);
    await act(host,'unmute',{uid:target});
    assert.equal(await publisher(target),true);
    assert.equal((await act(target,'eject',{uid:host})).status,403);
    await act(host,'slot',{slot:8,locked:true});
    assert.equal((await act(host,'move',{slot:8})).status,409);
    assert.equal((await act(target,'move',{slot:8})).status,409);
    assert.equal(seat(await act(target,'poll'),target),2);
    await act(host,'demote',{uid:target});
    assert.equal((await act(other===target?guest:other,'giftRecipient',{recipient:target})).recipient.uid,target);
    await act(host,'settings',{locked:true});
    assert.equal(seat(await act(host,'poll'),host),3);
    assert.equal((await act(guest,'move',{slot:1})).status,409);
    await act(guest,'request');
    assert.equal(seat(await act(host,'approve',{uid:guest,slot:0}),guest),9);
    await act(host,'stepDown');
    assert.equal(await publisher(host),false);
    assert.equal((await act(other,'giftRecipient',{recipient:host})).recipient.uid,host);
    await act(host,'settings',{locked:false});
    visits.delete(host);
    assert.equal(seat(await act(host,'join'),host),-1);
    assert.equal(seat(await act(guest,'poll'),guest),9);
    assert.equal((await act(host,'move',{slot:0})).status,409);
    await act(host,'slot',{slot:0,locked:true});
    assert.equal(await publisher(guest),false);
    assert.equal((await act(host,'move',{slot:0})).status,409);
    await act(host,'slot',{slot:0,locked:false});
    assert.equal(seat(await act(host,'move',{slot:0}),host),9);
    await act(host,'slot',{slot:0,locked:true});
    assert.equal(await publisher(host),false);
  });
  kicks.length=0;
  assert.equal((await call('ghost-guest','join')).status,404);
  await call('host','join');
  for(const theme of ['palace','upload','default']){
    const image=theme==='upload'?'data:image/jpeg;base64,/9j/AAAA':null;
    const selected=await call('host','settings',{theme,image});
    const id='restored-'+theme;
    const restored=await call('host','join',{},'/room-control',id);
    assert.equal(restored.theme,selected.theme);
    assert.equal(sql.prepare('SELECT image FROM room_theme WHERE room=?').get(id).image,image);
    assert.equal((await call('another','join',{},'/room-control','another-room','another')).theme,'default');
  }
  for(let slot=1;slot<=8;slot++){
    const uid='speaker-'+slot;
    await call(uid,'join');
    const state=await call(uid,'request',{slot});
    assert.equal(state.people.find(p=>p.uid===uid).seat,slot);
    await call('host','mute',{uid});
    assert.equal((await call(uid,'token',{},'/token')).publisher,false);
    await call('host','unmute',{uid});
    assert.equal((await call(uid,'token',{},'/token')).publisher,true);
    await call('host','demote',{uid});
    assert.equal((await call(uid,'poll')).people.find(p=>p.uid===uid).seat,0);
    await call(uid,'request',{slot});
    assert.ok((await call('host','slot',{slot,locked:true})).lockedSlots.includes(slot));
    assert.equal((await call(uid,'request',{slot})).people.find(p=>p.uid===uid).seat,0);
    await call('host','slot',{slot,locked:false});
    await call(uid,'request',{slot});
    await call('host','eject',{uid});
    assert.equal((await call(uid,'poll')).status,403);
  }
  const audience=await call('temporary','join');
  assert.equal(audience.people.find(p=>p.uid==='temporary').seat,0);
  const temporary=await call('temporary','request',{slot:3});
  const temporarySlot=temporary.people.find(p=>p.uid==='temporary').seat;
  assert.equal((await call('temporary','slot',{slot:temporarySlot,locked:true})).status,403);
  const locked=await call('host','slot',{slot:temporarySlot,locked:true,uid:'temporary'});
  assert.deepEqual(locked.lockedSlots,[temporarySlot]);
  assert.equal(locked.people.find(p=>p.uid==='temporary').seat,0);
  await call('other','join');
  const other=await call('other','request',{slot:temporarySlot});
  assert.equal(other.people.find(p=>p.uid==='other').waiting,1);
  assert.notEqual(other.people.find(p=>p.uid==='other').seat,temporarySlot);
  await call('host','eject',{uid:'other'});
  assert.equal((await call('other','poll')).status,403);
  assert.equal((await call('other','join')).status,200);
  await call('host','ban',{uid:'other'});
  assert.equal((await call('other','join')).status,403);
  await call('host','slot',{slot:temporarySlot,locked:false});
  await call('temporary','leave');
  kicks.length=0;
  await call('first','join',{frame:true,ride:true});
  const data=await call('first','request',{slot:1});
  assert.equal(data.supportBalance,0);
  const gift={recipient:'host',cost:10,gift:'وردة حمراء',nonce:crypto.randomUUID()};
  for(const op of ['supportGift','catalogGift'])assert.equal((await call('first',op,gift)).status,409);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM paid_room_gift').get().n,0);
  assert.equal(data.chatRevision,0);
  assert.equal((await call('first','message',{text:' '})).status,400);
  const note=await call('first','message',{text:'test note'});
  assert.equal(note.chatRevision,1);
  assert.equal((await call('host','poll')).chatRevision,1);
  await call('host','deleteMessage',{id:note.chat.at(-1).id});
  assert.equal(data.people.find(p=>p.uid==='first').seat,1);
  assert.equal((await call('first','token',{},'/token')).publisher,true);
  assert.equal((await call('first','settings',{locked:true})).status,403);
  const secured=await call('host','settings',{locked:true,pin:'0123'});
  assert.equal(secured.locked,true);
  assert.equal(secured.protected,true);
  assert.equal(secured.people.find(p=>p.uid==='first').seat,0);
  assert.equal((await call('first','token',{},'/token')).publisher,false);
  assert.deepEqual(kicks,['first']);
  kicks.length=0;
  assert.equal((await call('guest','token',{session:undefined},'/token')).status,403);
  assert.equal((await call('guest','join')).pinRequired,true);
  assert.equal((await call('guest','join',{pin:'0124'})).status,403);
  assert.equal((await call('guest','token',{},'/token')).status,403);
  assert.equal((await call('guest','join',{pin:'0123'})).people.find(p=>p.uid==='guest').seat,0);
  assert.equal((await call('guest','poll',{session:crypto.randomUUID()})).status,403);
  const queued=await call('guest','request',{slot:8});
  assert.equal(queued.people.find(p=>p.uid==='guest').seat,0);
  assert.equal(queued.people.find(p=>p.uid==='guest').waiting,1);
  assert.equal((await call('guest','token',{},'/token')).publisher,false);
  await call('host','approve',{uid:'guest'});
  assert.equal((await call('guest','token',{},'/token')).publisher,true);
  await call('host','settings',{locked:true});
  assert.equal((await call('guest','token',{},'/token')).publisher,true);
  await call('host','mute',{uid:'guest'});
  assert.equal((await call('guest','token',{},'/token')).publisher,false);
  await call('host','unmute',{uid:'guest'});
  await call('host','demote',{uid:'guest'});
  assert.equal((await call('guest','token',{},'/token')).publisher,false);
  assert.equal((await call('guest','message',{text:'مرحبا'})).chat[0].text,'مرحبا');
  await call('host','kick',{uid:'guest'});
  assert.deepEqual(kicks,['guest','guest','guest']);
  assert.equal((await call('guest','join',{pin:'0123'})).status,403);
  await call('returning','join',{pin:'0123'});
  await call('returning','leave');
  visits.delete('returning');
  assert.equal((await call('returning','join')).pinRequired,true);
  assert.equal((await call('returning','join',{pin:'0123'})).status,200);
  for(let i=0;i<6;i++){
    await call('returning','leave');
    assert.equal((await call('returning','join',{pin:'0123'})).status,200);
  }
  for(let i=0;i<5;i++)assert.equal((await call('wrong-code','join',{pin:'0000'})).status,403);
  assert.equal((await call('wrong-code','join',{pin:'0000'})).status,429);
  assert.equal((await call('host','settings',{locked:false,pin:''})).locked,false);
  await call('first','request',{slot:1});
  const picked=await call('returning','request',{slot:8});
  assert.equal(picked.people.find(p=>p.uid==='returning').seat,8);
  await call('returning','leave');
  for(let i=0;i<12;i++){
    await call('u'+i,'join');
    await call('u'+i,'request',{slot:2+i%7});
  }
  const full=await call('host','poll');
  assert.equal(full.people.filter(p=>p.seat).length,8);
  await call('first','leave');
  await call('u11','request');
  assert.equal((await call('u11','token',{},'/token')).publisher,false);
  await call('host','approve',{uid:'u11'});
  assert.equal((await call('u11','token',{},'/token')).publisher,true);
  sql.prepare('UPDATE room_member SET seen=0 WHERE uid=?').run('u11');
  assert.equal((await call('u11','token',{},'/token')).status,403);
  const q=await roomStore(db);
  const buyer='pi:buyer';
  await call(buyer,'join');
  const piGiftHost='pi:gift-root-host';await call(piGiftHost,'join');
  // A real payment is never submitted by this fixture.
  const txid='a'.repeat(64), id='test-pack';
  const dto={identifier:id,user_uid:'buyer',direction:'user_to_app',network:'Pi Network',amount:50,metadata:{kind:'diamond_pack',diamonds:500,uid:buyer},status:{developer_approved:true,developer_completed:true,transaction_verified:true},transaction:{txid}};
  const originalFetch=globalThis.fetch;
  try{
    let currentBuyer='buyer';
    globalThis.fetch=async url=>Response.json(url.endsWith('/me')?{uid:currentBuyer}:dto);
    const complete=(action='complete')=>piGifts(new Request('https://example.test/pi-gifts/'+action,{method:'POST',body:JSON.stringify({kind:'diamond_pack',paymentId:id,accessToken:'mock',txid:action==='complete'?txid:undefined})}),{PI_GIFTS_NETWORK:'mainnet',PI_NETWORK_API_KEY:'mock',PI_GIFTS_DB:db},(body,status=200)=>({status,...body}));
    currentBuyer='someone-else';
    assert.equal((await complete('approve')).status,403);
    assert.equal((await readWallet(q,'pi:someone-else')).diamonds,0);
    currentBuyer='buyer';
    const direct=await piGifts(new Request('https://example.test/pi-gifts/approve',{method:'POST',body:JSON.stringify({paymentId:id})}),{PI_GIFTS_NETWORK:'mainnet',PI_NETWORK_API_KEY:'mock',PI_GIFTS_DB:db},(body,status=200)=>({status,...body}));
    assert.equal(direct.status,409);
    dto.amount=1;assert.equal((await complete()).status,403);
    dto.amount=50;
    assert.equal((await complete('approve')).approved,true);
    assert.equal((await readWallet(q,buyer)).pending.length,1);
    dto.transaction={};
    assert.equal((await complete('restore')).status,409);
    dto.transaction={txid};
    assert.equal((await complete('restore')).completed,true);
    assert.equal((await complete('restore')).completed,true);
    assert.equal((await readWallet(q,buyer)).pending.length,0);
    assert.equal((await readWallet(q,buyer)).purchases.length,1);
    assert.equal((await complete()).completed,true);
  }finally{globalThis.fetch=originalFetch}
  assert.equal((await readWallet(q,buyer)).diamonds,500);
  await q('INSERT INTO diamond_purchase VALUES(?,?,?,?)','supplement',buyer,69500,'supplement-tx').run();
  const support={recipient:piGiftHost,gift:'أسد كليبي الملتهب',cost:70000,nonce:crypto.randomUUID()};
  assert.equal((await call(buyer,'paidGift',support)).status,200);
  assert.equal((await call(buyer,'paidGift',support)).status,200);
  assert.equal((await readWallet(q,buyer)).diamonds,0);
  const hostWallet=await readWallet(q,piGiftHost);
  assert.equal(hostWallet.rewardPi,35);
  assert.equal(hostWallet.progress,0);
  sql.prepare("INSERT INTO paid_room_gift(sender,nonce,room,host,gift,cost,hostUnits) VALUES('older','old','oldroom','pi:gift-root-host','old',500,5)").run();
  sql.prepare("INSERT INTO paid_room_gift(sender,nonce,room,host,gift,cost,hostUnits) VALUES('other','next','otherroom','pi:gift-root-host','new',19500,0)").run();
  const cumulative=await readWallet(q,piGiftHost);
  assert.equal(cumulative.rewardPi,40);
  assert.equal(cumulative.progress,9500);
  assert.equal(cumulative.earningsUnits/20,0.25);
  assert.equal(hostWallet.history.length,1);
  const second='pi:second-buyer';
  await call(second,'join');
  sql.prepare('INSERT INTO diamond_purchase VALUES(?,?,?,?)').run('second-pack',second,1000000,'second-tx');
  assert.equal((await call(second,'paidGift',{recipient:piGiftHost,gift:'أسد كليبي الملتهب',cost:70000,nonce:crypto.randomUUID()})).status,200);
  assert.equal((await readWallet(q,second,'host')).diamonds,930000);
  assert.equal((await readWallet(q,second,'host')).ownerBox,undefined);
  const piTarget='pi:gift-target';await call(piTarget,'join',{avatar:'🦊'});
  const revisionBeforeGift=(await call(second,'poll')).chatRevision;
  const target=await call(second,'giftRecipient',{recipient:piTarget});
  assert.equal(target.recipient.avatar,'🦊');
  assert.equal(target.senderDiamonds,930000);
  const routed={gift:'أسد كليبي الملتهب',cost:70000,recipient:piTarget,nonce:crypto.randomUUID()};
  const credited=await call(second,'paidGift',routed);
  assert.equal(credited.status,200);
  assert.equal((await call(second,'poll')).chatRevision,revisionBeforeGift);
  assert.deepEqual(credited.receipt,{nonce:routed.nonce,recipient:routed.recipient,gift:routed.gift,diamonds:routed.cost});
  assert.deepEqual((await call(second,'paidGift',routed)).receipt,credited.receipt);
  const giftAudience=await call('host','poll');
  assert.equal(giftAudience.giftEvents.filter(e=>e.sender===second&&e.nonce===routed.nonce&&e.gift===routed.gift).length,1);
  assert.equal((await call('host','message',{text:'🎁 وردة زرقاء · 30 💎'})).giftEvents.length,giftAudience.giftEvents.length);
  assert.equal((await call(second,'paidGift',{...routed,recipient:piGiftHost})).status,409);
  assert.equal((await readWallet(q,second)).diamonds,860000);
  assert.equal((await readWallet(q,piTarget)).progress,0);
  await call('host','demote',{uid:piTarget});
  await call(piTarget,'leave');
  assert.equal((await call(second,'paidGift',{...routed,nonce:crypto.randomUUID()})).status,409);
  const ownerWallet=await readWallet(q,piGiftHost,piGiftHost);
  assert.equal(ownerWallet.progress,9500);
  assert.equal(ownerWallet.receivedDiamonds,160000);
  assert.equal(ownerWallet.ownerBox.sold,1070000);
  assert.equal((await readWallet(q,buyer)).diamonds,0);
  assert.equal((await call(buyer,'paidGift',{...support,nonce:crypto.randomUUID()})).status,409);
  const giftRoom=(uid,op,extra={})=>call(uid,op,extra,'/room-control','nine-gifts','pi:gift-host');
  const photo='data:image/jpeg;base64,/9j/AAAA';
  await giftRoom('pi:gift-host','join',{avatar:photo});
  await giftRoom(second,'join');
  for(let seat=0;seat<=8;seat++){
    const recipient=seat?'pi:gift-seat-'+seat:'pi:gift-host';
    if(seat){
      await giftRoom(recipient,'join',{avatar:photo});
      await giftRoom(recipient,'request',{slot:seat});
    }
    assert.equal((await giftRoom(second,'giftRecipient',{recipient})).recipient.avatar,photo);
    const transaction={recipient,gift:'أسد كليبي الملتهب',cost:70000,nonce:crypto.randomUUID()};
    const sent=await giftRoom(second,'paidGift',transaction);
    assert.equal(sent.receipt.recipient,recipient);
    assert.deepEqual((await giftRoom(second,'paidGift',transaction)).receipt,sent.receipt);
    assert.equal((await readWallet(q,recipient)).progress,0);
  }
  assert.equal((await readWallet(q,second)).diamonds,230000);
  assert.equal((await readWallet(q,piGiftHost)).receivedDiamonds,ownerWallet.receivedDiamonds);
  const numbers=(uid,op,number)=>account(q,uid,{op,number},100,(data,status=200)=>({...data,status}));
  const standard=await numbers('buyer','read');
  assert.match(standard.number,/^[1-9]\d{6}$/);
  assert.equal((await numbers('buyer','read')).number,standard.number);
  assert.equal((await numbers('buyer','buy','777')).status,409);
  const purchased=await numbers('buyer','buy','1122334');
  assert.equal(purchased.number,'1122334');
  assert.equal(purchased.balance,100-price('1122334'));
  assert.equal((await numbers('buyer','buy','1122334')).balance,purchased.balance);
  assert.equal((await numbers('second','buy','1122334')).status,409);
  assert.equal((await numbers('buyer','equip',standard.number)).number,standard.number);
  assert.equal((await call('first','settings',{theme:'palace'})).status,403);
  assert.equal((await call('host','settings',{theme:'palace'})).theme,'palace');
  assert.equal((await call('u1','poll')).theme,'palace');

  await t.test('a verified pack funds gifts at face value across reward milestones',async()=>{
    const uid='pi:pack-buyer',recipient='pi:gift-seat-8';
    const txid='b'.repeat(64),paymentId='target-test-pack';
    const payment={
      identifier:paymentId,user_uid:'pack-buyer',direction:'user_to_app',network:'Pi Network',amount:100,
      metadata:{kind:'diamond_pack',uid,diamonds:100000,rate:1000},transaction:{txid},
      status:{developer_approved:true,developer_completed:true,transaction_verified:true}
    };
    const fetchBeforePack=globalThis.fetch;
    try{
      globalThis.fetch=async url=>Response.json(url.endsWith('/me')?{uid:'pack-buyer'}:payment);
      const complete=()=>piGifts(new Request('https://example.test/pi-gifts/complete',{method:'POST',
        body:JSON.stringify({kind:'diamond_pack',paymentId,txid,accessToken:'fixture'})}),
        {PI_GIFTS_NETWORK:'mainnet',PI_NETWORK_API_KEY:'fixture',PI_GIFTS_DB:db},(body,status=200)=>({status,...body}));
      assert.equal((await complete()).completed,true);
      assert.equal((await complete()).completed,true);
    }finally{globalThis.fetch=fetchBeforePack}
    assert.equal((await giftRoom(uid,'join')).supportBalance,100000);
    const before=await readWallet(q,recipient);
    assert.equal(before.receivedDiamonds,70000);
    for(const [gift,cost,remaining,total,progress] of [
      ['كورفيت حمراء مشتعلة',60000,40000,130000,0]
    ]){
      const payload={recipient,gift,cost,nonce:crypto.randomUUID()};
      const result=await giftRoom(uid,'paidGift',payload);
      assert.equal(result.receipt.diamonds,cost);
      assert.equal(result.senderDiamonds,remaining);
      assert.deepEqual(await giftRoom(uid,'paidGift',payload),result);
      assert.equal((await numbers(uid,'read')).purchasedDiamonds,remaining);
      assert.equal((await giftRoom(uid,'giftRecipient',{recipient})).senderDiamonds,remaining);
      assert.equal((await readWallet(q,uid)).diamonds,remaining);
      const credited=await readWallet(q,recipient);
      assert.equal(credited.receivedDiamonds,total);
      assert.equal(credited.progress,progress);
      assert.equal(credited.rewardPi,65);
      assert.equal(credited.diamonds,before.diamonds);
    }
    assert.equal((await readWallet(q,'pi:gift-host')).receivedDiamonds,70000);
    assert.equal((await readWallet(q,second)).diamonds,230000);
  });
});

test('current and previous Pi pack receipts',async()=>{
  const {packs,validPack}=await import('./diamond-wallet.mjs');
  for(const diamonds of packs)assert.equal(validPack({rate:1000,diamonds},diamonds/1000,false),true);
  assert.equal(validPack({diamonds:1000},100,false),false);
  assert.equal(validPack({diamonds:1000},100,true),true);
  assert.equal(validPack({rate:1000,diamonds:100000},1,true),false);
});
