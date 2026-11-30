import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from './worker.mjs';
import {roomStore} from './room-controls.mjs';

test('Android 48 can open profile counters and all three people lists using its Firebase session on both paths',async t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  function statement(sql,args=[]){return {bind:(...values)=>statement(sql,values),first:()=>db.prepare(sql).get(...args),all:()=>({results:db.prepare(sql).all(...args)}),run:()=>({meta:db.prepare(sql).run(...args)})}}
  const storage={prepare:statement,batch:items=>items.map(item=>item.all())};
  const env={PI_GIFTS_NETWORK:'mainnet',PI_GIFTS_DB:storage,FIREBASE_PROJECT_ID:'clipi-f67c0'};
  const q=await roomStore(storage);
  q("INSERT INTO short_follow VALUES('viewer','friend'),('friend','viewer')").run();
  const claims={sub:'viewer',aud:env.FIREBASE_PROJECT_ID,iss:'https://securetoken.google.com/'+env.FIREBASE_PROJECT_ID,firebase:{sign_in_provider:'password'}};
  const token='test.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.test';
  t.mock.method(globalThis,'fetch',async url=>{if(url.includes('/documents/rooms/')){
      const own=url.endsWith('/owned');
      return Response.json({fields:{status:{stringValue:'open'},ownerUid:{stringValue:own?'viewer':'another-host'}}});
    }
    assert.ok(url.includes('accounts:lookup'));return Response.json({users:[{localId:'viewer',createdAt:'1609459200000'}]})});
  for(const path of ['/account-number','/mobile-community/account-number']){
    for(const [room,status] of [['owned',200],['other',403]]){
      const response=await worker.fetch(new Request('https://clipi.test'+path,{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify({op:'roomTag',room,language:'ar',topic:'social'})}),env);
      assert.equal(response.status,status);
    }
    for(const body of [{op:'shortProfileSocial'},...['friends','followers','followingCount'].map(kind=>({op:'shortProfilePeople',kind}))]){
      const res=await worker.fetch(new Request('https://clipi.test'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)}),env);
      assert.equal(res.status,200);
      const data=await res.json();
      if(body.kind)assert.deepEqual(data.people.map(p=>p.uid),['friend']);else assert.equal(data.friends,1);
    }
  }
});
