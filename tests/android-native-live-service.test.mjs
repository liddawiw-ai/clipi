import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const code=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
function config(profile){
  const r=spawnSync(process.execPath,['-e','console.log(JSON.stringify(require("./app.config.js").expo))'],{
    cwd:new URL('..',import.meta.url),encoding:'utf8',env:{...process.env,EAS_BUILD_PROFILE:profile,CLIPI_DISTRIBUTION:'store',EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN:'local-check-only'}});
  assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);
}
test('future native profile uses next version, current 74 still excludes background playback and has no service plugin',()=>{
  const next=config('playBackground75'),current=config('playAuth74');
  assert.equal(next.android.versionCode,75);assert.equal(current.android.versionCode,74);
  assert.equal(next.extra.clipiLiveServiceNative,true);assert.equal(current.extra.clipiLiveServiceNative,false);
  assert.ok(next.plugins.includes('./plugins/withClipiLiveService'));assert.ok(!current.plugins.includes('./plugins/withClipiLiveService'));
  assert.ok(!next.android.blockedPermissions.includes('android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK'));
  assert.ok(current.android.blockedPermissions.includes('android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK'));
  assert.ok(next.android.blockedPermissions.includes('com.google.android.gms.permission.AD_ID'));
});
test('service and manifest must declare actual controlled media types, private notification, visible authorization, no sticky restart',()=>{
  const plugin=code('plugins/withClipiLiveService.js'),svc=code('plugins/native-live-service/ClipiLiveService.java'),
    module=code('plugins/native-live-service/ClipiLiveServiceModule.java');
  assert.match(plugin,/'android:exported':'false','android:stopWithTask':'true'/);
  assert.match(plugin,/'android:foregroundServiceType':'camera\|microphone\|mediaPlayback'/);
  for(const permission of ['FOREGROUND_SERVICE_CAMERA','FOREGROUND_SERVICE_MICROPHONE','FOREGROUND_SERVICE_MEDIA_PLAYBACK','POST_NOTIFICATIONS'])assert.ok(plugin.includes(permission));
  assert.match(module,/!activity.hasWindowFocus\(\)/);
  assert.match(module,/getLifecycleState\(\) != LifecycleState.RESUMED/);
  assert.match(module,/Manifest.permission.POST_NOTIFICATIONS/);
  assert.match(module,/camera && !granted\(Manifest.permission.CAMERA\)/);
  assert.match(module,/microphone && !granted\(Manifest.permission.RECORD_AUDIO\)/);
  assert.match(module,/ContextCompat.startForegroundService/);
  assert.match(module,/ClipiLiveService.activeMask == types/);
  assert.match(svc,/\.setOngoing\(true\)/);assert.match(svc,/\.setVisibility\(NotificationCompat.VISIBILITY_PRIVATE\)/);
  assert.match(svc,/ServiceCompat.startForeground/);assert.match(svc,/START_NOT_STICKY/);
  assert.match(svc,/onTaskRemoved/);assert.match(svc,/stopSelf\(\)/);
});
test('room hook uses actual media state, never starts while backgrounded, keeps SDK reconnect, stops on room unmount and no media',()=>{
  const src=code('useAndroidLiveForegroundService.js'),app=code('App.js');
  assert.match(app,/camera:canPublish&&cameraAllowed&&isCameraEnabled/);
  assert.match(app,/microphone:canPublish&&micAllowed&&isMicrophoneEnabled/);
  assert.match(app,/recovering:state===ConnectionState.Reconnecting/);
  assert.match(src,/if\(current.recovering&&lastMask.current\)return/);
  assert.match(src,/if\(AppState.currentState!=='active'\)return/);
  assert.match(src,/PermissionsAndroid.request\(permission\)/);
  assert.match(src,/owner!==id\|\|epoch!==generation.current\|\|AppState.currentState!=='active'/);
  assert.match(src,/owner===null\?n.stop\(\):undefined/);
  assert.match(src,/lastMask.current=null;await n.stop\(\)/);
  assert.match(src,/NativeModules.ClipiLiveService/);
  assert.doesNotMatch(src,/setCameraEnabled|setMicrophoneEnabled|publishTrack/);
});
