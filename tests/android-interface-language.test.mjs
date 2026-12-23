import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ui,setInterfaceLanguage,interfaceLocale,subscribeInterface,interfaceRevision,isRTL} from '../interface-language.mjs';
import {languageNames,sources,copyId} from '../interface-keys.mjs';
import {androidCopy,androidGameActions} from '../interface-android-copy.mjs';

test('all 30 supported languages have immediate translated game actions and update without reopening',()=>{
  let revisions=0;
  const unsubscribe=subscribeInterface(()=>revisions++);
  const keys=Object.values(androidGameActions.ar);
  assert.equal(Object.keys(languageNames).length,30);
  for(const code of Object.keys(languageNames)){
    setInterfaceLanguage(code);
    assert.equal(interfaceLocale(),code);
    assert.deepEqual(keys.map(ui),Object.values(androidGameActions[code]));
    assert.ok(keys.every((key,index)=>code==='ar'||ui(key)!==keys[index]));
    assert.equal(isRTL(),['ar','he','fa','ur'].includes(code));
  }
  unsubscribe();
  assert.ok(revisions>=29);
  assert.ok(interfaceRevision()>=29);
});
test('new labels are registered, and English switches game, room, account and store copy immediately',()=>{
  for(const source of Object.keys(androidCopy))assert.equal(sources.get(copyId(source)),source);
  setInterfaceLanguage('en');
  for(const source of ['العب','العب عالميًا','العب مع صديق','العب مرة أخرى','متجر ثيمات الألعاب','التصنيف العالمي','طاولات مفتوحة الآن','الميكروفون مكتوم','استعادة جلسة الدخول','إدارة الحساب','العضوية الملكية','مملوك','الشارات']){
    assert.ok(!/[\u0620-\u064a]/u.test(ui(source)),source);
  }
  assert.equal(ui('اسم خاص بالمستخدم'),'اسم خاص بالمستخدم');
  setInterfaceLanguage('ar');
  assert.equal(ui('العب مع صديق'),'العب مع صديق');
});
test("game entry and local player names use the translation helper, not raw Arabic",()=>{
  const source=fs.readFileSync(new URL('../ProfileGames.js',import.meta.url),'utf8');
  for(const key of ['العب عالميًا','العب مع صديق','العب مرة أخرى','لاعب','أنت','شريكك','الكمبيوتر']){
    assert.ok(source.includes("appText('"+key+"')"),key);
  }
});
