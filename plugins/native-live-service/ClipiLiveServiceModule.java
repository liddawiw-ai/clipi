package com.walid.clipi.live;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import androidx.core.content.ContextCompat;
import com.facebook.react.common.LifecycleState;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

/** Optional native module for a future store binary, never required by runtime 74. */
public final class ClipiLiveServiceModule extends ReactContextBaseJavaModule {
    public ClipiLiveServiceModule(ReactApplicationContext context) { super(context); }
    @Override public String getName() { return "ClipiLiveService"; }
    private boolean granted(String permission) {
        return ContextCompat.checkSelfPermission(getReactApplicationContext(), permission)
                == PackageManager.PERMISSION_GRANTED;
    }
    @ReactMethod public void start(boolean playback, boolean camera, boolean microphone, Promise promise) {
        Activity activity = getCurrentActivity();
        if (activity == null) { promise.reject("NOT_VISIBLE", "Open Clipi before starting background live service"); return; }
        activity.runOnUiThread(() -> {
            if (activity.isFinishing() || !activity.hasWindowFocus()
                    || getReactApplicationContext().getLifecycleState() != LifecycleState.RESUMED) {
                promise.reject("NOT_VISIBLE", "Open Clipi before starting background live service"); return;
            }
            if (Build.VERSION.SDK_INT >= 33 && !granted(Manifest.permission.POST_NOTIFICATIONS)) {
                promise.reject("NOTIFICATIONS_REQUIRED", "Notification permission is required for a live room in the background"); return;
            }
            if ((camera && !granted(Manifest.permission.CAMERA)) ||
                    (microphone && !granted(Manifest.permission.RECORD_AUDIO))) {
                promise.reject("CAPTURE_PERMISSION", "Requested live capture permission was not granted"); return;
            }
            int types = (playback ? ClipiLiveService.PLAYBACK : 0) |
                    (camera ? ClipiLiveService.CAMERA : 0) |
                    (microphone ? ClipiLiveService.MICROPHONE : 0);
            if (types == 0) { promise.reject("NO_ACTIVE_LIVE_MEDIA", "No active live media"); return; }
            try {
                Intent service = new Intent(getReactApplicationContext(), ClipiLiveService.class);
                service.putExtra(ClipiLiveService.EXTRA_TYPES, types);
                ContextCompat.startForegroundService(getReactApplicationContext(), service);
                // Only report success once the native service has actually
                // entered foreground; an OS rejection must not look successful.
                Handler main = new Handler(Looper.getMainLooper());
                main.post(new Runnable() {
                    int attempts = 0;
                    @Override public void run() {
                        if (ClipiLiveService.activeMask == types) { promise.resolve(true); return; }
                        if (++attempts >= 20) {
                            promise.reject("FOREGROUND_SERVICE_UNAVAILABLE", "Android did not start the authorized live service");
                            return;
                        }
                        main.postDelayed(this, 100);
                    }
                });
            } catch (RuntimeException error) {
                promise.reject("FOREGROUND_SERVICE_UNAVAILABLE", error);
            }
        });
    }
    @ReactMethod public void stop(Promise promise) {
        try {
            getReactApplicationContext().stopService(new Intent(getReactApplicationContext(), ClipiLiveService.class));
            promise.resolve(true);
        } catch (RuntimeException error) { promise.reject("STOP_LIVE_SERVICE", error); }
    }
}
