import test from 'node:test';
import assert from 'node:assert/strict';
import {isEligibleArenaRoom,eligibleArenaRooms,arenaEntryDecision} from '../arena-menu-routing.mjs';
const base={id:'r',status:'open',type:'audio',ownerUid:'pi:host'};
test('main entry lists only eligible Pi voice/video rooms, never official help or blocked/non-Pi hosts',()=>{
 const rooms=[base,{...base,id:'video',type:'video'},{...base,id:'closed',status:'closed'},{...base,id:'android',ownerUid:'android:host'},{...base,id:'clipi-admin-help'},{...base,id:'blocked',ownerUid:'pi:blocked'}];
 assert.deepEqual(eligibleArenaRooms(rooms,'pi:user',['pi:blocked']).map(r=>r.id),['r','video']);
 assert.equal(isEligibleArenaRoom(base,'android:user'),false);
 assert.equal(isEligibleArenaRoom({...base,type:'other'},'pi:user'),false);
});
test('the existing valid room is reused, a host is never silently switched, absent/ineligible room shows discovery',()=>{
 assert.equal(arenaEntryDecision(base,'pi:user'),'resume');
 assert.equal(arenaEntryDecision(base,'pi:host'),'resume');
 assert.equal(arenaEntryDecision({...base,type:'other'},'pi:host'),'host-blocked');
 assert.equal(arenaEntryDecision(null,'pi:user'),'choose');
 assert.equal(arenaEntryDecision({...base,ownerUid:'android:host'},'pi:user'),'choose');
});
