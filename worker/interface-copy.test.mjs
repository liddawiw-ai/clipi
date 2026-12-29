import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {languages} from '../pi-web/languages.mjs';
import {interfaceCopy} from './interface-copy.mjs';
import {copyId,languageNames,sources} from '../pi-web/interface-keys.mjs';
import {videoActions,roomActions,english} from '../pi-web/interface-copy.mjs';
import {configureInterface,setInterfaceLanguage,ui,uiError,isRTL} from '../pi-web/interface-language.mjs';

test('video settings have offline labels in every offered language and English copy does not leak Arabic',()=>{
  configureInterface('','ar');
  assert.deepEqual(Object.keys(languages).sort(),Object.keys(languageNames).sort());
  assert.equal(uiError(new Error('Failed to fetch')), 'تعذّر جلب البيانات');
  assert.equal(uiError('upstream debug text'), 'تعذّر إتمام العملية. حاول مجددًا.');

  for(const code of Object.keys(languageNames)){
    setInterfaceLanguage(code);
    assert.deepEqual(videoActions.ar.map(ui),videoActions[code]);
    assert.deepEqual(roomActions.ar.map(ui),roomActions[code]);
    assert.equal(isRTL(),['ar','ur','fa','he','ps','sd'].includes(code));
    assert.equal(ui('ليلى ٤٢'),'ليلى ٤٢');
  }
  setInterfaceLanguage('en');
  assert.equal(uiError('مايك المضيف محمي'),'Host microphone is protected');
  for(const [id,key] of sources)if(/[\u0620-\u064a]/.test(key)){
    assert.ok(english[key]||videoActions.ar.includes(key),id);
    assert.doesNotMatch(ui(key),/[\u0620-\u064a]/);
  }
});
test('translations accept only release copy, deduplicate concurrent inference and reuse the stored language',async()=>{
  const sqlite=new DatabaseSync(':memory:');
  const db={prepare(query){const statement=(args=[])=>({run:()=>sqlite.prepare(query).run(...args),first:()=>sqlite.prepare(query).get(...args)});return {...statement(),bind:(...args)=>statement(args)};}};
  const calls=[];const env={PI_GIFTS_DB:db,AI:{async run(model,input){calls.push(input);await new Promise(r=>setTimeout(r,2));return {translated_text:'Fermer la salle pour tout le monde'};}}};
  const id=copyId('إغلاق الغرفة للجميع'),path='/interface-copy/fr/'+id;
  for(const invalid of ['/interface-copy/xx/'+id,'/interface-copy/fr/personal-data','/interface-copy/fr/'+id+'/extra'])assert.equal((await interfaceCopy(invalid,env)).status,400);
  const responses=await Promise.all([interfaceCopy(path,env),interfaceCopy(path,env)]);
  assert.ok(responses.every(r=>r.status===200));
  const cached=await interfaceCopy(path,env);
  assert.equal((await cached.json())[id],'Fermer la salle pour tout le monde');
  assert.equal(calls.length,1);
  assert.equal(calls[0].target_lang,'french');
  assert.equal(calls[0].text,english['إغلاق الغرفة للجميع']);
});

test('the translation endpoint returns original Arabic and release English for room messages without an inference service',async()=>{
  const source='إغلاق الغرفة للجميع',id=copyId(source);
  for(const [code,label] of [['ar',source],['en',english[source]]]){
    const res=await interfaceCopy('/interface-copy/'+code+'/'+id,{});
    assert.equal(res.status,200);
    assert.deepEqual(await res.json(),{[id]:label});
  }
});

test('new languages retain vetted wallet and first-view labels offline; Telugu never requests unsupported translation',async()=>{
  const {extendedLocales,extendedCore}=await import('../pi-web/extended-locales.mjs');
  const {guestCopy}=await import('../pi-web/guest-copy.mjs');
  const {promotionCTA}=await import('../pi-web/series-promotion.mjs');
  for(const [code,locale] of Object.entries(extendedLocales)){
    assert.ok(languages[code].name===locale.name);
    assert.ok(languages[code].pi!==languages.en.pi);
    assert.ok(guestCopy[code]['ابدأ البث']!==guestCopy.en['ابدأ البث']);
    setInterfaceLanguage(code);
    for(const key of ['لا توجد فيديوهات بعد','فتح محفظة Pi','اربط محفظتي','حفظ العنوان للمراجعة'])assert.equal(ui(key),extendedCore[code][key],code+' '+key);
    assert.ok(promotionCTA(code).includes('DramaZivo'));
  }
  let requests=0;
  const oldFetch=global.fetch;
  try{
    global.fetch=async()=>{requests++;throw Error('unexpected request');};
    configureInterface('https://local-fixture.test','te',{read:()=>null,write:()=>{}});
    assert.equal(ui('رالي وادي القمر'),'Moon Valley Rally');
    await new Promise(r=>setTimeout(r,30));
    assert.equal(requests,0);
    const key='اربط محفظتي',id=copyId(key),res=await interfaceCopy('/interface-copy/te/'+id,{});
    assert.equal(res.status,200);
    assert.equal((await res.json())[id],extendedCore.te[key]);
  }finally{global.fetch=oldFetch;configureInterface('','en');}
});
