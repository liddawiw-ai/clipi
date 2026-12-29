import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {languages} from '../pi-web/languages.mjs';
import {walletGuide,walletGuideLocales} from '../pi-web/wallet-link-guide.mjs';
test('every offered locale has a self-contained guide; English is always available',()=>{
 for(const [code,meta] of Object.entries(languages)){
   assert.ok(walletGuideLocales.includes(code),code);
   const guide=walletGuide(code);
   assert.equal(guide.code,code);
   assert.equal(guide.direction,meta.direction);
   for(const key of ['title','linkHeading','linkBody','payHeading','payBody','note','warning']) assert.ok(guide[key]?.length>2,code+':'+key);
   if(code!=='en') assert.notEqual(guide.linkBody,walletGuide('en').linkBody,code);
 }
 assert.equal(walletGuide('unsupported').code,'en');
 assert.match(walletGuide('en').linkBody,/Save address for review FIRST.*Link my wallet again/);
 assert.match(walletGuide('en').note,/optional.*does not guarantee/);
 assert.match(walletGuide('ar').linkBody,/حفظ العنوان للمراجعة.*أولًا.*اربط محفظتي/);
 assert.match(walletGuide('ar').note,/اختياري.*لا يضمن/);
});
test('guide UI is strictly informational, with fixed English plus local copy and non-submit trigger',()=>{
 const jsx=readFileSync(new URL('../pi-web/WalletLinkGuide.jsx',import.meta.url),'utf8');
 assert.match(jsx,/type="button"/);
 assert.match(jsx,/walletGuide\('en'\)/);
 assert.match(jsx,/local\.code!=='en'/);
 assert.doesNotMatch(jsx,/\b(?:fetch|authenticate|createPayment|piSdk)\b/);
 const wallet=readFileSync(new URL('../pi-web/DiamondWallet.jsx',import.meta.url),'utf8');
 assert.match(wallet,/<WalletLinkGuide key=\{uid\}><button[^>]*onClick=\{linkWallet\}/);
});
