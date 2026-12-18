import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {appOwnerSchema} from './app-owners.mjs';
import {ownerRelease,ownerReleaseSchema} from './owner-releases.mjs';

test('only the owner can start an allowlisted build and see its provider status',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  for(const schema of [appOwnerSchema,...ownerReleaseSchema])db.exec(schema);
  const q=(sql,...params)=>({
    first:()=>db.prepare(sql).get(...params),
    all:()=>({results:db.prepare(sql).all(...params)}),
    run:()=>({meta:db.prepare(sql).run(...params)}),
  });
  let dispatches=0;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    if(options.method==='POST'){
      dispatches++;
      assert.equal(url,'https://api.github.com/repos/liddawiw-ai/clipi/actions/workflows/clipi-owner-build.yml/dispatches');
      const body=JSON.parse(options.body);
      assert.equal(body.ref,'release/owner-pi');
      assert.equal(body.inputs.target,'pi');
      assert.match(body.inputs.request_id,/^[\da-f-]{36}$/);
      return Response.json({workflow_run_id:101});
    }
    assert.match(url,/runs\/101$/);
    return Response.json({id:101,status:'completed',conclusion:'success'});
  });
  const env={CLIPI_RELEASE_ACTIONS_TOKEN:'test-only',CLIPI_RELEASE_REFS:'{"pi":"release/owner-pi","play":"unapproved"}'};
  const run=(uid,input)=>ownerRelease(q,uid,'owner',input,env,(body,status=200)=>({body,status}));
  assert.equal((await run('viewer',{op:'ownerReleaseStart',target:'pi'})).status,403);
  assert.equal((await run('owner',{op:'ownerReleaseStart',target:'play'})).status,503);
  assert.equal((await run('owner',{op:'ownerReleaseStart',target:'other'})).status,400);
  assert.equal((await run('owner',{op:'ownerReleaseStart',target:'pi',ref:'unapproved'})).status,202);
  assert.equal((await run('owner',{op:'ownerReleaseStart',target:'pi'})).status,409);
  assert.equal(dispatches,1);
  const {body}=await run('owner',{op:'ownerReleaseList'});
  assert.deepEqual(body.targets,['pi']);
  assert.equal(body.builds[0].runId,101);
  assert.equal(body.builds[0].conclusion,'success');
});
