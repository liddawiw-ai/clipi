import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
test('server-verified own official account is hidden; ordinary unfollowed users retain the banner',()=>{
  const src=read('OfficialFollow.js');
  assert.match(src,/op:'shortOfficialState'/);
  assert.match(src,/result\.available===true&&result\.ownProfile!==true&&result\.following===false\?'available':'hidden'/);
  assert.match(src,/if\(status!=='available'\)return null/);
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

test('failed initial identity check stays hidden and quietly retries only twice with cleanup',()=>{
  const src=read('OfficialFollow.js');
  assert.match(src,/update\(session,'hidden'\);\s+if\(session.retries<2\)/);
  assert.match(src,/const delay=\[600,1500\]\[session.retries\+\+\]/);
  assert.match(src,/session.timer=setTimeout\(\(\)=>\{session.timer=null;void check\(session\)\},delay\)/);
  assert.match(src,/clearTimeout\(session.timer\)/);
  assert.doesNotMatch(src,/إعادة المحاولة|update\(session,'retry'\)/);
});
