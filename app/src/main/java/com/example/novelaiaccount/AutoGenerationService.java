package com.example.novelaiaccount;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

public final class AutoGenerationService extends Service {
    public static final String ACTION_START =
            "com.example.novelaiaccount.action.AUTO_GENERATION_START";
    public static final String ACTION_UPDATE =
            "com.example.novelaiaccount.action.AUTO_GENERATION_UPDATE";
    public static final String ACTION_COMPLETE =
            "com.example.novelaiaccount.action.AUTO_GENERATION_COMPLETE";
    public static final String ACTION_STOP =
            "com.example.novelaiaccount.action.AUTO_GENERATION_STOP";
    public static final String ACTION_STOP_REQUESTED =
            "com.example.novelaiaccount.action.AUTO_GENERATION_STOP_REQUESTED";
    public static final String ACTION_SCHEDULE_NEXT =
            "com.example.novelaiaccount.action.AUTO_GENERATION_SCHEDULE_NEXT";
    public static final String ACTION_CANCEL_NEXT =
            "com.example.novelaiaccount.action.AUTO_GENERATION_CANCEL_NEXT";
    public static final String ACTION_NEXT_DUE =
            "com.example.novelaiaccount.action.AUTO_GENERATION_NEXT_DUE";

    private static final String EXTRA_COMPLETED = "completed";
    private static final String EXTRA_TARGET = "target";
    private static final String EXTRA_INFINITE = "infinite";
    private static final String EXTRA_STATUS = "status";
    private static final String EXTRA_DELAY_MS = "delay_ms";
    static final String EXTRA_SET_TICKET = "set_ticket";
    private static final String CHANNEL_ID = "nai_auto_generation";
    private static final int NOTIFICATION_ID = 4021;
    private static final long MAX_NEXT_DELAY_MS = 120_000L;

    private PowerManager.WakeLock wakeLock;
    private Handler scheduler;
    private boolean foregroundStarted;
    private int completed;
    private int target;
    private boolean infinite;
    private String status = "이미지 생성 중";
    private Runnable nextGenerationDue;

    public static Intent command(Context context, String action, int completed,
                                 int target, boolean infinite, String status) {
        return new Intent(context, AutoGenerationService.class)
                .setAction(action)
                .putExtra(EXTRA_COMPLETED, Math.max(0, completed))
                .putExtra(EXTRA_TARGET, Math.max(0, target))
                .putExtra(EXTRA_INFINITE, infinite)
                .putExtra(EXTRA_STATUS, status == null ? "" : status);
    }

    public static Intent scheduleNext(Context context, long delayMs, long setTicket) {
        return new Intent(context, AutoGenerationService.class)
                .setAction(ACTION_SCHEDULE_NEXT)
                .putExtra(EXTRA_SET_TICKET, setTicket)
                .putExtra(EXTRA_DELAY_MS,
                        Math.max(100L, Math.min(MAX_NEXT_DELAY_MS, delayMs)));
    }

    public static Intent cancelNext(Context context) {
        return new Intent(context, AutoGenerationService.class)
                .setAction(ACTION_CANCEL_NEXT);
    }

    @Override
    public void onCreate() {
        super.onCreate();
        scheduler = new Handler(Looper.getMainLooper());
        createNotificationChannel();
        PowerManager powerManager = (PowerManager) getSystemService(POWER_SERVICE);
        if (powerManager != null) {
            wakeLock = powerManager.newWakeLock(
                    PowerManager.PARTIAL_WAKE_LOCK,
                    getPackageName() + ":auto-generation");
            wakeLock.setReferenceCounted(false);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? ACTION_STOP : intent.getAction();
        if (ACTION_STOP.equals(action)) {
            cancelScheduledNext();
            sendBroadcast(new Intent(ACTION_STOP_REQUESTED).setPackage(getPackageName()));
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_CANCEL_NEXT.equals(action)) {
            cancelScheduledNext();
            return START_NOT_STICKY;
        }

        if (intent != null) {
            completed = intent.getIntExtra(EXTRA_COMPLETED, completed);
            target = intent.getIntExtra(EXTRA_TARGET, target);
            infinite = intent.getBooleanExtra(EXTRA_INFINITE, infinite);
            String nextStatus = intent.getStringExtra(EXTRA_STATUS);
            if (nextStatus != null && !nextStatus.trim().isEmpty()) status = nextStatus;
        }

        if (ACTION_COMPLETE.equals(action)) {
            cancelScheduledNext();
            publishCompletionNotification();
            return START_NOT_STICKY;
        }

        acquireWakeLock();
        if (ACTION_SCHEDULE_NEXT.equals(action)) {
            long delayMs = intent.getLongExtra(EXTRA_DELAY_MS, 100L);
            long setTicket = intent.getLongExtra(EXTRA_SET_TICKET, 0L);
            cancelScheduledNext();
            nextGenerationDue = () -> sendBroadcast(
                    new Intent(ACTION_NEXT_DUE).setPackage(getPackageName())
                            .putExtra(EXTRA_SET_TICKET, setTicket));
            scheduler.postDelayed(nextGenerationDue,
                    Math.max(100L, Math.min(MAX_NEXT_DELAY_MS, delayMs)));
        } else if (ACTION_START.equals(action)) {
            cancelScheduledNext();
        }
        Notification notification = buildNotification();
        if (ACTION_START.equals(action) || !foregroundStarted) {
            startForeground(NOTIFICATION_ID, notification);
            foregroundStarted = true;
        } else {
            NotificationManager manager =
                    (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (manager != null) manager.notify(NOTIFICATION_ID, notification);
        }
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        cancelScheduledNext();
        releaseWakeLock();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager =
                (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (manager == null) return;
        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "자동생성 진행 상태",
                NotificationManager.IMPORTANCE_LOW);
        channel.setDescription("NAI Pocket 자동생성의 진행 상태와 중단 버튼을 표시합니다.");
        channel.setShowBadge(false);
        manager.createNotificationChannel(channel);
    }

    private Notification buildNotification() {
        PendingIntent openPendingIntent = openAppPendingIntent();

        Intent stopIntent = new Intent(this, AutoGenerationService.class)
                .setAction(ACTION_STOP);
        PendingIntent stopPendingIntent = PendingIntent.getService(
                this, 11, stopIntent, pendingIntentFlags());

        String progress = completed + " / " + (infinite ? "∞" : Math.max(target, completed));
        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);
        builder.setSmallIcon(R.drawable.ic_notification_work)
                .setContentTitle("NAI Pocket 자동생성 중")
                .setContentText(progress + " · " + status)
                .setContentIntent(openPendingIntent)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setCategory(Notification.CATEGORY_PROGRESS)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .addAction(new Notification.Action.Builder(
                        android.R.drawable.ic_menu_close_clear_cancel,
                        "자동생성 중단",
                        stopPendingIntent).build());
        if (!infinite && target > 0) {
            builder.setProgress(target, Math.min(completed, target), false);
        } else {
            builder.setProgress(0, 0, true);
        }
        return builder.build();
    }

    private Notification buildCompletionNotification() {
        String title = status.trim().isEmpty() ? "자동생성 완료" : status.trim();
        String count = target > completed
                ? completed + " / " + target + "장 생성 완료"
                : "총 " + completed + "장 생성 완료";
        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);
        return builder.setSmallIcon(R.drawable.ic_notification_work)
                .setContentTitle("NAI Pocket " + title)
                .setContentText(count)
                .setContentIntent(openAppPendingIntent())
                .setOngoing(false)
                .setAutoCancel(true)
                .setOnlyAlertOnce(false)
                .setCategory(Notification.CATEGORY_STATUS)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setWhen(System.currentTimeMillis())
                .setShowWhen(true)
                .build();
    }

    private PendingIntent openAppPendingIntent() {
        Intent openIntent = new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        return PendingIntent.getActivity(this, 10, openIntent, pendingIntentFlags());
    }

    private void publishCompletionNotification() {
        releaseWakeLock();
        foregroundStarted = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_DETACH);
        } else {
            stopForeground(false);
        }
        NotificationManager manager =
                (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (manager != null) manager.notify(NOTIFICATION_ID, buildCompletionNotification());
        stopSelf();
    }

    private int pendingIntentFlags() {
        int result = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            result |= PendingIntent.FLAG_IMMUTABLE;
        }
        return result;
    }

    private void acquireWakeLock() {
        if (wakeLock != null && !wakeLock.isHeld()) wakeLock.acquire();
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
    }

    private void cancelScheduledNext() {
        if (nextGenerationDue != null) scheduler.removeCallbacks(nextGenerationDue);
        nextGenerationDue = null;
    }

    private void stopForegroundCompat() {
        foregroundStarted = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
    }
}
