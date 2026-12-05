import test from 'node:test';
import assert from 'node:assert/strict';
import {walletFirestore} from './wallet-firestore.mjs';

test('wallet reads and updates commit together and retry aborted transactions', async t=>{
  const paths=[];
  let attempts=0;
  t.mock.method(globalThis,'fetch',async (url,request)=>{
    const route=url.split(':').at(-1);
    paths.push(route);
    const data=JSON.parse(request.body);
    if(route==='beginTransaction')return Response.json({transaction:'tx-'+ ++attempts});
    if(route==='batchGet'){
      assert.equal(data.transaction,'tx-'+attempts);
      return Response.json([{found:{fields:{availablePoints:{integerValue:'2700'},
        walletDevice:{mapValue:{fields:{version:{stringValue:'old'}}}}}}}]);
    }
    if(route==='rollback')return Response.json({});
    assert.equal(route,'commit');
    assert.equal(data.transaction,'tx-'+attempts);
    const update=data.writes[0];
    assert.deepEqual(update.updateMask.fieldPaths,['walletDevice']);
    assert.deepEqual(update.currentDocument,{exists:true});
    assert.deepEqual(update.update.fields,{walletDevice:{mapValue:{fields:{version:{stringValue:'new'}}}}});
    return Response.json({}, {status:attempts===1?409:200});
  });
  const db=walletFirestore('demo-clipi','fixture-token');
  const ref=db.collection('earningsWallets').doc('fixture-user');
  const result=await db.runTransaction(async tx=>{
    const wallet=(await tx.get(ref)).data();
    assert.equal(wallet.availablePoints,2700);
    assert.equal(wallet.walletDevice.version,'old');
    tx.update(ref,{walletDevice:{version:'new'}});
    return 'saved';
  });
  assert.equal(result,'saved');
  assert.deepEqual(paths,['beginTransaction','batchGet','commit','rollback','beginTransaction','batchGet','commit']);
});
