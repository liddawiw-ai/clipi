import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from './worker.mjs';
import {roomStore} from './room-controls.mjs';

test('Pi and mobile supervisor assignment, scoped actions, auditable decisions and live revocation',async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  function stmt(sql,args=[]){return {bind:(...a)=>stmt(sql,a),all:()=>({results:db.prepare(sql).all(...args)}),first:()=>db.prepare(sql).get(...args),run:()=>({meta:db.prepare(sql).run(...args)})}}
  const adapter={prepare:stmt,batch:entries=>entries.map(e=>e.all())},q=await roomStore(adapter);
  const owner='pi:owner',second='native-owner',mod='native-mod',reporter='pi:reporter',host='pi:host',other='pi:other';
  const env={CLIPI_OWNER_UID:owner,PI_GIFTS_DB:adapter,PI_GIFTS_NETWORK:'mainnet',FIREBASE_PROJECT_ID:'fixture',LIVEKIT_URL:'wss://example.test',LIVEKIT_API_KEY:'test',LIVEKIT_API_SECRET:'test'};
  q('INSERT INTO clipi_app_owner VALUES(?)',second).run();
  q("INSERT INTO public_numbers(number,uid,cost) VALUES('1000001',?,0),('1000002',?,0)",mod,second).run();
  const tokens=new Map([owner,second,mod,reporter,host,other,'anon'].map(uid=>[uid,'v.'+Buffer.from(JSON.stringify({sub:uid,aud:'fixture',iss:'https://securetoken.google.com/fixture',firebase:{sign_in_provider:uid.startsWith('pi:')?'custom':uid==='anon'?'anonymous':'google.com'}})).toString('base64url')+'.t']));
  const sessions=new Map(),disconnects=[];
  t.mock.method(globalThis,'fetch',async(url,opt)=>{
    if(url.includes('accounts:lookup')){const uid=[...tokens].find(([,v])=>v===JSON.parse(opt.body).idToken)?.[0];return uid?Response.json({users:[{localId:uid,createdAt:'1609459200000'}]}):new Response(null,{status:401})}
    if(url.includes('/documents/rooms/'))return Response.json({fields:{type:{stringValue:url.endsWith('video')?'video':'audio'},status:{stringValue:'open'},ownerUid:{stringValue:host}}});
    if(url.endsWith('/GetParticipant'))return new Response(null,{status:404});
    assert.ok(url.endsWith('/RemoveParticipant'));disconnects.push(JSON.parse(opt.body));return Response.json({});
  });
  async function post(uid,path,body){
    const response=await worker.fetch(new Request('https://clipi.test'+path,{method:'POST',headers:{Authorization:'Bearer '+tokens.get(uid),'Content-Type':'application/json'},body:JSON.stringify(body)}),env);
    return {...await response.json(),status:response.status};
  }
  const prefix=uid=>uid.startsWith('pi:')?'':'/mobile-community';
  const account=(uid,op,extra={})=>post(uid,prefix(uid)+'/account-number',{op,...extra});
  const room=(uid,roomId,op,extra={})=>{const key=roomId+uid;if(!sessions.has(key))sessions.set(key,crypto.randomUUID());return post(uid,prefix(uid)+'/room-control',{op,roomId,session:sessions.get(key),name:'Test',...extra})};
  const mutate=(who,enabled)=>account(who,'supervisorSet',{number:'1000001',uid:mod,enabled,token:crypto.randomUUID()});
  for(const uid of [owner,second])assert.equal((await account(uid,'supervisorAccess')).manage,true);
  assert.equal((await account(mod,'supervisorAccess')).number,'1000001');
  assert.equal((await post(owner,'/mobile-community/account-number',{op:'walletPocket'})).status,403);
  assert.equal((await post(owner,'/mobile-community/room-control',{roomId:'audio',op:'poll',session:crypto.randomUUID()})).status,403);
  const nativeAgency=(who,op,fields={})=>post(who,'/account-number',{op,...fields});
  assert.equal((await nativeAgency(second,'agencyList')).canCreate,true);
  assert.equal((await nativeAgency(mod,'agencyList')).status,403);
  assert.equal((await nativeAgency('anon','agencyList')).status,403);
  assert.equal((await nativeAgency(mod,'agencyCreate',{name:'Live team'})).status,403);
  assert.equal((await nativeAgency(owner,'agencyList')).canCreate,true);
  const createdAgency=await nativeAgency(second,'agencyCreate',{name:'Live team',agentNumber:'1000001'});
  assert.equal(createdAgency.status,200);
  assert.equal((await nativeAgency(second,'agencyDetail',{id:createdAgency.id})).canDelete,true);
  assert.equal((await nativeAgency(mod,'agencyDelete',{id:createdAgency.id,confirmedName:'Live team'})).status,403);
  assert.equal((await nativeAgency(second,'agencyDelete',{id:createdAgency.id,confirmedName:'Live team'})).deleted,true);
  assert.deepEqual((await nativeAgency(second,'agencyList')).agencies,[]);
  assert.equal((await account('anon','supervisorAccess')).status,403);
  for(const op of ['wallet','premiumComplete','buy','caseDecision'])assert.equal((await post(mod,'/mobile-community/account-number',{op})).status,403);
  assert.equal((await account(mod,'roomCover',{room:'audio'})).status,403);
  assert.equal((await mutate(reporter,true)).status,403);
  assert.equal((await account(owner,'supervisorLookup',{number:'1000002'})).owner,true);
  assert.equal((await account(owner,'supervisorLookup',{number:'1000001'})).uid,mod);
  assert.equal((await mutate(second,true)).ok,true);
  assert.equal((await account(mod,'supervisorAccess')).supervise,true);
  assert.equal((await account(mod,'supervisorRoster')).status,403);
  const moderated='test-managed-account';
  q("INSERT INTO public_numbers(number,uid,cost) VALUES('1000003',?,0)",moderated).run();
  const {supervisorAccount}=await import('./supervisors.mjs');
  const {isSuspended}=await import('./moderation.mjs');
  const action=(who,uid,fields)=>supervisorAccount(q,who,owner,{uid,op:'supervisorAccountAction',
    action:'accountFreeze',hours:24,reason:'Recorded policy violation',token:crypto.randomUUID(),...fields},
    (body,status=200)=>({body,status}));
  assert.equal((await account(mod,'supervisorAccountState',{number:'1000003'})).person.uid,moderated);
  assert.equal((await action(reporter,moderated)).status,403);
  assert.equal((await action(mod,second)).status,403);
  assert.equal((await action(second,moderated,{hours:2})).status,400);
  const tokenForFreeze=crypto.randomUUID();
  const frozen=await action(mod,moderated,{token:tokenForFreeze});
  assert.equal(frozen.status,200);
  assert.deepEqual(await action(mod,moderated,{token:tokenForFreeze}),frozen);
  assert.equal(await isSuspended(q,moderated),true);
  assert.equal((await action(second,moderated,{hours:null})).status,200);
  assert.equal((await action(mod,moderated,{action:'accountThaw'})).status,403);
  assert.equal((await action(second,moderated,{action:'accountThaw'})).status,200);
  assert.equal(await isSuspended(q,moderated),false);
  for(const hours of [168,720]){
    assert.equal((await action(second,moderated,{hours})).status,200);
    const freeze=await q('SELECT expires,event_id FROM account_freeze WHERE target=?',moderated).first();
    assert.equal((await q('SELECT expires-created AS seconds FROM supervisor_event WHERE id=?',freeze.event_id).first()).seconds,hours*3600);
    await q('UPDATE account_freeze SET expires=unixepoch()-1 WHERE target=?',moderated).run();
    assert.equal(await isSuspended(q,moderated),false);
  }
  const recharge={number:'1000001',uid:mod,diamonds:670,nonce:crypto.randomUUID()};
  assert.equal((await account(mod,'ownerDiamondRecharge',recharge)).status,403);
  assert.equal((await account(owner,'ownerDiamondRecharge',recharge)).status,403);
  assert.equal((await account(second,'ownerDiamondLookup',recharge)).account.uid,mod);
  assert.equal((await account(second,'ownerDiamondRecharge',recharge)).receipt.diamonds,670);
  assert.equal((await account(second,'ownerDiamondRecharge',recharge)).status,200);
  assert.equal((await account(mod,'walletPocket')).diamonds,670);
  assert.equal((await account(second,'ownerDiamondHistory')).recharges.length,1);
  const appoint={uid:mod,number:'1000001',active:true};
  const allocation={uid:mod,number:'1000001',diamonds:500,nonce:crypto.randomUUID()};
  const transfer={uid:second,number:'1000002',diamonds:300,method:'cliq',nonce:crypto.randomUUID()};
  assert.equal((await account(mod,'rechargeAgentAccessSet',appoint)).status,403);
  assert.equal((await account(second,'rechargeAgentAccessSet',{...appoint,uid:second})).status,400);
  assert.equal((await account(mod,'rechargeAgentTransfer',transfer)).status,403);
  assert.equal((await account(second,'rechargeAgentAllocate',allocation)).status,409);
  assert.equal((await account(second,'rechargeAgentAccessLookup',appoint)).account.active,false);
  assert.equal((await account(second,'rechargeAgentAccessSet',appoint)).account.active,true);
  assert.equal((await account(mod,'supervisorAccess')).rechargeAgent,true);
  assert.equal((await account(mod,'rechargeAgentAllocate',allocation)).status,403);
  assert.equal((await account(second,'rechargeAgentAllocate',allocation)).stock,500);
  assert.equal((await account(second,'rechargeAgentAllocate',allocation)).stock,500);
  assert.equal((await account(mod,'walletPocket')).diamonds,670);
  assert.equal((await account(mod,'rechargeAgentRecipient',transfer)).account.uid,second);
  assert.equal((await account(mod,'rechargeAgentTransfer',{...transfer,uid:mod})).status,409);
  assert.equal((await account(mod,'rechargeAgentTransfer',{...transfer,diamonds:600})).status,409);
  assert.equal((await account(mod,'rechargeAgentTransfer',{...transfer,method:undefined})).status,400);
  assert.equal((await account(mod,'rechargeAgentTransfer',transfer)).stock,200);
  assert.equal((await account(mod,'rechargeAgentTransfer',transfer)).stock,200);
  assert.equal((await account(mod,'rechargeAgentTransfer',{...transfer,diamonds:301})).status,409);
  assert.equal((await account(second,'walletPocket')).diamonds,300);
  const transfers=(await account(mod,'rechargeAgentTransfers')).recharges;
  assert.equal(transfers.length,1);
  assert.equal(transfers[0].method,'cliq');
  assert.equal((await account(second,'rechargeAgentAllocations')).recharges.length,1);
  assert.equal((await account(second,'rechargeAgentAccessSet',{...appoint,active:false})).account.active,false);
  assert.equal((await account(mod,'rechargeAgentTransfer',{...transfer,diamonds:10,nonce:crypto.randomUUID()})).status,403);
  assert.equal((await account(mod,'supervisorAccess')).rechargeAgent,false);
  assert.equal((await mutate(mod,false)).status,403);
  const clip=crypto.randomUUID(),id=crypto.randomUUID();
  q('INSERT INTO short_clip VALUES(?,?,?,?)',clip,host,'Test clip','test/key').run();
  await account(reporter,'caseCreate',{id,kind:'video',subject:clip,detail:'Report'});
  await account(reporter,'caseCreate',{id:crypto.randomUUID(),kind:'purchase',subject:'private',detail:'Purchase'});
  assert.deepEqual((await account(mod,'supervisorQueue')).cases.map(c=>c.id),[id]);
  const decide=(action,extra={})=>account(mod,'supervisorDecision',{id,action,reason:'Reviewed evidence',token:crypto.randomUUID(),...extra});
  const token=crypto.randomUUID();
  for(let i=0;i<2;i++)assert.equal((await decide('hide',{token})).ok,true);
  assert.equal((await account(reporter,'shortLookup',{clip})).clip,null);
  assert.equal((await decide('reply')).ok,true);
  assert.equal((await account(reporter,'caseList')).cases.find(r=>r.id===id).reply,'Reviewed evidence');
  assert.equal((await decide('suspend')).status,400);
  assert.equal((await decide('limitComment',{hours:25})).status,400);
  assert.equal((await decide('limitComment',{hours:24})).ok,true);
  assert.equal((await account(host,'shortComment',{clip})).status,403);
  q('INSERT INTO clipi_app_admin VALUES(?)',reporter).run();
  for(const type of ['audio','video']){
    for(const uid of [host,other,mod,owner,second,reporter])assert.equal((await room(uid,type,'join')).status,200);
    q('INSERT INTO room_admin VALUES(?,?)',type,other).run();
    const protectedUids=[owner,second,mod];
    const snapshot=await room(host,type,'poll');
    assert.deepEqual(snapshot.people.filter(p=>p.removalProtected).map(p=>p.uid).sort(),protectedUids.slice().sort());
    const before=disconnects.length;
    for(const uid of protectedUids){
      for(const actor of [host,reporter,other]){
        for(const op of ['kick','ban','eject'])assert.equal((await room(actor,type,op,{uid})).status,403);
      }
      assert.equal((await post(host,'/remove-guest',{roomId:type,uid})).status,403);
      if(uid!==mod){
        assert.equal((await room(mod,type,'supervisorLive',{action:'eject',uid,reason:'Test',token:crypto.randomUUID()})).status,403);
      }
      assert.equal((await room(uid,type,'poll')).status,200);
    }
    if(type==='audio'){
      q('UPDATE room_member SET seat=2 WHERE room=? AND uid=?',type,second).run();
      assert.equal((await room(host,type,'slot',{slot:2,locked:true})).status,403);
      assert.equal((await room(host,type,'settings',{locked:true})).status,200);
      assert.equal((await room(second,type,'poll')).people.find(p=>p.uid===second).seat,2);
    }else{
      for(const uid of [owner,second]){
        q('UPDATE room_member SET seat=1 WHERE room=? AND uid=?',type,uid).run();
        for(const actor of [host,reporter,other]){
          for(const source of ['camera','mic']){
            assert.equal((await room(actor,type,'videoGuestControl',{uid,source,locked:true})).status,403);
          }
          assert.equal((await room(actor,type,'videoCommentMute',{uid,locked:true})).status,403);
          assert.equal((await room(actor,type,'videoGuestEnd',{uid})).status,403);
        }
        assert.equal(q('SELECT 1 FROM room_video_limits WHERE room=? AND uid=?',type,uid).first(),undefined);
        q('INSERT INTO room_video_limits(room,uid,camera,mic,comments) VALUES(?,?,1,1,1)',type,uid).run();
        const posted=await room(uid,type,'message',{text:'owner message'});
        assert.equal(posted.status,200);
        const member=posted.people.find(p=>p.uid===uid);
        assert.deepEqual([member.videoCameraLocked,member.videoMicLocked,member.videoCommentsLocked],[0,0,0]);
        const {id}=posted.chat.find(m=>m.userUid===uid);
        for(const actor of [host,reporter,other]){
          assert.equal((await room(actor,type,'deleteMessage',{id})).status,403);
        }
        assert.equal((await room(uid,type,'deleteMessage',{id})).status,200);
      }
    }
    q('UPDATE room_member SET banned=1 WHERE room=? AND uid=?',type,second).run();
    assert.equal((await room(second,type,'poll')).status,200);
    assert.equal(disconnects.length,before);
    assert.equal((await room(host,type,'message',{text:'x'})).status,403);
    for(const action of ['mute','eject'])assert.equal((await room(mod,type,'supervisorLive',{action,uid:other,reason:'Room abuse',token:crypto.randomUUID()})).ok,true);
    assert.equal((await room(other,type,'poll')).status,403);
  }
  assert.equal(disconnects.length,4);
  // Founder authorization is taken from verified claims, not requested role flags.
  // Designated supervisors can host a room, but only the app founder may remove them.
  q('INSERT INTO platform_supervisor VALUES(?,?,unixepoch())',host,owner).run();
  const roomId='founder-voice';
  for(const uid of [host,owner,second,other,reporter,mod])assert.equal((await room(uid,roomId,'join')).status,200);
  q('INSERT INTO room_admin VALUES(?,?)',roomId,other).run();
  q('UPDATE room_member SET seat=2 WHERE room=? AND uid=?',roomId,mod).run();
  const founderSnapshot=await room(owner,roomId,'poll');
  assert.equal(founderSnapshot.people.find(p=>p.uid===host).founderRoomRemovalAllowed,1);
  assert.equal(founderSnapshot.people.find(p=>p.uid===second).founderRoomRemovalAllowed,0);
  const start=disconnects.length;
  for(const actor of [other,reporter,mod]){
    assert.equal((await room(actor,roomId,'poll')).people.find(p=>p.uid===host).founderRoomRemovalAllowed,0);
    for(const op of ['demote','eject'])assert.equal((await room(actor,roomId,op,{uid:host,appStaff:true,founderRoomRemovalAllowed:1})).status,403);
  }
  for(const op of ['demote','eject'])assert.equal((await room(owner,roomId,op,{uid:second})).status,403);
  assert.equal((await room(owner,roomId,'ban',{uid:mod})).status,403);
  assert.equal((await room(owner,roomId,'mute',{uid:mod})).status,403);
  assert.equal(disconnects.length,start);
  const demoted=await room(second,roomId,'demote',{uid:mod});
  assert.equal(demoted.people.find(p=>p.uid===mod).seat,0);
  assert.equal((await room(mod,roomId,'poll')).status,200);
  assert.equal((await room(owner,roomId,'demote',{uid:host})).people.find(p=>p.uid===host).seat,-1);
  assert.equal((await room(host,roomId,'poll')).status,200);
  assert.equal((await room(owner,roomId,'eject',{uid:mod})).status,200);
  assert.equal((await room(mod,roomId,'poll')).status,403);
  assert.equal((await room(second,roomId,'eject',{uid:host})).status,200);
  assert.equal((await room(host,roomId,'poll')).status,403);
  assert.deepEqual(disconnects.slice(start),[mod,host,mod,host].map(identity=>({room:'clipi:web:'+roomId,identity})));
  assert.equal((await room(host,'audio','poll')).status,200);
  assert.equal((await room(owner,'video','demote',{uid:host})).status,403);
  q('DELETE FROM platform_supervisor WHERE uid=?',host).run();

  assert.equal((await decide('limitLive',{hours:1})).ok,true);
  assert.equal((await account(host,'supervisorStart')).status,403);
  assert.equal((await room(host,'newroom','join')).status,403);
  assert.equal((await account(owner,'supervisorAccess')).unread>0,true);
  const roster=await account(owner,'supervisorRoster');
  assert.equal(roster.pending[0].id,id);assert.equal(roster.events.filter(e=>e.action==='hide').length,1);
  assert.equal((await account(mod,'supervisorResolve',{id,action:'restore',token:crypto.randomUUID()})).status,403);
  assert.equal((await account(owner,'supervisorResolve',{id,action:'restore',token:crypto.randomUUID()})).ok,true);
  assert.equal((await account(reporter,'shortLookup',{clip})).clip.id,clip);
  assert.equal((await mutate(owner,false)).ok,true);
  assert.equal((await account(mod,'supervisorQueue')).status,403);
  assert.equal((await room(mod,'audio','supervisorLive',{action:'mute',uid:host,token:crypto.randomUUID(),reason:'Test'})).status,403);
  q("UPDATE supervisor_event SET expires=unixepoch()-1 WHERE action IN ('limitLive','limitComment')").run();
  assert.equal((await account(host,'supervisorStart')).ok,true);
  assert.equal((await room(host,'audio','message',{text:'ok'})).status,200);
  for(const uid of [owner,second]){
    q('INSERT INTO account_freeze(target,expires,event_id) VALUES(?,NULL,1)',uid).run();
    for(const action of ['limitLive','limitComment']){
      q('INSERT INTO supervisor_event(actor,token,action,target,reason,expires) VALUES(?,?,?,?,?,unixepoch()+300)',
        mod,crypto.randomUUID(),action,uid,'Old restriction').run();
    }
    assert.equal(await isSuspended(q,uid,owner),false);
    assert.equal((await account(uid,'supervisorStart')).ok,true);
    assert.equal((await room(uid,'audio','message',{text:'allowed'})).status,200);
  }
});
