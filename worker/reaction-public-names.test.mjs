import test from 'node:test';
import assert from 'node:assert/strict';
import {publicReactionNames} from './reaction-public-names.mjs';

test('legacy public name lookup reads only exact bounded reactor UIDs and displayName field',async()=>{
  const env={FIREBASE_PROJECT_ID:'fake-test',PI_FIREBASE_SIGNER_EMAIL:'fixture',PI_FIREBASE_SIGNER_KEY:'fixture'};
  const root='projects/fake-test/databases/(default)/documents';
  let calls=0;
  const result=await publicReactionNames(env,['pi:a','p2','p2','../../private'],{
    access:async(_env,scope)=>{assert.equal(scope,'https://www.googleapis.com/auth/datastore');return 'fixture'},
    request:async(url,options)=>{
      calls++;
      assert.equal(url,'https://firestore.googleapis.com/v1/'+root+':batchGet');
      assert.deepEqual(JSON.parse(options.body),{documents:[root+'/users/pi:a',root+'/users/p2'],mask:{fieldPaths:['displayName']}});
      return Response.json([{found:{name:root+'/users/pi:a',fields:{displayName:{stringValue:'محمد'}}}},{found:{name:root+'/users/p2',fields:{displayName:{stringValue:'مستخدم كليبي'}}}},{found:{name:root+'/users/unrequested',fields:{displayName:{stringValue:'Do not return'}}}}])
    }
  });
  assert.equal(calls,1);assert.deepEqual([...result],[['pi:a','محمد']]);
  assert.equal((await publicReactionNames(env,['pi:a'],{access:async()=>null})).size,0);
  assert.equal((await publicReactionNames(env,['pi:a'],{access:async()=>{throw Error('offline')}})).size,0);
});
