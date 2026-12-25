import test from 'node:test';import assert from 'node:assert/strict';import {feedQuery,feedPage,mergeFeedPage,loadFeedPreference,saveFeedPreference} from '../short-feed-scope.mjs';
test('scope selects following only and For You default, uses server next cursor',()=>{assert.deepEqual(feedQuery('following',101),{op:'shortList',mode:'following',before:101});assert.deepEqual(feedQuery('forYou'),{op:'shortList',mode:'forYou',personalize:true});assert.deepEqual(feedQuery('forYou',34,false),{op:'shortList',mode:'forYou',personalize:false,before:34});assert.equal(feedPage({clips:[{id:'a',cursor:50},{id:'b',cursor:90}],nextCursor:40}).nextCursor,40);assert.throws(()=>feedPage({clips:[{id:'a'}]}));assert.throws(()=>feedPage({clips:[],nextCursor:'1'}));assert.deepEqual(feedPage({clips:[],nextCursor:null}).clips,[]);});
test('paging does not duplicate or resurrect removed items',()=>{assert.deepEqual(mergeFeedPage([{id:'a'}],[{id:'a'},{id:'b'},{id:'b'},{id:'c'}],new Set(['c'])),[{id:'a'},{id:'b'}]);});

import {readFileSync} from 'node:fs';
test('native filesystem preference is isolated, persistent and waits for an outstanding write',async()=>{
  const files=new Map(),seen=[];
  let release;const wait=new Promise(resolve=>{release=resolve});
  const fs={documentDirectory:'file:///app-docs/',getInfoAsync:async path=>({exists:files.has(path)}),readAsStringAsync:async path=>files.get(path),writeAsStringAsync:async(path,value)=>{seen.push(path);if(path.includes('one%2Faccount'))await wait;files.set(path,value);}};
  assert.equal(await loadFeedPreference(fs,'one/account'),true);
  const saved=saveFeedPreference(fs,'one/account',false);
  const reread=loadFeedPreference(fs,'one/account');
  assert.equal(await loadFeedPreference(fs,'second'),true);
  await saveFeedPreference(fs,'second',true);release();await saved;
  assert.equal(await reread,false);assert.equal(await loadFeedPreference(fs,'one/account'),false);
  assert.equal(await loadFeedPreference(fs,'second'),true);assert.equal(new Set(seen).size,2);
});
test('failed write does not change persisted choice; corrupt/unavailable storage fails closed',async()=>{
  const fs={documentDirectory:'file:///app-docs/',getInfoAsync:async()=>({exists:true}),readAsStringAsync:async()=>'false',writeAsStringAsync:async()=>{throw Error('disk full')}};
  await assert.rejects(saveFeedPreference(fs,'example',true));
  assert.equal(await loadFeedPreference(fs,'example'),false);
  assert.equal(await loadFeedPreference({...fs,readAsStringAsync:async()=>'invalid'},'example'),false);
  assert.equal(await loadFeedPreference({...fs,documentDirectory:null},'example'),false);
});
test('gear updates happen only after durable save and never on stale authenticated account',()=>{
  const source=readFileSync(new URL('../ShortVideoHome.js',import.meta.url),'utf8');
  assert.match(source,/latestUid\.current===uid&&auth\(\)\.currentUser\?\.uid===uid/);
  assert.match(source,/if\(current&&accountCurrent\(\)\)\{setPersonalize\(enabled\)/);
  assert.match(source,/if\(!accountCurrent\(\)\|\|preferenceUid!==uid\|\|preferenceOperation\.current\)return/);
  assert.match(source,/await saveFeedPreference\(FileSystem,uid,value\);\s+if\(!valid\(\)\)return;\s+invalidate\(\);.*setPersonalize\(value\)/);
  assert.match(source,/feedPrefs===uid&&!!uid&&preferenceUid===uid/);
});
