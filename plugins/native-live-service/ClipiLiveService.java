package com.walid.clipi.live;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.util.Log;

import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

/** Holds a user-opened live room in the foreground, without handling capture,
 * credentials or media. LiveKit remains the single owner of mic/camera tracks. */
public final class ClipiLiveService extends Service {
    static final String CHANNEL = "clipi-live-room";
    static final int NOTIFICATION = 9043;
    static final String EXTRA_TYPES = "clipi.live.types";
    static final int PLAYBACK = 1, CAMERA = 2, MICROPHONE = 4;
    static volatile int activeMask = 0;
    @Override public IBinder onBind(Intent intent) { return null; }
    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) { stopSelf(); return START_NOT_STICKY; }
        int options = intent.getIntExtra(EXTRA_TYPES, 0);
        if (options == 0) { stopSelf(); return START_NOT_STICKY; }
        try {
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel channel = new NotificationChannel(CHANNEL,
                        "Clipi live broadcast / بث كليبي المباشر", NotificationManager.IMPORTANCE_LOW);
                channel.setDescription("Your active Clipi live room / غرفة كليبي المفتوحة");
                manager.createNotificationChannel(channel);
            }
            Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
            if (launch != null) launch.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent open = launch == null ? null : PendingIntent.getActivity(this, 0, launch,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL)
                    .setSmallIcon(android.R.drawable.stat_sys_phone_call)
                    .setContentTitle("Clipi Live / كليبي لايف")
                    .setContentText("Live room active / البث مستمر • Open Clipi to control or close")
                    .setOngoing(true).setOnlyAlertOnce(true)
                    .setCategory(NotificationCompat.CATEGORY_SERVICE)
                    .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                    .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE);
            if (open != null) builder.setContentIntent(open);
            Notification notification = builder.build();
            int types = 0;
            if (Build.VERSION.SDK_INT >= 29) {
                if ((options & PLAYBACK) != 0) types |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK;
                if ((options & CAMERA) != 0) types |= ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA;
                if ((options & MICROPHONE) != 0) types |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
            }
            ServiceCompat.startForeground(this, NOTIFICATION, notification, types);
            activeMask = options;
        } catch (RuntimeException error) {
            // Do not retry or bypass Android while-in-use authorization if the
            // user left the app before the foreground service started.
            activeMask = 0;
            Log.w("ClipiLiveService", "Foreground live service unavailable", error);
            stopSelf();
        }
        return START_NOT_STICKY;
    }
    @Override public void onTaskRemoved(Intent rootIntent) {
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }
    @Override public void onDestroy() {
        activeMask = 0;
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }
}
