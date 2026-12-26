import test from 'node:test';
import assert from 'node:assert/strict';
import {PLAY_NOMINAL_USD_PACKAGES,playSku,playRate,availablePlayPackages} from '../android-play-pricing.mjs';
test('new nominal catalog has distinct SKUs and does not reinterpret legacy entitlements',()=>{
 assert.deepEqual(PLAY_NOMINAL_USD_PACKAGES.map(n=>playSku(n,670)),['clipi_diamonds_670','clipi_diamonds_3350','clipi_diamonds_6700','clipi_diamonds_20100','clipi_diamonds_40200','clipi_diamonds_67000']);
 assert.deepEqual(PLAY_NOMINAL_USD_PACKAGES.map(n=>playSku(n,1000)),['clipi_diamonds_1000','clipi_diamonds_5000','clipi_diamonds_10000','clipi_diamonds_30000','clipi_diamonds_60000','clipi_diamonds_100000']);
 assert.equal(playRate(undefined),670);assert.equal(playRate('verified'),670);assert.equal(playRate('1000-v2'),1000);
});
test('only actual localized store prices make a package available; no cross-catalog fallback',()=>{
 const prices={clipi_diamonds_670:'JOD 0.710',clipi_diamonds_5000:'EGP 299',clipi_diamonds_1000:'',clipi_diamonds_30000:30};
 assert.deepEqual(availablePlayPackages(670,prices),[1]);assert.deepEqual(availablePlayPackages(1000,prices),[5]);
});
