import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root=new URL('../modules/clipi-video-export/',import.meta.url);
const source=fs.readFileSync(new URL('android/src/main/java/com/clipi/videoexport/ClipiArcadeModule.kt',root),'utf8');
const manifest=JSON.parse(fs.readFileSync(new URL('expo-module.config.json',root),'utf8'));
const strings=block=>[...block.matchAll(/"([^"]+)"/g)].map(match=>match[1]);
const declaration=name=>source.match(new RegExp('private val '+name+' = setOf\\(([\\s\\S]*?)\\)'))?.[1]??'';
const regex=name=>new RegExp(JSON.parse('"'+source.match(new RegExp('private val '+name+' = Regex\\("(.*)"\\)'))[1]+'"'));
test('dedicated Android module is additive; camera/video/wallet stay registered',()=>{
  assert.deepEqual(manifest.platforms,['android']);
  assert.deepEqual(manifest.android.modules,[
    'com.clipi.videoexport.ClipiVideoExportModule','com.clipi.videoexport.ClipiCameraEffectsModule',
    'com.clipi.videoexport.ClipiWalletDeviceModule','com.clipi.videoexport.ClipiArcadeModule'
  ]);
  assert.match(source,/Name\("ClipiArcade"\)/);
  assert.match(source,/Events\("onArcadeRequest", "onArcadeClose", "onArcadeError"\)/);
});
test('bundled asset allowlist excludes path traversal and unrelated files',()=>{
  const names=regex('ARCADE_ASSET');
  const allowed=path=>['/index.html','/arcade.js','/arcade.css'].includes(path)||
    (names.test(path)&&!path.slice(1).split('/').some(segment=>['','.','..'].includes(segment)));
  for(const path of ['/index.html','/arcade.js','/arcade.css','/assets/ship-F6H8.webp','/chunks/arena-3d.js','/assets/models/hero.glb'])assert.equal(allowed(path),true,path);
  for(const path of ['/source','/filters.js','/assets/../index.html','/assets//a.js','/assets/%2e%2e/a.js','/assets/payload.html','/assets/a.exe','/assets/../../camera.jpg','/assets/evil.js?token=abc','https://other.test/assets/a.js'])assert.equal(allowed(path),false,path);
  assert.match(source,/request\.method != "GET" \|\| !localOrigin\(url\) \|\| url\.encodedPath != path \|\| !allowedAsset\(path\)/);
  assert.match(source,/url\.scheme == "https" && url\.host == ARCADE_HOST && url\.port == -1 && url\.userInfo == null/);
});
test('only local asset reads and the edition-specific WebSocket are in policy',()=>{
  assert.match(source,/ARCADE_SOCKET = "wss:\/\/clipi-mainnet\.liddawiw\.workers\.dev\/android-arena\/socket\/"/);
  assert.match(source,/connect-src 'self' \$ARCADE_SOCKET/);
  for(const directive of ["default-src 'none'","script-src 'self'","object-src 'none'","base-uri 'none'","form-action 'none'","frame-src 'none'"])assert.ok(source.includes(directive));
  for(const restriction of ['allowFileAccess = false','allowContentAccess = false','allowUniversalAccessFromFileURLs = false','MIXED_CONTENT_NEVER_ALLOW','javaScriptCanOpenWindowsAutomatically = false','setSupportMultipleWindows(false)','setGeolocationEnabled(false)','request.deny()','handler.cancel()'])assert.ok(source.includes(restriction),restriction);
  assert.match(source,/shouldOverrideUrlLoading\(view: WebView, request: WebResourceRequest\): Boolean = true/);
});
test('no bridge method forwards arbitrary URLs, payment or device credentials',()=>{
  const ops=strings(declaration('ARCADE_OPS'));
  assert.deepEqual(ops,[
    'androidArcadeProgress','androidArcadeStageClear','androidArenaPublicProfile','androidArenaPublicEquip','androidArenaPublicLeaderboard','androidArenaPublicQueue','androidArenaPublicTicket','androidArenaTicket','androidArenaProfile','androidArenaEquip','androidArenaLeaderboard','androidArenaInviteChoices','androidArenaInvite'
  ]);
  assert.deepEqual(strings(declaration('ARCADE_PROGRESS_OPS')),['androidArcadeProgress','androidArcadeStageClear']);
  assert.deepEqual([...source.matchAll(/@JavascriptInterface\s+fun (\w+)\(/g)].map(m=>m[1]),['identity','sessionId','generation','roomState','request','close']);
  assert.match(source,/uid\.length in 1\.\.128 && !uid\.startsWith\("pi:"\)/);
  assert.match(source,/listOf\("accountUid", "uid", "token", "accessToken", "refreshToken", "firebaseToken", "wallet", "payment"\)/);
  assert.match(source,/payload\.optString\("kind"\) != game/);
  assert.match(source,/\(game == "arena"\) != \(op !in ARCADE_PROGRESS_OPS\)/);
});
test('session and native nonce prevent stale, oversized or repeated replies',()=>{
  assert.match(source,/instance = UUID\.randomUUID\(\)\.toString\(\)/);
  assert.match(source,/sequence <= lastSequence \|\| id != prefix \+ sequence/);
  assert.match(source,/lastSequence = sequence/);
  assert.match(source,/message\.optString\("sessionId"\) != activeBridge\.session/);
  assert.match(source,/!activeBridge\.consume\(id\)/);
  assert.match(source,/val whenSent = pending\.remove\(id\) \?: return false/);
  assert.match(source,/raw\.length !in 1\.\.MAX_RESPONSE/);
  assert.match(source,/pending\.size >= MAX_PENDING/);
  assert.match(source,/raw\.length !in 2\.\.MAX_REQUEST/);
  assert.match(source,/JSONObject\.quote\(clean\)/);
  assert.match(source,/window\.__clipiArcadeReceive\(JSON\.parse\(\$quoted\)\)/);
});
test('close/detach/renderer error destroy only game webview and restore landscape',()=>{
  assert.match(source,/previousOrientation = activity\.requestedOrientation/);
  assert.match(source,/activity\.requestedOrientation = GAME_ORIENTATION/);
  assert.match(source,/activity\.requestedOrientation = previous/);
  assert.match(source,/override fun onDetachedFromWindow\(\) \{\s*disposeWeb\(\)\s*restoreOrientation\(\)/);
  assert.match(source,/old\.removeJavascriptInterface\(ARCADE_BRIDGE\)/);
  assert.match(source,/old\.destroy\(\)/);
  assert.match(source,/bridge\?\.disable\(\)/);
  assert.match(source,/if \(visibility == View\.VISIBLE\) web\?\.onResume\(\) else web\?\.onPause\(\)/);
});

test('room state bridge is optional, session-bound, data-only and never remounts the game',()=>{
  assert.match(source,/Prop\("roomState"\)/);
  assert.match(source,/roomId == null \|\| \(game == "arena" && ARCADE_ROOM\.matches\(roomId\)\)/);
  assert.match(source,/require\(config\.opt\("isHost"\) is Boolean\)/);
  assert.match(source,/\.put\("roomId", roomId \?: JSONObject\.NULL\)\.put\("isHost", isHost\)/);
  assert.match(source,/roomStateSpecification\?\.let \{ rawRoom ->/);
  assert.match(source,/message\.optString\("sessionId"\) == session && message\.opt\("arenaEnabled"\) is Boolean/);
  assert.match(source,/if \(!current\.roomMode\) return/);
  assert.match(source,/fun roomState\(\): String = if \(active && roomMode\) stateJson else EMPTY_ROOM_STATE/);
  assert.match(source,/window\.__clipiArcadeRoomState\(JSON\.parse\(\$quoted\)\)/);
  const updater=source.slice(source.indexOf('  fun updateRoomState('),source.indexOf('  private fun normalizeRoomState('));
  for(const forbidden of ['createWeb()','disposeWeb()','restoreOrientation()','lockLandscape()'])assert.equal(updater.includes(forbidden),false,forbidden);
  assert.match(source,/events\.length\(\) <= 8/);
  assert.match(source,/raw\.length in 1\.\.MAX_ROOM_STATE/);
  assert.match(source,/status in setOf\("lobby", "running", "finished"\)/);
  assert.match(source,/type in setOf\("out", "win"\)/);
  assert.match(source,/require\(value\.length <= 120\)/);
  assert.match(source,/value in minimum\.\.9_007_199_254_740_991L/);
  const normalizer=source.slice(source.indexOf('  private fun normalizeRoomState('),source.indexOf('  private fun roomInteger('));
  const outputs=[...normalizer.matchAll(/\.put\("([^"]+)"/g)].map(match=>match[1]);
  assert.deepEqual([...new Set(outputs)].sort(),['arena','arenaEnabled','by','events','id','name','player','status','time','type','until','winner'].sort());
  for(const forbidden of ['ticket','visit','accountUid','accessToken','refreshToken','wallet'])assert.ok(!outputs.includes(forbidden));
});
test('room and public Arena requests remain disjoint, including recipient invites',()=>{
  assert.deepEqual(strings(declaration('ARCADE_ROOM_OPS')),[
    'androidArenaTicket','androidArenaProfile','androidArenaEquip','androidArenaLeaderboard','androidArenaInviteChoices','androidArenaInvite'
  ]);
  assert.match(source,/\(game == "arena" && roomMode != \(op in ARCADE_ROOM_OPS\)\)/);
  assert.match(source,/listOf\("accountUid", "uid", "token", "accessToken", "refreshToken", "firebaseToken", "wallet", "payment"\)/);
});

