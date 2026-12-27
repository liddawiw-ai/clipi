import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from './worker.mjs';
import mainnet,{PiShortProcessorGateway} from './test-mainnet.mjs';
import {ClipiPiShortEncoder,piEncoderHost} from './pi-short-container.mjs';
import {createServer} from 'node:http';
import {noteEncoder,noteGateway,noteScheduler} from './pi-encoder-diagnostic.mjs';
import {spawn} from 'node:child_process';
import {cleanPiShorts,piShortProcessor} from './pi-short-transcoding.mjs';

const GiB=1024**3;
const token=(uid,provider=uid.startsWith('pi:')?'custom':'google.com')=>'header.'+
  Buffer.from(JSON.stringify({sub:uid,iss:'https://securetoken.google.com/fixture',aud:'fixture',firebase:{sign_in_provider:provider}})).toString('base64url')+'.signature';
const jobId=()=>crypto.randomUUID();
const deferred=()=>{let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j});return{promise,resolve,reject}};
async function until(fn){for(let i=0;i<100&&!fn();i++)await new Promise(r=>setTimeout(r,1));assert.ok(fn(),'expected queued operation');}
function setup(t,storeBytes=false){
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
      async uploadPart(partNumber,body){const rec=uploads.get(uploadId);assert.ok(rec);rec.parts.set(partNumber,storeBytes?Buffer.from(body):body.byteLength);return{partNumber,etag:'tag-'+partNumber};},
      async complete(parts){const rec=uploads.get(uploadId);assert.ok(rec);const size=parts.reduce((n,p)=>n+(storeBytes?(rec.parts.get(p.partNumber)?.length||0):(rec.parts.get(p.partNumber)||0)),0);const object={size,...(storeBytes?{body:Buffer.concat(parts.map(p=>rec.parts.get(p.partNumber)))}:{})};objects.set(key,object);uploads.delete(uploadId);return object;}};
  }
  const bucket={
    async createMultipartUpload(key){
      const uploadId=jobId();created.push({key,uploadId});uploads.set(uploadId,{key,parts:new Map()});
      if(hold)await hold.promise;
      return multipart(key,uploadId);
    },
    resumeMultipartUpload:multipart,
    async head(key){return objects.get(key)||null},
    async get(key){return objects.get(key)||null},
    async delete(key){for(const k of(Array.isArray(key)?key:[key]))objects.delete(k);},
    async put(key,body){objects.set(key,{size:body.byteLength,...(storeBytes?{body:Buffer.from(body)}:{})});}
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

test('three atomic slots at low load, exact replay and account isolation',async t=>{
  const f=setup(t),uid='pi:alice',other='pi:bob',ids=Array.from({length:4},jobId);
  f.openHold();
  const active=ids.slice(0,3).map(id=>f.begin(uid,id,8*GiB));
  await until(()=>f.created.length===3);
  assert.equal((await f.begin(uid,ids[0],8*GiB)).code,'PI_SHORT_UPLOAD_INITIALIZING');
  assert.equal((await f.begin(uid,ids[0],8*GiB-1)).status,400);
  assert.equal((await f.begin(other,ids[0],8*GiB)).status,404);
  assert.equal((await f.begin(uid,ids[3],1)).status,429);
  const separate=f.begin(other,jobId(),1);await until(()=>f.created.length===4);f.release();
  assert.deepEqual((await Promise.all([...active,separate])).map(v=>v.status),[200,200,200,200]);
  assert.equal((await f.begin(uid,ids[0],8*GiB)).state,'uploading');
  assert.equal(f.created.length,4);
  for(let i=0;i<12;i++){
    f.sql.prepare("UPDATE pi_short_job SET state='ready',original_deleted=1 WHERE owner=?").run(uid);
    assert.equal((await f.begin(uid,jobId(),8*GiB)).status,200,'same-day completion releases admission without daily quota');
  }
  for(const size of [0,-1,8*GiB+1,'1',Number.MAX_SAFE_INTEGER,0.5])assert.equal((await f.begin(other,jobId(),size)).status,413);
  delete f.env.PI_SHORTS_MAX_BYTES;
  assert.equal((await f.begin(other,jobId(),8*GiB+1)).status,413);
  assert.equal((await f.call('phone-user','shortPiBegin',{id:jobId(),size:1})).status,403);
  assert.equal((await f.call('phone-user','shortPiBegin',{id:jobId(),size:1},'google.com','/mobile-community/account-number')).status,403);
  assert.equal((await f.call('pi:fake','shortPiBegin',{id:jobId(),size:1},'password')).status,403);
});

test('global pressure reduces new admission to one slot per creator and caps all active jobs',async t=>{
  const f=setup(t);
  for(let i=0;i<12;i++)assert.equal((await f.begin('pi:creator'+i,jobId(),1)).status,200);
  const waiting=jobId();
  assert.equal((await f.begin('pi:creator0',waiting,1)).status,429);
  for(let i=12;i<24;i++)assert.equal((await f.begin('pi:creator'+i,jobId(),1)).status,200);
  assert.equal((await f.begin('pi:new',jobId(),1)).status,429);
  assert.equal(f.created.length,24);
  f.sql.prepare("UPDATE pi_short_job SET state='ready',original_deleted=1 WHERE owner=?").run('pi:creator0');
  assert.equal((await f.begin('pi:creator0',waiting,1)).status,200);
});

test('expired initialization and idle raw upload release capacity without identity reuse',async t=>{
  const f=setup(t),uid='pi:init',id=jobId();
  f.openHold();const old=f.begin(uid,id,8*GiB);await until(()=>f.created.length===1);
  const oldUpload=f.created[0].uploadId;f.advance(121);await cleanPiShorts(f.env);
  assert.equal(f.row(id),undefined);
  assert.equal((await f.begin(uid,id,8*GiB-1)).status,400);
  assert.equal((await f.begin('pi:other',id,8*GiB)).status,404);
  const retry=f.begin(uid,id,8*GiB);await until(()=>f.created.length===2);f.release();
  assert.deepEqual((await Promise.all([old,retry])).map(r=>r.status),[409,200]);
  assert.ok(f.aborted.includes(oldUpload));assert.equal(f.row(id).upload,f.created[1].uploadId);
  f.advance(1801);await cleanPiShorts(f.env);
  assert.equal(f.row(id).state,'discarded');assert.ok(f.aborted.includes(f.created[1].uploadId));
  assert.equal((await f.begin(uid,id,8*GiB)).code,'PI_SHORT_UPLOAD_EXPIRED');
  assert.equal((await f.part(uid,id,new Uint8Array(1))).code,'PI_SHORT_UPLOAD_EXPIRED');
  assert.equal((await f.begin(uid,jobId(),8*GiB)).status,200);
});

test('legacy active uploads and failed retries use live slots, other account cannot access',async t=>{
  const f=setup(t),uid='pi:old';await f.call(uid,'shortPiStatus');
  const time=Math.floor(Date.now()/1000),legacy=jobId(),active=jobId(),cleaning=jobId(),failed=jobId();
  const insert=(id,state,changed=time)=>f.sql.prepare(`INSERT INTO pi_short_job(id,owner,title,overlay,cues,size,upload,state,changed)
    VALUES(?,?,'legacy','','[]',10,?,?,?)`).run(id,uid,state==='uploading'?'legacy-upload':null,state,changed);
  insert(legacy,'uploading',time-86401);insert(active,'processing');insert(cleaning,'cleaning');insert(failed,'failed');
  f.objects.set('pi-original/'+failed,{size:10});f.uploads.set('legacy-upload',{key:'pi-original/'+legacy,parts:new Map()});
  assert.equal((await f.begin(uid,legacy,10)).status,200);
  assert.equal((await f.part('pi:other',legacy,new Uint8Array(10))).status,404);
  assert.equal((await f.part(uid,legacy,new Uint8Array(9))).status,400);
  const part=await f.part(uid,legacy,new Uint8Array(10));assert.equal(part.status,200);
  assert.equal((await f.call(uid,'shortPiFinish',{id:legacy,parts:[{partNumber:1,etag:part.etag}]})).status,202);
  assert.equal((await f.call(uid,'shortPiRetry',{id:failed})).status,429);
  f.sql.prepare("UPDATE pi_short_job SET state='ready',original_deleted=1 WHERE id=?").run(active);
  assert.equal((await f.call(uid,'shortPiRetry',{id:failed})).status,202);
  assert.equal((await f.call(uid,'shortPiRetry',{id:failed})).status,200);
});

test('raw upload completes, encoder publishes, and next upload is admitted',async t=>{
  const f=setup(t),uid='pi:encode',id=jobId();
  assert.equal((await f.begin(uid,id,10,{allowDownload:false})).status,200);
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
  assert.equal(published.state,'ready');assert.equal(f.row(id).original_deleted,1);
  assert.equal((await f.process(id+'/publish',lease,'POST','{}')).state,'ready');
  for(const [viewer,provider,route] of [['pi:viewer',undefined,undefined],['native-viewer','google.com','/mobile-community/account-number']]){
    const call=(op,extra={})=>f.call(viewer,op,{clip:id,...extra},provider,route);
    assert.equal((await call('shortLookup')).clip.allowDownload,false);
    assert.equal((await call('shortLookup',{mode:'forYou'})).clip.allowDownload,false);
    assert.equal((await call('shortList')).clips.find(x=>x.id===id).allowDownload,false);
    assert.equal((await call('shortList',{mode:'forYou',personalize:false})).clips.find(x=>x.id===id).allowDownload,false);
    assert.equal((await call('shortProfileList',{owner:uid})).clips.find(x=>x.id===id).allowDownload,false);
    assert.equal((await call('shortState')).allowDownload,false);
    assert.equal((await call('shortDownloadPolicy',{allowDownload:true})).status,403);
  }
  assert.equal((await f.call(uid,'shortDownloadPolicy',{clip:id,allowDownload:true})).allowDownload,true);
  assert.equal((await f.call(uid,'shortDownloadPolicy',{clip:id,allowDownload:false})).allowDownload,false);
  assert.equal((await f.call(uid,'shortDownloadPolicy',{clip:id,allowDownload:'false'})).status,400);
  assert.equal((await worker.fetch(new Request('https://clipi.test/shorts/media/'+id+'?download=1'),f.env)).status,403);
  assert.equal((await f.begin(uid,jobId(),8*GiB)).status,200);
});

test('ten distinct files are admitted and processed without waiting for a new day',async t=>{
  const f=setup(t),uid='pi:batch',ids=Array.from({length:10},jobId);
  for(let offset=0;offset<ids.length;offset+=3){
    const block=ids.slice(offset,offset+3);
    const admitted=await Promise.all(block.map(id=>f.begin(uid,id,10)));
    assert.ok(admitted.every(r=>r.status===200));
    for(const id of block){
      const part=await f.part(uid,id,new Uint8Array(10));
      assert.equal(part.status,200);
      assert.equal((await f.call(uid,'shortPiFinish',{id,parts:[{partNumber:1,etag:part.etag}]})).status,202);
    }
    for(const id of block){
      const claim=await f.process('claim');assert.equal(claim.job.id,id);
      const {lease}=claim.job;assert.equal((await f.process(id+'/output',lease)).status,200);
      const out=await f.process(id+'/part/1',lease,'PUT',new Uint8Array(5),{'X-Clipi-Output-Size':'5'});
      assert.equal((await f.process(id+'/poster',lease,'PUT',new Uint8Array([255,216,255,217]))).status,200);
      assert.equal((await f.process(id+'/publish',lease,'POST',JSON.stringify({size:5,parts:[{partNumber:1,etag:out.etag}]}))).state,'ready');
    }
  }
  assert.equal(f.created.length,20,'ten source and ten output multipart uploads');
  assert.ok(ids.every(id=>f.row(id).state==='ready'));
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


test('a stale cleanup error must never starve a new queued video or prevent other cleanup',async t=>{
  const f=setup(t),uid='pi:current',fresh=jobId(),bad=jobId(),good=jobId();
  assert.equal((await f.begin(uid,fresh,10)).status,200);
  const part=await f.part(uid,fresh,new Uint8Array(10));
  assert.equal((await f.call(uid,'shortPiFinish',{id:fresh,parts:[{partNumber:1,etag:part.etag}]})).status,202);
  // Emulate originals retained after otherwise successful prior publication.
  for(const id of [bad,good]){
    f.sql.prepare(`INSERT INTO pi_short_job(id,owner,title,overlay,cues,size,state,changed,original_deleted)
      VALUES(?,?,'old','','[]',1,'ready',?,0)`).run(id,'pi:previous',Math.floor(Date.now()/1000));
    f.objects.set('pi-original/'+id,{size:1});
  }
  const originalDelete=f.env.PI_SHORTS_PRIVATE.delete;
  f.env.PI_SHORTS_PRIVATE.delete=async key=>{
    if(key==='pi-original/'+bad)throw Error('synthetic R2 temporary cleanup error');
    return originalDelete(key);
  };
  let claim=null,starts=0;
  f.env.PI_SHORTS_ENCODER={getByName(name){
    assert.equal(name,'pi-video-encoder');
    return {async fetch(_url,options){
      assert.equal(options.method,'POST');starts++;
      claim=await f.process('claim');
      return new Response(null,{status:202});
    }};
  }};
  await mainnet.scheduled({scheduledTime:Date.now()},f.env);
  assert.equal(starts,1,'one stale cleanup must not block the singleton encoder');
  assert.equal(claim.job.id,fresh);
  assert.equal(f.row(bad).original_deleted,0,'the failed cleanup remains retryable');
  assert.ok(f.objects.has('pi-original/'+bad));
  assert.equal(f.row(good).original_deleted,1,'healthy original cleanup still succeeds');
  assert.ok(!f.objects.has('pi-original/'+good));
  assert.ok(f.objects.has('pi-original/'+fresh),'active original is untouched');
  const {lease}=claim.job;
  assert.equal((await f.process(fresh+'/output',lease)).status,200);
  const out=await f.process(fresh+'/part/1',lease,'PUT',new Uint8Array(5),{'X-Clipi-Output-Size':'5'});
  assert.equal((await f.process(fresh+'/poster',lease,'PUT',new Uint8Array([255,216,255,217]))).status,200);
  assert.equal((await f.process(fresh+'/publish',lease,'POST',JSON.stringify({size:5,parts:[{partNumber:1,etag:out.etag}]}))).state,'ready');
  assert.equal(f.row(fresh).original_deleted,1);
  assert.equal((await f.call(uid,'shortLookup',{clip:fresh})).clip.id,fresh);
  f.env.PI_SHORTS_PRIVATE.delete=originalDelete;
  await mainnet.scheduled({scheduledTime:Date.now()},f.env);
  assert.equal(f.row(bad).original_deleted,1,'temporary failure is retried on later cron');
  assert.equal(starts,1,'no pending videos means no new encoder start');
});


test('private encoder intercept is registered before boot, refuses wrong hosts and unauthorized claim, and preserves one process',async t=>{
  const f=setup(t),uid='pi:private',id=jobId();
  const gateway=new PiShortProcessorGateway({},f.env);
  const api=(path,headers={},method='POST',body)=>gateway.fetch(new Request('http://'+piEncoderHost+'/internal/pi-short-processing/'+path,{method,headers,body}));
  const headers={Authorization:'Bearer '+f.env.PI_SHORTS_PROCESSOR_TOKEN};
  assert.equal((await f.begin(uid,id,10)).status,200);
  const part=await f.part(uid,id,new Uint8Array(10));
  assert.equal((await f.call(uid,'shortPiFinish',{id,parts:[{partNumber:1,etag:part.etag}]})).status,202);
  for(const invalid of ['http://evil.internal/internal/pi-short-processing/claim','https://'+piEncoderHost+'/internal/pi-short-processing/claim','http://'+piEncoderHost+'/account-number','http://'+piEncoderHost+'/internal/pi-short-processing/claim?x=1']){
    assert.equal((await gateway.fetch(new Request(invalid,{method:'POST',headers}))).status,404);
  }
  const unauthorizedPublic=await mainnet.fetch(new Request('https://clipi.test/internal/pi-short-processing/claim',{method:'POST'}),f.env);
  assert.equal(unauthorizedPublic.status,404);
  assert.equal(f.sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='pi_short_encoder_health'").get(),undefined);
  assert.equal((await api('claim')).status,404);
  assert.equal(f.row(id).lease,null);
  const order=[],gate=deferred(),running={value:false};
  const container={images:{base:'fixture'},get running(){return running.value;},
    async interceptOutboundHttp(host,handler){assert.equal(host,piEncoderHost);assert.equal(handler,gateway);order.push('intercept');await gate.promise;},
    start(opts){assert.equal(opts.enableInternet,false);assert.equal(opts.env.CLIPI_PI_ORIGIN,'http://'+piEncoderHost);assert.equal(opts.env.PI_SHORTS_PROCESSOR_TOKEN,f.env.PI_SHORTS_PROCESSOR_TOKEN);order.push('start');running.value=true;},
    async setInactivityTimeout(){order.push('timeout');},async monitor(){order.push('monitor');}
  };
  const encoder=new ClipiPiShortEncoder({container,exports:{PiShortProcessorGateway:gateway},waitUntil(){}},f.env);
  const start=()=>encoder.fetch(new Request('https://container.internal/start',{method:'POST'}));
  const one=start(),two=start();await until(()=>order.length===1);gate.resolve();
  assert.deepEqual((await Promise.all([one,two])).map(r=>r.status),[202,202]);assert.deepEqual(order,['intercept','start','timeout','monitor']);
  const {job}=await (await api('claim',headers)).json();
  assert.equal(job.id,id);
  assert.equal((await api(id+'/source',headers,'GET')).status,400);
  assert.equal((await api(id+'/output',{...headers,'X-Clipi-Job-Lease':crypto.randomUUID()})).status,409);
  const leaseHeaders={...headers,'X-Clipi-Job-Lease':job.lease};
  assert.equal((await api(id+'/output',leaseHeaders)).status,200);
  const uploaded=await (await api(id+'/part/1',{...leaseHeaders,'X-Clipi-Output-Size':'5'},'PUT',new Uint8Array(5))).json();
  assert.equal((await api(id+'/poster',leaseHeaders,'PUT',new Uint8Array([255,216,255,217]))).status,200);
  assert.equal((await api(id+'/publish',{...leaseHeaders,'Content-Type':'application/json'},'POST',JSON.stringify({size:5,parts:[uploaded]}))).status,200);
  assert.equal(f.row(id).state,'ready');assert.equal(f.row(id).original_deleted,1);
  const diagnostic=f.sql.prepare('SELECT * FROM pi_short_encoder_health WHERE id=1').get();
  assert.equal(diagnostic.encoder_phase,'start');assert.equal(diagnostic.encoder_code,'ok');
  assert.equal(diagnostic.gateway_phase,'publish');assert.equal(diagnostic.gateway_status,200);
  assert.equal((await (await api('claim',headers)).json()).job,null);
  running.value=false;await start();assert.equal(order.filter(x=>x==='intercept').length,2,'reinstall intercept on reboot');
});

test('real FFmpeg processor exercises mock private gateway and D1/R2 publish',{skip:!process.env.CLIPI_REAL_ENCODER_FIXTURE},async t=>{
  const f=setup(t,true),id=jobId(),uid='pi:real-fixture';
  const video=readFileSync(process.env.CLIPI_REAL_ENCODER_FIXTURE);
  assert.ok(video.length<8*1024*1024);
  assert.equal((await f.begin(uid,id,video.length)).status,200);
  const part=await f.part(uid,id,video);
  assert.equal((await f.call(uid,'shortPiFinish',{id,parts:[{partNumber:1,etag:part.etag}]})).status,202);
  const gateway=new PiShortProcessorGateway({},f.env);
  const events=[];
  // Local transport emulates the platform intercept while preserving URL,
  // headers, methods and response bytes; no external services are contacted.
  const server=createServer(async(req,res)=>{
    try{
      const chunks=[];for await(const chunk of req)chunks.push(chunk);
      const body=Buffer.concat(chunks),url='http://'+piEncoderHost+req.url;
      const r=await gateway.fetch(new Request(url,{method:req.method,headers:req.headers,...(req.method==='GET'?{}:{body})}));
      events.push([req.url,r.status,req.url.endsWith('/progress')?JSON.parse(body.toString()).percent:undefined]);
      const data=Buffer.from(await r.arrayBuffer());res.writeHead(r.status,Object.fromEntries(r.headers));res.end(data);
    }catch(e){res.writeHead(500);res.end();throw e;}
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
  const {port}=server.address(),result=await new Promise((resolve,reject)=>{
    const child=spawn('python3',['deploy/pi-video-processor/processor.py','--once'],{
      env:{PATH:process.env.PATH,CLIPI_PI_ORIGIN:'http://127.0.0.1:'+port,PI_SHORTS_PROCESSOR_TOKEN:f.env.PI_SHORTS_PROCESSOR_TOKEN,NO_PROXY:'127.0.0.1'},stdio:['ignore','pipe','pipe']});
    let output='';child.stdout.on('data',c=>output+=String(c));child.stderr.on('data',c=>output+=String(c));child.on('error',reject);child.on('close',code=>resolve({code,output}));
  });
  assert.equal(result.code,0,result.output);
  assert.equal(f.row(id).state,'ready');assert.equal(f.row(id).original_deleted,1);
  const display=[...f.objects.entries()].find(([key])=>key.startsWith('pi-display/'+id)&&key.endsWith('.mp4'));
  assert.ok(display?.[1].body?.includes(Buffer.from('ftyp')));
  assert.ok(events.some(([path,status])=>path.endsWith('/source')&&status===200));
  assert.ok(events.some(([path,status])=>path.endsWith('/publish')&&status===200));
  assert.ok(events.some(([path,status])=>path.endsWith('/progress')&&status===200),'actual telemetry callback reached the gateway');
  assert.ok(events.filter(([path])=>path.endsWith('/progress')).every(([,status,percent])=>status===200&&(percent===null||Number.isInteger(percent)&&percent>=0&&percent<=99)));
  assert.ok(!f.objects.has('pi-original/'+id));
});


test('encoder diagnostics retain precise independent bounded phases, never raw messages and tolerate D1 failure',async t=>{
  const f=setup(t),saved=[];
  const gateway=new PiShortProcessorGateway({},f.env);
  const req=new Request('https://container.internal/start',{method:'POST'});
  const base={images:{base:'fixture'},running:false,async interceptOutboundHttp(){},start(){},async setInactivityTimeout(){},async monitor(){}};
  const phase=()=>f.sql.prepare('SELECT * FROM pi_short_encoder_health WHERE id=1').get();
  const start=(container,exports,env=f.env)=>new ClipiPiShortEncoder({container,exports,waitUntil(p){saved.push(p)}},env).fetch(req);
  assert.equal((await start(base,undefined)).status,503);
  assert.equal(phase().encoder_code,'missing_exports');assert.equal(phase().encoder_phase,'gateway');
  assert.equal((await start(base,{})).status,503);
  assert.equal(phase().encoder_code,'missing_gateway');
  const sentinel='SECRET raw private error body https://private.example/data';
  for(const [stage,overrides] of [['intercept',{async interceptOutboundHttp(){throw new TypeError(sentinel);}}],
      ['start',{start(){throw new TypeError(sentinel);}}],['timeout',{async setInactivityTimeout(){throw new TypeError(sentinel);}}],
      ['monitor',{monitor(){throw new TypeError(sentinel);}}]]){
    await assert.rejects(start({...base,...overrides},{PiShortProcessorGateway:gateway}),TypeError);
    assert.equal(phase().encoder_phase,stage);assert.equal(phase().encoder_code,'TypeError');
  }
  await start({...base,async monitor(){throw Object.assign(new Error(sentinel),{exitCode:15})}},{PiShortProcessorGateway:gateway});
  await Promise.all(saved);
  assert.equal(phase().encoder_phase,'monitor');assert.equal(phase().encoder_code,'exit_15');
  await noteScheduler(f.env,'Error');await noteGateway(f.env,'claim',503);
  assert.equal(phase().scheduler_code,'Error');assert.equal(phase().gateway_phase,'claim');
  assert.equal(phase().gateway_status,503);assert.equal(phase().encoder_code,'exit_15');
  const before=JSON.stringify(phase());
  await noteEncoder(f.env,'SECRET',sentinel);await noteEncoder(f.env,'start',sentinel);
  await noteGateway(f.env,'https://private.example',200);await noteScheduler(f.env,sentinel);
  assert.equal(JSON.stringify(phase()),before);
  assert.ok(!before.includes('SECRET'));assert.ok(!before.includes('https://'));
  assert.equal(f.sql.prepare('SELECT count(*) n FROM pi_short_encoder_health').get().n,1);
  const realPrepare=f.env.PI_GIFTS_DB.prepare.bind(f.env.PI_GIFTS_DB);
  f.env.PI_GIFTS_DB.prepare=(sql)=>{if(sql.includes('pi_short_encoder_health'))throw Error(sentinel);return realPrepare(sql)};
  const healthy=new PiShortProcessorGateway({},f.env),id=jobId();
  assert.equal((await f.begin('pi:diagnostic-unavailable',id,10)).status,200);
  const part=await f.part('pi:diagnostic-unavailable',id,new Uint8Array(10));
  assert.equal((await f.call('pi:diagnostic-unavailable','shortPiFinish',{id,parts:[{partNumber:1,etag:part.etag}]})).status,202);
  assert.equal((await start(base,{PiShortProcessorGateway:healthy})).status,202);
  const headers={Authorization:'Bearer '+f.env.PI_SHORTS_PROCESSOR_TOKEN};
  const claim=await healthy.fetch(new Request('http://'+piEncoderHost+'/internal/pi-short-processing/claim',{method:'POST',headers}));
  assert.equal(claim.status,200);assert.equal((await claim.json()).job.id,id);
});


test('real Pi queue positions and measured progress belong to current lease and owner only',async t=>{
  const f=setup(t),a=jobId(),b=jobId(),uid='pi:episode',other='pi:other';
  for(const [id,user] of [[a,uid],[b,other]]){
    assert.equal((await f.begin(user,id,10)).status,200);
    const part=await f.part(user,id,new Uint8Array(10));
    assert.equal((await f.call(user,'shortPiFinish',{id,parts:[{partNumber:1,etag:part.etag}]})).status,202);
  }
  const status=async user=>(await f.call(user,'shortPiStatus')).items[0];
  assert.equal((await status(uid)).queuePosition,1);assert.equal((await status(other)).queuePosition,2);
  assert.equal((await f.call('pi:outsider','shortPiStatus')).items.length,0);
  const {job}=await f.process('claim');
  assert.equal(job.id,a);assert.equal((await status(uid)).phase,'preparing');
  assert.equal((await status(other)).queuePosition,1);
  assert.equal((await f.process(a+'/progress',job.lease,'POST','{"percent":null}')).status,200);
  assert.equal((await status(uid)).phase,'encoding');assert.equal((await status(uid)).percent,null);
  assert.equal((await f.process(a+'/progress',crypto.randomUUID(),'POST','{"percent":80}')).status,409);
  assert.equal((await f.process(a+'/progress',job.lease,'POST','{"percent":100}')).status,400);
  assert.equal((await f.process(a+'/progress',job.lease,'POST','{"percent":20}')).status,200);
  assert.equal((await status(uid)).percent,20);
  assert.equal((await f.process(a+'/progress',job.lease,'POST','{"percent":40}')).status,200);
  assert.equal((await status(uid)).percent,20);
  f.advance(10);await f.process(a+'/progress',job.lease,'POST','{"percent":40}');
  assert.equal((await status(uid)).percent,40);
  f.advance(10);await f.process(a+'/progress',job.lease,'POST','{"percent":30}');
  assert.equal((await status(uid)).percent,40);
  assert.equal((await f.process(a+'/failed',job.lease)).status,200);
  assert.equal((await status(uid)).phase,'failed');assert.equal((await status(uid)).percent,null);
  assert.equal((await f.call(uid,'shortPiRetry',{id:a})).status,202);
  assert.equal((await status(uid)).phase,'queued');assert.equal((await status(uid)).percent,null);
  assert.equal((await f.process(a+'/progress',job.lease,'POST','{"percent":99}')).status,409);
  const {job:next}=await f.process('claim');assert.equal(next.id,b);
  const {job:retry}=await f.process('claim');assert.equal(retry.id,a);assert.notEqual(retry.lease,job.lease);
  await f.process(a+'/progress',retry.lease,'POST','{"percent":99}');
  await f.process(a+'/output',retry.lease);
  assert.equal((await status(uid)).phase,'publishing');assert.equal((await status(uid)).percent,null);
  const out=await f.process(a+'/part/1',retry.lease,'PUT',new Uint8Array(5),{'X-Clipi-Output-Size':'5'});
  await f.process(a+'/poster',retry.lease,'PUT',new Uint8Array([255,216,255,217]));
  assert.equal((await f.process(a+'/publish',retry.lease,'POST',JSON.stringify({size:5,parts:[{partNumber:1,etag:out.etag}]}))).state,'ready');
  assert.equal((await status(uid)).phase,'ready');assert.equal((await status(uid)).percent,100);
  assert.equal(f.sql.prepare('SELECT count(*) n FROM pi_short_progress WHERE id=?').get(a).n,0);
});


test('Android progress operation requires its mobile route and exact creator identity',async t=>{
  const f=setup(t),owner='native-progress-owner',other='native-progress-visitor',route='/mobile-community/account-number';
  const made=await f.call(owner,'shortPrepare',{title:'Android episode'},'google.com',route);
  assert.equal(made.status,200);const clip=made.id;
  const call=(uid,provider='google.com',path=route)=>f.call(uid,'shortAndroidStatus',{clip},provider,path);
  assert.equal((await call(owner)).phase,'uploading');assert.equal((await call(other)).status,404);
  assert.equal((await call('pi:owner','custom','/account-number')).status,404);
  f.sql.prepare("UPDATE short_clip SET object_key='cloud/fixture' WHERE id=?").run(clip);
  assert.equal((await call(owner)).phase,'unavailable');assert.equal((await call(owner)).published,true);
  f.env.CLIPI_STREAM={};
  assert.equal((await call(owner)).phase,'queued');assert.equal((await call(owner)).percent,null);
});

const editorProject=(size)=>({
  sources:[{kind:'video',size,duration:2},{kind:'video',size,duration:2}],
  manifest:{version:1,segments:[
    {source:1,in:.2,out:1.7,speed:1.5,volume:0,filter:'warm',effect:'fade'},
    {source:0,in:0,out:1.5,speed:1,volume:0,filter:'mono',effect:'vignette'}
  ],overlays:[
    {kind:'text',text:'الحلقة الأولى — نص عربي طويل\nمشاهدة جديدة مع Clipi 🎬 2026',font:'bold',color:'#FFFFFF',start:0,end:1.3,x:.5,y:.3,size:.08},
    {kind:'sticker',sticker:'heart',start:.8,end:2.4,x:.75,y:.75,size:.15}
  ],audio:[{kind:'sfx',effect:'whoosh',at:.5,volume:.65}],
  cover:{time:1.3,title:'جوهرة التنين — الحلقة الأولى\nClipi 2026 🎬',font:'bold',color:'#FFFF00',x:.5,y:.8,size:.09}},
  title:'Editor fixture',allowDownload:false,size:size*2
});
function editorApi(f,uid,id,provider=uid.startsWith('pi:')?'custom':'google.com'){
 const route=uid.startsWith('pi:')?'/account-number':'/mobile-community/account-number';
 return {
   call:(op,extra={})=>f.call(uid,op,{id,...extra},provider,route),
   fetch:(path,method='GET',body,headers={})=>worker.fetch(new Request('https://clipi.test'+path,{method,body,
     headers:{Authorization:'Bearer '+token(uid,provider),...headers}}),f.env),
   part:async body=>{const r=await worker.fetch(new Request('https://clipi.test/shorts/editor-upload/'+id+'/1',{method:'PUT',body,
     headers:{Authorization:'Bearer '+token(uid,provider),'Content-Type':'application/octet-stream'}}),f.env);return {status:r.status,...await r.json()};}
 };
}
test('editor is owner and edition scoped, quota reserved, unpublished preview and explicit cover publication',async t=>{
 const f=setup(t,true),id=jobId(),uid='pi:editor',other='native-editor',p=editorProject(5);
 const owner=editorApi(f,uid,id),outsider=editorApi(f,other,id);
 assert.equal((await owner.call('shortEditBegin',{...p,manifest:{...p.manifest,unknown:'unsafe'}})).status,400);
 assert.equal((await owner.call('shortEditBegin',p)).state,'uploading');
 assert.equal((await owner.call('shortEditBegin',p)).state,'uploading');
 assert.equal((await owner.call('shortEditBegin',{...p,title:'changed'})).status,400);
 assert.equal((await owner.call('shortEditBegin',{...p,allowDownload:true})).status,400);
 assert.equal((await outsider.call('shortEditStatus')).status,404);
 assert.equal((await outsider.part(new Uint8Array(10))).status,404);
 assert.equal((await f.part(uid,id,new Uint8Array(10))).status,404,'legacy upload path cannot write an edit');
 const uploaded=await owner.part(new Uint8Array(10));
 assert.equal(uploaded.status,200);
 assert.equal((await owner.call('shortEditFinish',{parts:[{partNumber:1,etag:uploaded.etag}]})).state,'processing');
 assert.equal((await owner.call('shortEditStatus')).phase,'queued');
 const {job}=await f.process('claim');assert.equal(job.id,id);assert.equal(job.edit.manifest.segments.length,2);assert.equal(job.edit.sources.length,2);
 assert.equal((await owner.call('shortEditCancel')).status,409,'active render cannot be deleted');
 assert.equal((await owner.call('shortEditPublish')).status,409);
 const {lease}=job;
 await f.process(id+'/output',lease);
 const out=await f.process(id+'/part/1',lease,'PUT',new Uint8Array([0,0,0,8,102,116,121,112]),{'X-Clipi-Output-Size':'8'});
 await f.process(id+'/poster',lease,'PUT',new Uint8Array([255,216,255,217]));
 assert.equal((await f.process(id+'/publish',lease,'POST',JSON.stringify({size:8,parts:[{partNumber:1,etag:out.etag}]}))).state,'preview_ready');
 assert.equal((await owner.call('shortEditStatus')).previewReady,true);
 assert.equal((await owner.call('shortEditList')).items[0].id,id);
 assert.equal((await outsider.call('shortEditList')).items.length,0);
 assert.equal((await owner.call('shortEditStatus')).percent,null,'private preview is not public completion');
 const previewPath='/shorts/editor-preview/'+id;
 assert.equal((await worker.fetch(new Request('https://clipi.test'+previewPath),f.env)).status,401);
 assert.equal((await outsider.fetch(previewPath)).status,404);
 assert.equal((await owner.fetch(previewPath)).status,200);
 assert.equal((await owner.fetch(previewPath+'?poster=1')).headers.get('Content-Type'),'image/jpeg');
 assert.equal((await owner.fetch('/shorts/media/'+id)).status,404);
 assert.equal((await f.call(uid,'shortLookup',{clip:id})).clip,null);
 assert.equal((await owner.call('shortEditPublish')).state,'ready');
 assert.equal((await owner.call('shortEditPublish')).state,'ready');
 assert.equal((await owner.call('shortEditStatus')).percent,100);
 assert.equal((await outsider.fetch('/shorts/media/'+id+'?poster=1')).status,200);
 assert.equal((await outsider.fetch('/shorts/media/'+id+'?download=1')).status,403);
 const piLookup=await f.call(uid,'shortLookup',{clip:id});
 const androidLookup=await f.call(other,'shortLookup',{clip:id},'google.com','/mobile-community/account-number');
 assert.equal(piLookup.clip.poster,'/shorts/media/'+id+'?poster=1');
 assert.equal(androidLookup.clip.poster,piLookup.clip.poster);
 assert.equal(androidLookup.clip.allowDownload,false);
 assert.equal(f.row(id).original_deleted,1);
 assert.equal(f.sql.prepare('SELECT sources FROM pi_short_edit WHERE id=?').get(id).sources,'[]');
 assert.equal((await owner.fetch(previewPath)).status,404);
});
test('Android editor route supports bounded raw multipart, rejects Pi owner impersonation, and cancels without publication',async t=>{
 const f=setup(t),id=jobId(),uid='native-editor-owner',api=editorApi(f,uid,id),p=editorProject(5);
 assert.equal((await api.call('shortEditBegin',p)).status,200);
 assert.equal((await api.part(new Uint8Array(10))).status,200);
 assert.equal((await f.call(uid,'shortEditStatus',{id},'google.com','/account-number')).status,403);
 assert.equal((await api.call('shortEditCancel')).cancelled,true);
 assert.equal((await api.call('shortEditCancel')).cancelled,true);
 assert.equal((await api.call('shortEditList')).items.length,0);
 assert.equal((await api.call('shortEditBegin',p)).code,'PI_SHORT_UPLOAD_EXPIRED');
 assert.equal(f.row(id).state,'discarded');
 assert.equal(f.sql.prepare('SELECT count(*) n FROM short_clip WHERE id=?').get(id).n,0);
});
test('actual Python editor renders a private multi-source preview through the Worker gateway, then creator publishes it',{skip:!process.env.CLIPI_REAL_ENCODER_FIXTURE},async t=>{
 const f=setup(t,true),id=jobId(),uid='native-editor-real',api=editorApi(f,uid,id);
 const file=readFileSync(process.env.CLIPI_REAL_ENCODER_FIXTURE),p=editorProject(file.length);
 assert.equal((await api.call('shortEditBegin',p)).status,200);
 const part=await api.part(Buffer.concat([file,file]));
 assert.equal(part.status,200);
 assert.equal((await api.call('shortEditFinish',{parts:[{partNumber:1,etag:part.etag}]})).state,'processing');
 const gateway=new PiShortProcessorGateway({},f.env),events=[];
 const server=createServer(async(req,res)=>{
   try{
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const body=Buffer.concat(chunks);
    const r=await gateway.fetch(new Request('http://'+piEncoderHost+req.url,{method:req.method,headers:req.headers,...(req.method==='GET'?{}:{body})}));
    events.push([req.url,r.status]);const data=Buffer.from(await r.arrayBuffer());res.writeHead(r.status,Object.fromEntries(r.headers));res.end(data);
   }catch(e){res.writeHead(500);res.end();throw e;}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
 const result=await new Promise((resolve,reject)=>{
  const child=spawn('python3',['deploy/pi-video-processor/processor.py','--once'],{env:{PATH:process.env.PATH,CLIPI_PI_ORIGIN:'http://127.0.0.1:'+server.address().port,PI_SHORTS_PROCESSOR_TOKEN:f.env.PI_SHORTS_PROCESSOR_TOKEN,NO_PROXY:'127.0.0.1'},stdio:['ignore','pipe','pipe']});
  let output='';child.stdout.on('data',c=>output+=String(c));child.stderr.on('data',c=>output+=String(c));child.on('error',reject);child.on('close',code=>resolve({code,output}));
 });
 assert.equal(result.code,0,result.output);
 const status=await api.call('shortEditStatus');assert.equal(status.state,'preview_ready');assert.equal(status.percent,null);
 const raw=await api.fetch(status.previewUrl);assert.equal(raw.status,200);const bytes=Buffer.from(await raw.arrayBuffer());assert.ok(bytes.includes(Buffer.from('ftyp')));
 const poster=await api.fetch(status.posterUrl);assert.equal(poster.status,200);assert.ok(Buffer.from(await poster.arrayBuffer()).length>1000);
 assert.equal((await api.call('shortEditPublish')).state,'ready');
 assert.equal((await api.fetch('/shorts/media/'+id+'?poster=1')).status,200);
 assert.ok(events.some(([path,status])=>path.endsWith('/publish')&&status===200));
});

test('actual Python replacement renders owner source, keeps original until approval, preserves original ID and metadata',{skip:!process.env.CLIPI_REAL_ENCODER_FIXTURE},async t=>{
 const f=setup(t,true),id=jobId(),uid='native-editor-real',api=editorApi(f,uid,id);
 const file=readFileSync(process.env.CLIPI_REAL_ENCODER_FIXTURE),p=editorProject(file.length),clip=jobId();
 await api.call('shortEditList');
 const oldKey='pi-display/'+clip+'/'+jobId()+'.mp4';
 await f.env.PI_SHORTS_PRIVATE.put(oldKey,file);
 f.sql.prepare('INSERT INTO short_clip(id,owner,title,object_key) VALUES(?,?,?,?)').run(clip,uid,'Original title',oldKey);
 f.sql.prepare('INSERT INTO short_download_policy VALUES(?,?)').run(clip,0);
 const rowBefore=f.sql.prepare('SELECT rowid,* FROM short_clip WHERE id=?').get(clip);
 f.sql.prepare('INSERT INTO short_reaction VALUES(?,?,?)').run(clip,'pi:fan','love');
 f.sql.prepare('INSERT INTO short_comment VALUES(?,?,?,?)').run(clip,'pi:fan','fixture-nonce','Existing comment');
 f.sql.prepare('INSERT INTO short_visit VALUES(?,?,?,?)').run(clip,'pi:fan','fixture-visit',1);
 f.sql.prepare('INSERT INTO short_overlay VALUES(?,?)').run(clip,'Legacy overlay');
 f.sql.prepare('INSERT INTO short_captions VALUES(?,?)').run(clip,'[{"at":0,"text":"Legacy cue"}]');

 const src=await api.call('shortEditSource',{clip});
 assert.equal(src.status,200,JSON.stringify(src)); assert.equal(src.size,file.length);
 const other=editorApi(f,'pi:other',id);
 assert.equal((await other.call('shortEditSource',{clip})).status,404);
 assert.equal((await other.fetch(src.url)).status,404);
 assert.equal((await worker.fetch(new Request('https://clipi.test'+src.url),f.env)).status,401);
 assert.deepEqual(Buffer.from(await (await api.fetch(src.url)).arrayBuffer()),file);
 Object.assign(p,{replaceClip:clip,replaceRevision:src.revision});

 assert.equal((await api.call('shortEditBegin',p)).status,200);
 const part=await api.part(Buffer.concat([file,file]));
 assert.equal(part.status,200);
 assert.equal((await api.call('shortEditFinish',{parts:[{partNumber:1,etag:part.etag}]})).state,'processing');
 const gateway=new PiShortProcessorGateway({},f.env),events=[];
 const server=createServer(async(req,res)=>{
   try{
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const body=Buffer.concat(chunks);
    const r=await gateway.fetch(new Request('http://'+piEncoderHost+req.url,{method:req.method,headers:req.headers,...(req.method==='GET'?{}:{body})}));
    events.push([req.url,r.status]);const data=Buffer.from(await r.arrayBuffer());res.writeHead(r.status,Object.fromEntries(r.headers));res.end(data);
   }catch(e){res.writeHead(500);res.end();throw e;}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
 const result=await new Promise((resolve,reject)=>{
  const child=spawn('python3',['deploy/pi-video-processor/processor.py','--once'],{env:{PATH:process.env.PATH,CLIPI_PI_ORIGIN:'http://127.0.0.1:'+server.address().port,PI_SHORTS_PROCESSOR_TOKEN:f.env.PI_SHORTS_PROCESSOR_TOKEN,NO_PROXY:'127.0.0.1'},stdio:['ignore','pipe','pipe']});
  let output='';child.stdout.on('data',c=>output+=String(c));child.stderr.on('data',c=>output+=String(c));child.on('error',reject);child.on('close',code=>resolve({code,output}));
 });
 assert.equal(result.code,0,result.output);
 const status=await api.call('shortEditStatus');assert.equal(status.state,'preview_ready');assert.equal(status.percent,null);
 const raw=await api.fetch(status.previewUrl);assert.equal(raw.status,200);const bytes=Buffer.from(await raw.arrayBuffer());assert.ok(bytes.includes(Buffer.from('ftyp')));
 const poster=await api.fetch(status.posterUrl);assert.equal(poster.status,200);assert.ok(Buffer.from(await poster.arrayBuffer()).length>1000);
 assert.equal(status.replaceClip,clip);
 assert.deepEqual(f.sql.prepare('SELECT rowid,* FROM short_clip WHERE id=?').get(clip),rowBefore);
 assert.deepEqual(Buffer.from(await (await api.fetch('/shorts/media/'+clip)).arrayBuffer()),file);
 const resultPublish=await api.call('shortEditPublish');assert.equal(resultPublish.state,'ready',JSON.stringify(resultPublish));assert.equal(resultPublish.clip.id,clip);
 assert.equal((await api.call('shortEditPublish')).clip.id,clip);
 const after=f.sql.prepare('SELECT rowid,* FROM short_clip WHERE id=?').get(clip);
 assert.equal(after.rowid,rowBefore.rowid);assert.equal(after.title,rowBefore.title);assert.equal(after.owner,uid);assert.notEqual(after.object_key,oldKey);
 assert.equal(f.sql.prepare('SELECT count(*) n FROM short_clip').get().n,1);
 for(const [table,value] of [['short_reaction','love'],['short_like','pi:fan'],['short_comment','Existing comment'],['short_visit','fixture-visit'],['short_overlay','Legacy overlay']]){
  const row=f.sql.prepare('SELECT * FROM '+table+' WHERE clip=?').get(clip);
  assert.ok(Object.values(row).includes(value),table+' unchanged');
 }
 const lookup=await api.call('shortLookup',{clip});
 assert.equal(lookup.clip.mediaRevision,after.object_key.split('/').at(-1).replace('.mp4',''));
 assert.equal(lookup.clip.streamReady,0);
 assert.deepEqual(Buffer.from(await (await api.fetch('/shorts/media/'+clip)).arrayBuffer()),bytes);
 assert.equal((await api.fetch('/shorts/media/'+clip+'?poster=1')).status,200);
 assert.equal((await api.fetch('/shorts/media/'+clip+'?download=1')).status,403);
 assert.equal((await api.fetch(src.url)).status,404);
 assert.ok(f.objects.has(oldKey));await cleanPiShorts(f.env);assert.ok(f.objects.has(oldKey));
 f.advance(86401);await cleanPiShorts(f.env);assert.ok(!f.objects.has(oldKey));assert.ok(f.objects.has(after.object_key));
 assert.ok(events.some(([path,status])=>path.endsWith('/publish')&&status===200));
});

test('existing replacement CAS rejects stale or foreign source and cancel leaves original untouched',async t=>{
 const f=setup(t,true),uid='pi:replace-owner',clip=jobId(),id=jobId(),p=editorProject(5),owner=editorApi(f,uid,id);
 await owner.call('shortEditList');
 const key='pi-display/'+clip+'/'+jobId()+'.mp4';await f.env.PI_SHORTS_PRIVATE.put(key,new Uint8Array(5));
 f.sql.prepare('INSERT INTO short_clip(id,owner,title,object_key) VALUES(?,?,?,?)').run(clip,uid,'Unchanged',key);
 const src=await owner.call('shortEditSource',{clip});assert.equal(src.status,200);
 Object.assign(p,{replaceClip:clip,replaceRevision:src.revision});
 assert.equal((await editorApi(f,'pi:foreign',id).call('shortEditBegin',p)).status,404);
 assert.equal((await owner.call('shortEditBegin',{...p,replaceRevision:'0'.repeat(64)})).code,'SHORT_EDIT_STALE');
 assert.equal((await owner.call('shortEditBegin',p)).state,'uploading');
 assert.equal((await owner.call('shortEditList')).items[0].replaceClip,clip);
 assert.equal((await owner.call('shortEditCancel')).cancelled,true);
 assert.ok(f.objects.has(key));assert.equal(f.sql.prepare('SELECT object_key FROM short_clip WHERE id=?').get(clip).object_key,key);
 const stale=editorApi(f,uid,jobId());assert.equal((await stale.call('shortEditBegin',p)).state,'uploading');
 const part=await stale.part(new Uint8Array(10));await stale.call('shortEditFinish',{parts:[{partNumber:1,etag:part.etag}]});
 const {job}=await f.process('claim');const lease=job.lease;
 await f.process(job.id+'/output',lease);
 const out=await f.process(job.id+'/part/1',lease,'PUT',new Uint8Array([0,0,0,8,102,116,121,112]),{'X-Clipi-Output-Size':'8'});
 await f.process(job.id+'/poster',lease,'PUT',new Uint8Array([255,216,255,217]));
 assert.equal((await f.process(job.id+'/publish',lease,'POST',JSON.stringify({size:8,parts:[{partNumber:1,etag:out.etag}]}))).state,'preview_ready');
 const competing='pi-display/'+clip+'/'+jobId()+'.mp4';await f.env.PI_SHORTS_PRIVATE.put(competing,new Uint8Array(7));
 f.sql.prepare('UPDATE short_clip SET object_key=? WHERE id=?').run(competing,clip);
 assert.equal((await stale.call('shortEditPublish')).code,'SHORT_EDIT_STALE');
 assert.equal((await stale.call('shortEditCancel')).cancelled,true);
 assert.ok(f.objects.has(competing));assert.equal(f.sql.prepare('SELECT object_key FROM short_clip WHERE id=?').get(clip).object_key,competing);
});
