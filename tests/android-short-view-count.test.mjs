import test from 'node:test';
import assert from 'node:assert/strict';
import {knownViews,latestViews,viewLabel} from '../short-view-count.mjs';
import {readFileSync} from 'node:fs';
test('historical and zero counts display; missing or malformed values are not invented',()=>{
 assert.equal(knownViews(0),true);assert.equal(knownViews(null),false);assert.equal(knownViews('10'),false);
 assert.equal(viewLabel(0,'Views','en'),'👁 0 · Views');
 assert.equal(viewLabel(10000,'Views','en'),'👁 10,000 · Views');
 assert.equal(viewLabel(undefined,'Views','en'),'');
 assert.equal(latestViews(12,10,15),15);assert.equal(latestViews(undefined,null),null);
});
test('public count in feed, profile tiles and video search is independent of ownership',()=>{
 const home=readFileSync(new URL('../ShortVideoHome.js',import.meta.url),'utf8');
 const grid=readFileSync(new URL('../ProfileShorts.js',import.meta.url),'utf8');
 const search=readFileSync(new URL('../DiscoveryScreens.js',import.meta.url),'utf8');
 const telemetry=readFileSync(new URL('../useWatchVisit.js',import.meta.url),'utf8');
 assert.match(home,/!isPhotoPost&&knownViews\(latestViews\(item.views,stats\?\.views,reportedViews\)\)/);
 assert.match(grid,/!clip.photoCount&&knownViews\(clip.views\)/);
 assert.match(search,/kind==='videos'\?\[seriesKind\(x\)==='redirect'/);
 assert.match(telemetry,/if\(visit.current===session\)onRecordedRef.current\?\.\(result\?\.views\)/);
 assert.match(telemetry,/op:'shortWatch',clip,visit:session.id,finished:complete/);
});
