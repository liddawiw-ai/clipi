import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from './worker.mjs';
import {cleanPiShorts,piShortProcessor} from './pi-short-transcoding.mjs';

const GiB=1024**3;
const token=(uid,provider=uid.startsWith('pi:')?'custom':'google.com')=>'header.'+
  Buffer.from(JSON.stringify({sub:uid,iss:'https://securetoken.google.com/fixture',aud:'fixture',firebase:{sign_in_provider:provider}})).toString('base64url')+'.signature';
const jobId=()=>crypto.randomUUID();
const deferred=()=>{let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j});return{promise,resolve,reject}};
async function until(fn){for(let i=0;i<100&&!fn();i++)await new Promise(r=>setTimeout(r,1));assert.ok(fn(),'expected queued operation');}
function setup(t){
  const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
  let time=Date.UTC(2026,11,27,10,0,0);
  t.mock.method(Date,'now',()=>time);
  const advance=seconds=>{time+=seconds*1000};
  function statement(query,args=[]){
    return {bind:(...values)=>statement(query,values),
      first:()=>sql.prepare(query).get(...args),
      all:()=>({results:sql.prepare(query).all(...args)}),
      run:()=>({meta:sql.prepare(query).run(...args)})};
  }
  const db={prepare:statement,batch(entries){
    sql.exec('SAVEPOINT fixture_batch');
    try{const results=entries.map(e=>e.run());sql.exec('RELEASE fixture_batch');return Promise.resolve(results);}
    catch(error){sql.exec('ROLLBACK TO fixture_batch; RELEASE fixture_batch');return Promise.reject(error);}
  }};
  const created=[],aborted=[],objects=new Map(),uploads=new Map();
  let hold=null;
  function multipart(key,uploadId){
    return {uploadId,
      async abort(){aborted.push(uploadId);uploads.delete(uploadId);},
      async uploadPart(partNumber,body){const rec=uploads.get(uploadId);assert.ok(rec);rec.parts.set(partNumber,body.byteLength);return{partNumber,etag:'tag-'+partNumber};},
      async complete(parts){const rec=uploads.get(uploadId);assert.ok(rec);const size=parts.reduce((n,p)=>n+(rec.parts.get(p.partNumber)||0),0);const object={size};objects.set(key,object);uploads.delete(uploadId);return object;}};
  }
  const bucket={
    async createMultipartUpload(key){
      const uploadId=jobId();created.push({key,uploadId});uploads.set(uploadId,{key,parts:new Map()});
      if(hold)await hold.promise;
      return multipart(key,uploadId);
    },
    resumeMultipartUpload:multipart,
    async head(key){return objects.get(key)||null},
    async delete(key){for(const k of(Array.isArray(key)?key:[key]))objects.delete(k);},
    async put(key,body){objects.set(key,{size:body.byteLength});}
  };
  const env={PI_GIFTS_DB:db,PI_GIFTS_NETWORK:'mainnet',PI_SHORTS_PRIVATE:bucket,SHORT_VIDEOS:bucket,PI_SHORTS_MAX_BYTES:String(8*GiB),
    PI_SHORTS_PROCESSOR_TOKEN:'test_processor_token_1234567890123456789',FIREBASE_PROJECT_ID:'fixture',CLIPI_OWNER_UID:'pi:founder'};
  t.mock.method(globalThis,'fetch',async(url,opt)=>{
    assert.match(String(url),/accounts:lookup/);
    const auth=JSON.parse(opt.body).idToken;
    const {sub}=JSON.parse(Buffer.from(auth.split('.')[1],'base64url'));
    return Response.json({users:[{localId:sub,createdAt:'1609459200000'}]});
  });
  const call=async(uid,op,input={},provider,route='/account-number')=>{
    const response=await worker.fetch(new Request('https://clipi.test'+route,{method:'POST',headers:{Authorization:'Bearer '+token(uid,provider),'Content-Type':'application/json'},body:JSON.stringify({op,...input})}),env);
    return {status:response.status,...await response.json()};
  };
  const begin=(uid,id,size,extra={})=>call(uid,'shortPiBegin',{id,size,...extra});
  const part=async(uid,id,body,number=1)=>{
    const response=await worker.fetch(new Request('https://clipi.test/shorts/pi-upload/'+id+'/'+number,{method:'PUT',headers:{Authorization:'Bearer '+token(uid),'Content-Type':'application/octet-stream'},body}),env);
    return {status:response.status,...await response.json()};
  };
  const process=async(path,lease,method='POST',body,headers={})=>{
    const response=await piShortProcessor(new Request('https://clipi.test/internal/pi-short-processing/'+path,{method,headers:{Authorization:'Bearer '+env.PI_SHORTS_PROCESSOR_TOKEN,...(lease?{'X-Clipi-Job-Lease':lease}:{}),...headers},body}),env,path);
    return {status:response.status,...await response.json()};
  };
  const ledger=(uid)=>({...sql.prepare('SELECT count(*) AS count,COALESCE(sum(size),0) AS bytes FROM pi_short_upload_reservation WHERE owner=?').get(uid)});
  const row=id=>sql.prepare('SELECT * FROM pi_short_job WHERE id=?').get(id);
  const openHold=()=>{hold=deferred();return hold};
  const release=()=>{const old=hold;hold=null;old.resolve();};
  return {sql,db,env,created,aborted,objects,uploads,call,begin,part,process,ledger,row,advance,openHold,release};
}

test('verified Pi begins atomically reserve two slots and 12 GiB; exact replay and different UIDs stay isolated',async t=>{
  const f=setup(t),uid='pi:alice',other='pi:bob',ids=[jobId(),jobId(),jobId()],gate=f.openHold();
  const first=f.begin(uid,ids[0],8*GiB),second=f.begin(uid,ids[1],4*GiB);
  await until(()=>f.created.length===2);
  const duplicate=await f.begin(uid,ids[0],8*GiB);
  assert.equal(duplicate.status,409);
  assert.equal((await f.begin(uid,ids[0],8*GiB-1)).status,400);
  assert.equal((await f.begin(other,ids[0],8*GiB)).status,404);
  assert.equal((await f.begin(uid,ids[2],1)).status,429);
  const third=f.begin(other,ids[2],8*GiB);
  await until(()=>f.created.length===3);
  f.release();
  assert.deepEqual((await Promise.all([first,second,third])).map(v=>v.status),[200,200,200]);
  assert.deepEqual(f.ledger(uid),{count:2,bytes:12*GiB});
  assert.deepEqual(f.ledger(other),{count:1,bytes:8*GiB});
  assert.equal((await f.begin(uid,ids[0],8*GiB)).state,'uploading');
  assert.equal(f.created.length,3);
  f.sql.prepare("UPDATE pi_short_job SET state='ready',original_deleted=1 WHERE owner=?").run(uid);
  assert.equal((await f.begin(uid,jobId(),1)).status,429,'completion cannot reset byte quota');
  for(const size of [0,-1,8*GiB+1,'1',Number.MAX_SAFE_INTEGER,0.5])assert.equal((await f.begin(other,jobId(),size)).status,413);
  delete f.env.PI_SHORTS_MAX_BYTES;
  assert.equal((await f.begin(other,jobId(),8*GiB+1)).status,413,'8 GiB remains hard cap even if configuration is absent');
  assert.equal((await f.call('phone-user','shortPiBegin',{id:jobId(),size:1})).status,403);
  assert.equal((await f.call('phone-user','shortPiBegin',{id:jobId(),size:1},'google.com','/mobile-community/account-number')).status,403);
  assert.equal((await f.call('pi:fake','shortPiBegin',{id:jobId(),size:1},'password')).status,403);
  assert.equal(f.created.length,3);
  f.advance(14*3600);
  assert.equal((await f.begin(uid,jobId(),8*GiB)).status,200,'new UTC day permits fresh quota');
});

test('same-day initialization cleanup retains bytes, expired claim cannot attach orphan multipart, exact replay does not double charge',async t=>{
  const f=setup(t),uid='pi:init',id=jobId();
  const held=f.openHold();
  const old=f.begin(uid,id,8*GiB);
  await until(()=>f.created.length===1);
  const oldUpload=f.created[0].uploadId;
  f.advance(121);
  // A cleanup removes only this expired initializing job, not its ledger.
  await cleanPiShorts(f.env);
  assert.equal(f.row(id),undefined);
  assert.deepEqual(f.ledger(uid),{count:1,bytes:8*GiB});
  assert.equal((await f.begin(uid,id,8*GiB-1)).status,400);
  assert.equal((await f.begin('pi:other',id,8*GiB)).status,404);
  assert.equal((await f.begin(uid,jobId(),4*GiB+1)).status,429);
  const retry=f.begin(uid,id,8*GiB);
  await until(()=>f.created.length===2);
  f.release();
  const [previous,current]=await Promise.all([old,retry]);
  assert.equal(previous.status,409);assert.equal(current.status,200);
  assert.ok(f.aborted.includes(oldUpload));
  assert.equal(f.row(id).upload,f.created[1].uploadId);
  assert.deepEqual(f.ledger(uid),{count:1,bytes:8*GiB});
  // Simulate an idle raw upload; cleaning releases its slot, not the quota.
  f.sql.prepare('UPDATE pi_short_job SET changed=? WHERE id=?').run(Math.floor(Date.now()/1000)-86401,id);
  await cleanPiShorts(f.env);
  assert.equal(f.row(id).state,'discarded');
  assert.ok(f.aborted.includes(f.created[1].uploadId));
  assert.equal((await f.begin(uid,jobId(),4*GiB+1)).status,429);
  assert.equal((await f.begin(uid,id,8*GiB)).code,'PI_SHORT_UPLOAD_EXPIRED');
  assert.equal((await f.part(uid,id,new Uint8Array(1))).code,'PI_SHORT_UPLOAD_EXPIRED');
  assert.equal((await f.begin(uid,jobId(),4*GiB)).status,200);
  assert.deepEqual(f.ledger(uid),{count:2,bytes:12*GiB});
});

test('existing uploads remain admitted; new and failed retry operations obey exact concurrent processing and cleaning gates',async t=>{
  const f=setup(t),uid='pi:old';await f.call(uid,'shortPiStatus');
  const time=Math.floor(Date.now()/1000),legacy=jobId(),active=jobId(),cleaning=jobId(),failed=[jobId(),jobId()];
  const insert=(id,state,changed=time)=>f.sql.prepare(`INSERT INTO pi_short_job(id,owner,title,overlay,cues,size,upload,state,changed)
    VALUES(?,?,'legacy','','[]',10,?,?,?)`).run(id,uid,state==='uploading'?'legacy-upload':null,state,changed);
  insert(legacy,'uploading',time-86401);insert(active,'processing');failed.forEach(id=>{insert(id,'failed');f.objects.set('pi-original/'+id,{size:10});});
  f.uploads.set('legacy-upload',{key:'pi-original/'+legacy,parts:new Map()});
  await cleanPiShorts(f.env);
  insert(cleaning,'cleaning');f.sql.prepare('UPDATE pi_short_job SET lease=? WHERE id=?').run(jobId(),cleaning);
  assert.equal(f.row(legacy).state,'uploading','grandfathered upload retains prior seven-day idle allowance');
  assert.equal((await f.begin(uid,legacy,10)).status,200);
  assert.equal((await f.part('pi:other',legacy,new Uint8Array(10))).status,404);
  assert.equal((await f.part(uid,legacy,new Uint8Array(9))).status,400);
  const good=await f.part(uid,legacy,new Uint8Array(10));assert.equal(good.status,200);
  assert.equal((await f.call(uid,'shortPiFinish',{id:legacy,parts:[{partNumber:1,etag:good.etag}]})).status,202);
  assert.equal((await f.begin(uid,jobId(),1)).status,429);
  assert.equal((await f.call(uid,'shortPiRetry',{id:failed[0]})).status,429);
  f.sql.prepare("UPDATE pi_short_job SET state='ready',original_deleted=1 WHERE id=?").run(active);
  assert.equal((await f.call(uid,'shortPiRetry',{id:failed[0]})).status,429,'cleaning still occupies a slot');
  await cleanPiShorts(f.env);
  const receipts=await Promise.all(failed.map(id=>f.call(uid,'shortPiRetry',{id})));
  assert.deepEqual(receipts.map(v=>v.status).sort(),[202,429]);
  const admitted=failed[receipts.findIndex(r=>r.status===202)];
  assert.equal((await f.call(uid,'shortPiRetry',{id:admitted})).status,200);
  assert.deepEqual(f.ledger(uid),{count:0,bytes:0},'existing jobs are grandfathered, retry does not re-upload raw bytes');
});

test('small raw upload completes via authenticated Worker, encoder publishes, and slot release does not refund reservation',async t=>{
  const f=setup(t),uid='pi:encode',id=jobId();
  assert.equal((await f.begin(uid,id,10)).status,200);
  const part=await f.part(uid,id,new Uint8Array(10));assert.equal(part.status,200);
  const fin={id,parts:[{partNumber:1,etag:part.etag}]};
  assert.equal((await f.call(uid,'shortPiFinish',fin)).status,202);
  assert.equal((await f.call(uid,'shortPiFinish',fin)).state,'processing');
  const claim=await f.process('claim');assert.equal(claim.job.id,id);
  const {lease}=claim.job;
  assert.equal((await f.process(id+'/output',lease)).status,200);
  const out=await f.process(id+'/part/1',lease,'PUT',new Uint8Array(5),{'X-Clipi-Output-Size':'5'});
  assert.equal(out.status,200);
  assert.equal((await f.process(id+'/poster',lease,'PUT',new Uint8Array([255,216,255,217]))).status,200);
  const published=await f.process(id+'/publish',lease,'POST',JSON.stringify({size:5,parts:[{partNumber:1,etag:out.etag}]}));
  assert.equal(published.state,'ready');
  assert.equal((await f.process(id+'/publish',lease,'POST','{}')).state,'ready');
  assert.equal(f.row(id).original_deleted,1);
  assert.deepEqual(f.ledger(uid),{count:1,bytes:10});
  assert.equal((await f.begin(uid,jobId(),8*GiB)).status,200);
  assert.equal((await f.begin(uid,jobId(),4*GiB-10)).status,200);
  assert.equal((await f.begin(uid,jobId(),1)).status,429);
  assert.deepEqual(f.ledger(uid),{count:3,bytes:12*GiB});
});

test('expired initializations cannot evade next UTC day reservations; rejected storage init retains charge during recovery',async t=>{
  const f=setup(t),uid='pi:rollover',id=jobId();
  const gate=f.openHold(),first=f.begin(uid,id,8*GiB);
  await until(()=>f.created.length===1);
  gate.reject(Error('Ambiguous fake R2 initialization error'));
  assert.equal((await first).status,503);
  assert.equal((await f.begin(uid,id,8*GiB)).status,409,'retry does not allocate during outstanding lease');
  assert.equal(f.created.length,1);
  f.advance(14*3600);
  const fresh=f.openHold(),other=f.begin(uid,jobId(),8*GiB);
  await until(()=>f.created.length===2);
  assert.equal((await f.begin(uid,id,8*GiB)).status,429,'expired ID cannot bypass new-day bytes');
  f.release();assert.equal((await other).status,200);
  assert.equal(f.ledger(uid).bytes,16*GiB);
  f.advance(86400);
  assert.equal((await f.begin(uid,id,8*GiB)).status,200,'next-day reclaim admitted when quota allows');
  assert.equal(f.ledger(uid).bytes,24*GiB);
  assert.equal(f.created.length,3);
});

test('fresh Pi legacy video preparations cannot bypass quota; photos and previously admitted direct videos are preserved',async t=>{
  const f=setup(t),uid='pi:legacy';
  assert.equal((await f.call(uid,'shortPrepare',{title:'Legacy bypass'})).code,'PI_SHORT_UPLOAD_REQUIRED');
  const album=await f.call(uid,'shortPrepare',{title:'Photo',includePhotos:true,photos:['']});assert.equal(album.status,200);
  const photos=await worker.fetch(new Request('https://clipi.test/shorts/media/'+album.id,{method:'PUT',
    headers:{Authorization:'Bearer '+token(uid),'Content-Type':'application/json'},body:JSON.stringify(['/9j/2Q=='])}),f.env);
  assert.equal(photos.status,200);
  const phone=await f.call('native-user','shortPrepare',{title:'Phone'},'google.com','/mobile-community/account-number');assert.equal(phone.status,200);
  const id=jobId();
  f.sql.prepare('INSERT INTO short_clip(id,owner,title) VALUES(?,?,?)').run(id,uid,'Previously admitted clip');
  // Existing direct upload route remains authorized for its admitted owner only.
  const bytes=readFileSync(new URL('./fixtures/short-180s.mp4',import.meta.url));
  const upload=async(actor,clip=id)=>worker.fetch(new Request('https://clipi.test/shorts/media/'+clip,{
    method:'PUT',headers:{Authorization:'Bearer '+token(actor),'Content-Type':'video/mp4','Content-Length':String(bytes.length)},body:bytes}),f.env);
  assert.equal((await upload('pi:other')).status,404);
  assert.equal((await upload(uid,jobId())).status,404);
  assert.equal((await upload(uid)).status,200);
  assert.equal((await upload('native-user',phone.id)).status,200);
  assert.deepEqual(f.created,[],'guarded preparation never creates raw multipart storage');
});
