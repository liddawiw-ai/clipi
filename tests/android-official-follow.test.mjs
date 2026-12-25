import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
test('server-verified own official account is hidden; ordinary unfollowed users retain the banner',()=>{
  const src=read('OfficialFollow.js');
  assert.match(src,/op:'shortOfficialState'/);
  assert.match(src,/!result\.ownProfile&&result\.available&&!result\.following\?'available':'hidden'/);
  assert.match(src,/\['available','retry'\]\.includes\(status\)/);
  assert.match(src,/op:'shortOfficialFollow'/);
  assert.doesNotMatch(src,/حسابي|onOpenProfile|isAdmin|ownerDemo/);
});
test('official follow ignores stale replies and writes across authenticated account changes',()=>{
  const src=read('OfficialFollow.js');
  assert.match(src,/active\.current===session&&session\.uid===uid&&auth\(\)\.currentUser\?\.uid===uid/);
  assert.match(src,/if\(isCurrent\(session\)\)setState/);
  assert.match(src,/if\(!isCurrent\(session\)\|\|session\.writing/);
  assert.match(src,/if\(isCurrent\(session\)&&\(!result\.available\|\|result\.following\|\|result\.ownProfile\)\)/);
  assert.match(src,/if\(result\.following&&!result\.ownProfile\)onFollowChange/);
});
test('the real live entry and the account-keyed non-profile ribbon remain separate',()=>{
  const home=read('ShortVideoHome.js');
  assert.match(home,/!fromProfile&&!viewMode&&!homePending&&viewer\?\.uid&&<OfficialFollow key=\{viewer\.uid\}/);
  assert.match(home,/goLiveLabel/);
  assert.match(home,/chooseRooms\('audio'\)/);
  assert.match(home,/chooseRooms\('video'\)/);
});
