import test from 'node:test';
import assert from 'node:assert/strict';
import {incomingEntries} from '../entranceStyles.mjs';
test('room admission uses visit-scoped signals even on fast bootstrap; duplicate snapshots do not replay',()=>{
  const self={uid:'phone:fixture',entranceId:'entry-1',ride:24};
  const other={uid:'pi:entrant',entranceId:'entry-2',ride:3,managedEntrance:{video:'/owner-media/12345678-aaaa-aaaa-aaaa-123456789abc'}};
  const bootstrap=incomingEntries(null,[],self.uid,[self]);
  assert.deepEqual(bootstrap.arrivals,[self]);
  const next=incomingEntries(bootstrap.known,[],self.uid,[self,other,other]);
  assert.deepEqual(next.arrivals,[other]);
  assert.deepEqual(incomingEntries(next.known,[],self.uid,[self,other]).arrivals,[]);
  const reentry={...other,entranceId:'entry-3'};
  assert.deepEqual(incomingEntries(next.known,[],self.uid,[reentry]).arrivals,[reentry]);
  assert.deepEqual(incomingEntries(null,[other],self.uid,[]).arrivals,[]);
});
test('legacy roster fallback suppresses incumbents and repeated same admission',()=>{
 const self={uid:'self',entranceId:'1'},incumbent={uid:'other',entranceId:'2'};
 const joined=incomingEntries(null,[self,incumbent],'self');
 assert.deepEqual(joined.arrivals,[self]);
 const missing=incomingEntries(joined.known,[self],'self');
 assert.deepEqual(incomingEntries(missing.known,[self,incumbent],'self').arrivals,[]);
});
