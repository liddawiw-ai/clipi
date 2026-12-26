import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const eas=JSON.parse(read('eas.json')),pkg=JSON.parse(read('package.json'));
function config(profile){
  const result=spawnSync(process.execPath,['-e','const c=require("./app.config.js").expo;process.stdout.write(JSON.stringify({version:c.version,android:c.android,updates:c.updates,playStore:c.extra.playStore,facebookConfigured:c.extra.facebookConfigured}))'],{
    cwd:new URL('..',import.meta.url),encoding:'utf8',env:{...process.env,EAS_BUILD:'false',EAS_BUILD_PROFILE:profile,EAS_BUILD_PLATFORM:'android',EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN:'fixture-client-token'}
  });
  assert.equal(result.status,0,result.stderr);return JSON.parse(result.stdout);
}
test('Android 77 Arena has isolated native runtime and preserves 76/75/74/73',()=>{
  for(const [profile,code] of [['playArcade77',77],['playArcade76',76],['playArcade75',75],['playAuth74',74],['production',73]]){
    const c=config(profile);
    assert.equal(c.version,'1.1.0');
    assert.equal(c.android.versionCode,code);
    assert.equal(c.android.package,'com.walid.clipi');
    assert.deepEqual(c.android.runtimeVersion,{policy:'nativeVersion'});
    assert.equal(c.updates.requestHeaders['expo-channel-name'],'production');
    assert.equal(c.playStore,true);
    assert.equal(c.facebookConfigured,true);
    for(const permission of ['com.google.android.gms.permission.AD_ID','android.permission.ACCESS_ADSERVICES_AD_ID','android.permission.READ_MEDIA_IMAGES','android.permission.READ_MEDIA_VIDEO','android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK'])assert.ok(c.android.blockedPermissions.includes(permission));
  }
  assert.deepEqual(eas.build.playArcade77,{extends:'playArcade76',environment:'production'});
  assert.deepEqual(eas.build.playArcade76,{extends:'playArcade75',environment:'production'});
  assert.equal(eas.build.playArcade75.extends,'playAuth74');
  assert.equal(eas.build.playAuth74.extends,'production');
  assert.equal(eas.build.production.android.buildType,'app-bundle');
  assert.equal(eas.build.production.android.channel,'production');
});
test('native game source remains pinned and regenerated before Android compilation',()=>{
  assert.match(pkg.scripts['eas-build-post-install'],/npm ci --prefix android-arcade --no-audit --no-fund && node android-arcade\/build\.mjs/);
  const module=read('modules/clipi-video-export/android/src/main/java/com/clipi/videoexport/ClipiArcadeModule.kt');
  assert.match(module,/context\.assets\.open\("clipi-arcade" \+ path\)/);
  assert.match(read('.gitignore'),/^\/modules\/clipi-video-export\/android\/src\/main\/assets\/clipi-arcade\/$/m);
  assert.match(read('scripts/check-android-facebook.cjs'),/profile === 'playArcade77'.*config\.android\.versionCode === 77/);
  assert.match(read('scripts/check-android-facebook.cjs'),/profile === 'playArcade76'.*config\.android\.versionCode === 76/);
});
