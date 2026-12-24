import {test} from 'node:test';
import assert from 'node:assert/strict';
import {configureInterface,setInterfaceLanguage,ui,interfaceRevision} from '../interface-language.mjs';
import {copyId,languageNames,sources} from '../interface-keys.mjs';
import {extraEnglish,gameActions} from '../interface-extra-copy.mjs';
test('all 30 supported locales immediately translate the four main game buttons',()=>{
  assert.equal(Object.keys(languageNames).length,30);
  for(const lang of Object.keys(languageNames)){
    setInterfaceLanguage(lang);
    for(const [i,key] of ['العب','العب عالميًا','العب مع صديق','العب مرة أخرى'].entries()){
      assert.equal(ui(key),gameActions[lang]['action'+i],lang+' '+key);
    }
  }
});
test('Sky Guardian aids and descriptions are offline in all 30 locales',()=>{
  for(const lang of Object.keys(languageNames)){
    setInterfaceLanguage(lang);
    for(const [i,key] of ['مغناطيس الإمدادات','حقل الإبطاء','يجذب الإمدادات القريبة','يبطئ الأعداء وطلقاتهم'].entries()){
      assert.equal(ui(key),gameActions[lang]['action'+(i+4)],lang+' '+key);
      assert.ok(sources.has(copyId(key)));
    }
  }
});
test('new app labels switch to English and back, and are whitelisted for remote translation',()=>{
  setInterfaceLanguage('en');
  for(const key of Object.keys(extraEnglish)){
    assert.ok(sources.has(copyId(key)),key);
    assert.ok(ui(key)!==key,key);
  }
  assert.equal(ui('حارس سماء كليبي'),'Clipi Sky Guardian');
  assert.equal(ui('رالي وادي القمر'),'Moon Valley Rally');
  assert.equal(ui('لوحة تحكم المالك'),'Owner dashboard');
  assert.equal(ui('العب'),'Play');
  assert.equal(ui('هذه رسالة كتبها أحد المستخدمين'), 'هذه رسالة كتبها أحد المستخدمين');
  setInterfaceLanguage('ar');assert.equal(ui('رالي وادي القمر'),'رالي وادي القمر');
});
test('missing non-English pack is requested and changes the visible label when returned',async()=>{
  const original=global.fetch;
  const key='رالي وادي القمر',id=copyId(key);
  global.fetch=async url=>{
    assert.match(url,new RegExp('/interface-copy/fr/'+id));
    return {ok:true,json:async()=>({[id]:'Rallye de la vallée lunaire'})};
  };
  try{
    configureInterface('https://local-fixture.test','fr',{read:()=>null,write:()=>{}});
    const initial=interfaceRevision();
    assert.equal(ui(key),'Moon Valley Rally');
    await new Promise(r=>setTimeout(r,30));
    assert.ok(interfaceRevision()>initial);
    assert.equal(ui(key),'Rallye de la vallée lunaire');
  }finally{global.fetch=original;setInterfaceLanguage('en');}
});

test('aircraft hangar names, equipped status and final boss prompts translate offline across all 30 locales',()=>{
  for(const lang of Object.keys(languageNames)){
    setInterfaceLanguage(lang);
    for(const [i,key] of ['حظيرة الطائرات','مجاني','مفعّلة','قريبًا','العودة','زعيم المرحلة','اهزم الزعيم','نبضة الحماية','أورورا','الصقر القرمزي','الشبح الأزرق','الجناح الذهبي'].entries()){
      assert.equal(ui(key),gameActions[lang]['action'+(i+8)],lang+' '+key);
      assert.ok(sources.has(copyId(key)));
    }
  }
});

test('Space hazard and boss warning instructions are available offline in all 30 locales',()=>{
  const label='تجنب صخور الفضاء وراقب إنذار الزعيم قبل هجومه.';
  for(const lang of Object.keys(languageNames)){
    setInterfaceLanguage(lang);
    assert.equal(ui(label),gameActions[lang].action20,lang);
    assert.ok(sources.has(copyId(label)));
  }
});
