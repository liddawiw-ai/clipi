import {test} from 'node:test';
import assert from 'node:assert/strict';
import {conversionPercent,conversionLabel} from '../short-conversion-status.mjs';
test('conversion status displays only real measured percentages, honest waiting and final publication',()=>{
 const text=x=>x;
 for(const item of [{state:'processing',phase:'queued',queuePosition:2},{state:'processing',phase:'preparing'},{state:'processing',phase:'encoding',percent:null},{state:'processing',phase:'publishing',percent:99},{state:'failed',phase:'failed',percent:99},{state:'processing',phase:'encoding',percent:100}])assert.equal(conversionPercent(item),null);
 assert.equal(conversionPercent({state:'processing',phase:'encoding',percent:47}),47);
 assert.equal(conversionPercent({state:'ready',phase:'ready',percent:100}),100);
 assert.match(conversionLabel({state:'processing',phase:'queued',queuePosition:2},text),/2/);
});
