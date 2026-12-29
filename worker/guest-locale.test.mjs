import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseGuestLocale,countryLocaleHint,supportedBrowserLocales} from '../pi-web/guest-locale.mjs';
import worker from './worker.mjs';
test('Pi guest first-visit language uses supported country, preferred language for multilingual countries, explicit saved override',()=>{
 for(const [country,preferred] of [['JO','ar'],['CN','zh-Hans'],['TW','zh-Hant'],['VN','vi'],['JP','ja'],['BR','pt'],['ES','es'],['DE','de'],['US','en']])assert.equal(chooseGuestLocale({country,browser:['en-US']}),preferred);
 assert.equal(chooseGuestLocale({country:'CA',browser:['fr-CA','en-US']}),'fr');
 assert.equal(chooseGuestLocale({country:'IN',browser:['ta-IN']}),'ta');
 assert.equal(chooseGuestLocale({country:'JO',browser:['en-US'],saved:'ja'}),'ja');
 assert.equal(chooseGuestLocale({country:'XX',browser:['zh-HK']}),'zh-Hant');
 assert.equal(chooseGuestLocale({browser:['zz','fil-PH']}),'fil');
 assert.equal(chooseGuestLocale({browser:['zz']}),'en');
 assert.deepEqual(supportedBrowserLocales(['zh-Hant-HK','tl','iw']),['zh-Hant','fil','he']);
});
test('country hint is only valid Cloudflare country, no user data or DB access',async()=>{
 assert.equal(countryLocaleHint({cf:{country:'JO'}}),'JO');
 assert.equal(countryLocaleHint({cf:{country:'XX'}}),null);
 assert.equal(countryLocaleHint({cf:{country:'bad'}}),null);
 const env={PI_GIFTS_NETWORK:'mainnet'};
 const request=new Request('https://test.local/guest/locale');Object.defineProperty(request,'cf',{value:{country:'JO',city:'Amman'}});
 const result=await worker.fetch(request,env);assert.equal(result.status,200);assert.deepEqual(await result.json(),{country:'JO'});assert.equal(result.headers.get('cache-control'),'no-store');
 assert.equal((await worker.fetch(new Request('https://test.local/guest/locale?country=CN'),env)).status,400);
 assert.equal((await worker.fetch(new Request('https://test.local/guest/locale',{method:'POST'}),env)).status,400);
});

import {guestCopy,guestText} from '../pi-web/guest-copy.mjs';
import {languages} from '../pi-web/languages.mjs';
test('guest-specific video terms are complete and precise in all 42 languages',()=>{
 assert.deepEqual(Object.keys(guestCopy).sort(),Object.keys(languages).sort());
 for(const row of Object.values(guestCopy))assert.ok(Object.values(row).every(v=>typeof v==='string'&&v.length));
 assert.equal(guestText('zh-Hans','ابدأ البث'),'开始直播');assert.equal(guestText('zh-Hans','تفضيلات الفيديوهات'),'视频推荐设置');assert.equal(guestText('en','أتابعهم'),'Following');
});

test('expanded language detection honors region, script, language preference and saved choice',()=>{
 assert.equal(chooseGuestLocale({country:'AF'}),'ps');
 assert.equal(chooseGuestLocale({country:'NP'}),'ne');
 assert.equal(chooseGuestLocale({country:'MM'}),'my');
 assert.equal(chooseGuestLocale({country:'SE'}),'sv');
 assert.equal(chooseGuestLocale({country:'FI'}),'fi');
 assert.equal(chooseGuestLocale({country:'LK'}),'si');
 for(const lang of ['pa','te','ne','mr','gu','ml'])assert.equal(chooseGuestLocale({country:'IN',browser:[lang+'-IN']}),lang);
 for(const lang of ['ps','sd'])assert.equal(chooseGuestLocale({country:'PK',browser:[lang+'-PK']}),lang);
 assert.equal(chooseGuestLocale({country:'PK',browser:['pa-Arab-PK']}),'ur');
 assert.equal(chooseGuestLocale({country:'SE',saved:'te'}),'te');
 assert.deepEqual(supportedBrowserLocales(['pa-Guru-IN','pa-Arab-PK','sd-Deva-IN','ps-AF','te-IN']),['pa','ps','te']);
});
