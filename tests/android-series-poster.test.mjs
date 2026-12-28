import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isPlayableLanding,prioritizeSeriesLanding,seriesContinueLabel} from '../short-series-dispatch.mjs';
import {languageNames} from '../interface-keys.mjs';
import {mergeFeedPage} from '../short-feed-scope.mjs';

const redirected={id:'1d3282d2-e8eb-417a-bb1c-6588fdb5b28a',kind:'viewer-zero-redirect',seriesSlot:4,views:1};
const normal={id:'normal',title:'Ordinary video',views:0};
const photo={id:'photo',photoCount:1};
const another={...redirected,id:'redirect-2',seriesSlot:5};
const founder={...redirected,kind:'viewer-zero-founder',ownerPlayback:true};
test('unopened home promotes the first real video over redirect-only rows, stable order and views',()=>{
 const rows=[redirected,another,photo,normal,{id:'next',views:4}];
 assert.deepEqual(prioritizeSeriesLanding(rows),[normal,redirected,another,photo,rows[4]]);
 assert.equal(rows[0],redirected);
 assert.deepEqual(prioritizeSeriesLanding([normal,redirected]),[normal,redirected]);
 assert.equal(isPlayableLanding(founder),true);
});
test('explicit video selection, all-promotions feed and profile order remain intact',()=>{
 const rows=[redirected,normal];
 assert.equal(prioritizeSeriesLanding(rows,true),rows);
 assert.deepEqual(prioritizeSeriesLanding([redirected,another]),[redirected,another]);
 assert.deepEqual(prioritizeSeriesLanding([redirected,photo]),[photo,redirected]);
 const next=mergeFeedPage([redirected,another],[another,normal]);
 assert.deepEqual(prioritizeSeriesLanding(next),[normal,redirected,another]);
 assert.equal(isPlayableLanding({...founder,ownerPlayback:false}),false);
});
test('all interface languages have meaningful plain CTA copy, not lock or free/paid labels',()=>{
 assert.equal(seriesContinueLabel('ar'),'تابع القصة على DramaZivo');
 assert.equal(seriesContinueLabel('en'),'Continue the story on DramaZivo');
 assert.equal(seriesContinueLabel('zh-Hans'),'在 DramaZivo 继续观看故事');
 for(const locale of Object.keys(languageNames))assert.match(seriesContinueLabel(locale),/DramaZivo/);
 assert.equal(seriesContinueLabel('xx'),seriesContinueLabel('en'));
});
test('native real home entry uses guarded ranking, picture assets and direct link without media playback, lock or paid labels',()=>{
 const home=readFileSync(new URL('../ShortVideoHome.js',import.meta.url),'utf8');
 const tile=readFileSync(new URL('../ProfileShorts.js',import.meta.url),'utf8');
 const discover=readFileSync(new URL('../DiscoveryScreens.js',import.meta.url),'utf8');
 const cover=readFileSync(new URL('../assets/series-viewer-zero-cover.jpg',import.meta.url));
 assert.equal(cover.readUInt16BE(0),0xffd8);
 const card=home.slice(home.indexOf('function SeriesRedirectCard'),home.indexOf('function SeriesFounderCard'));
 assert.match(card,/source=\{seriesCover\}/);
 assert.match(card,/seriesContinueLabel\(interfaceLocale\(\)\)/);
 assert.match(card,/Linking.openURL\(url\)/);
 assert.doesNotMatch(card,/🔒|مدفوعة|مجاني|<Player|shortVideoUrl|shortStreamUrl|useWatchVisit/);
 assert.match(home,/mode==='forYou'&&!initialId&&all.length&&seriesKind\(all\[0\]\)==='redirect'/);
 assert.match(home,/while\(!all.some\(isPlayableLanding\)&&page.current!=null/);
 assert.match(home,/all=prioritizeSeriesLanding\(all\);\s*}\s*playback.select\(all\[0\]\?\.id\)/);
 assert.doesNotMatch(tile+discover,/🔒|حلقة مدفوعة/);
 assert.match(tile,/source=\{seriesCover\}/);
 assert.match(discover,/seriesContinueLabel\(interfaceLocale\(\)\)/);
});
