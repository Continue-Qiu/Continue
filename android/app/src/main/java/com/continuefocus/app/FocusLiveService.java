package com.continuefocus.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.os.Build;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;

/**
 * Android 原生锁屏与通知栏实时倒计时前台服务
 * - 使用系统原生 Chronometer 实现毫秒级对齐、零额外唤醒的锁屏与状态栏倒计时
 * - 内置「暂停 / 继续 / 结束」交互按钮并双向同步至应用计时状态
 */
public class FocusLiveService extends Service {
    public static final String CHANNEL_ID = "continue_focus_live_v1";
    public static final int NOTIFICATION_ID = 20261;

    public static final String ACTION_SYNC = "com.continuefocus.app.action.FOCUS_SYNC";
    public static final String ACTION_STOP = "com.continuefocus.app.action.FOCUS_STOP";
    public static final String ACTION_PAUSE = "com.continuefocus.app.action.FOCUS_PAUSE";
    public static final String ACTION_RESUME = "com.continuefocus.app.action.FOCUS_RESUME";
    public static final String ACTION_RESET = "com.continuefocus.app.action.FOCUS_RESET";

    public static final String EXTRA_STATUS = "status";
    public static final String EXTRA_PHASE_LABEL = "phaseLabel";
    public static final String EXTRA_TASK_TITLE = "taskTitle";
    public static final String EXTRA_FORMATTED_TIME = "formattedTime";
    public static final String EXTRA_IS_STOPWATCH = "isStopwatch";
    public static final String EXTRA_REMAINING_MS = "remainingMs";
    public static final String EXTRA_ELAPSED_MS = "elapsedMs";
    public static final String EXTRA_PROGRESS_PERMILLE = "progressPermille";

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            stopLiveNotification();
            return START_NOT_STICKY;
        }

        String action = intent.getAction();
        if (ACTION_STOP.equals(action)) {
            stopLiveNotification();
            return START_NOT_STICKY;
        }

        if (ACTION_PAUSE.equals(action)) {
            FocusNativePlugin.dispatchTimerAction("pause");
            return START_NOT_STICKY;
        }

        if (ACTION_RESUME.equals(action)) {
            FocusNativePlugin.dispatchTimerAction("resume");
            return START_NOT_STICKY;
        }

        if (ACTION_RESET.equals(action)) {
            FocusNativePlugin.dispatchTimerAction("reset");
            stopLiveNotification();
            return START_NOT_STICKY;
        }

        String status = intent.getStringExtra(EXTRA_STATUS);
        if (status == null || "idle".equals(status) || "completed".equals(status)) {
            stopLiveNotification();
            return START_NOT_STICKY;
        }

        String phaseLabel = intent.getStringExtra(EXTRA_PHASE_LABEL);
        if (phaseLabel == null || phaseLabel.isEmpty()) phaseLabel = "专注中";
        String taskTitle = intent.getStringExtra(EXTRA_TASK_TITLE);
        if (taskTitle == null) taskTitle = "";
        String formattedTime = intent.getStringExtra(EXTRA_FORMATTED_TIME);
        if (formattedTime == null) formattedTime = "00:00";
        boolean isStopwatch = intent.getBooleanExtra(EXTRA_IS_STOPWATCH, false);
        long remainingMs = Math.max(0L, intent.getLongExtra(EXTRA_REMAINING_MS, 0L));
        long elapsedMs = Math.max(0L, intent.getLongExtra(EXTRA_ELAPSED_MS, 0L));
        int progressPermille = Math.max(0, Math.min(1000, intent.getIntExtra(EXTRA_PROGRESS_PERMILLE, 0)));

        Notification notification = buildNotification(
            status,
            phaseLabel,
            taskTitle,
            formattedTime,
            isStopwatch,
            remainingMs,
            elapsedMs,
            progressPermille
        );

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(
                    NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                );
            } else {
                startForeground(NOTIFICATION_ID, notification);
            }
        } catch (Exception ignored) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                try {
                    nm.notify(NOTIFICATION_ID, notification);
                } catch (Exception ignoredInner) {
                    // 无通知权限时静默降级
                }
            }
        }

        return START_NOT_STICKY;
    }

    private void stopLiveNotification() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                //noinspection deprecation
                stopForeground(true);
            }
        } catch (Exception ignored) {
            // ignore
        }
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.cancel(NOTIFICATION_ID);
        }
        stopSelf();
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CHANNEL_ID) != null) return;

        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "专注实时计时",
            NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription("在锁屏与通知栏展示专注倒计时与快捷暂停控制");
        channel.setShowBadge(false);
        channel.enableVibration(false);
        channel.setSound(null, null);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(channel);
    }

    private Notification buildNotification(
        String status,
        String phaseLabel,
        String taskTitle,
        String formattedTime,
        boolean isStopwatch,
        long remainingMs,
        long elapsedMs,
        int progressPermille
    ) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
            this,
            2000,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        boolean running = "running".equals(status);
        String title = running ? phaseLabel : (phaseLabel + " · 已暂停");
        String subtitle = running
            ? (taskTitle.isEmpty() ? "Continue 专注进行中" : taskTitle)
            : (formattedTime + (taskTitle.isEmpty() ? " · 点击恢复" : (" · " + taskTitle)));

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_continue)
            .setColor(Color.parseColor("#E55B34"))
            .setContentTitle(title)
            .setContentText(subtitle)
            .setContentIntent(contentIntent)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setOngoing(running);

        if (running) {
            builder.setShowWhen(true);
            builder.setUsesChronometer(true);
            if (isStopwatch) {
                builder.setWhen(System.currentTimeMillis() - elapsedMs);
                builder.setChronometerCountDown(false);
            } else {
                builder.setWhen(System.currentTimeMillis() + remainingMs);
                builder.setChronometerCountDown(true);
                builder.setProgress(1000, progressPermille, false);
            }
            builder.addAction(0, "暂停", buildServiceAction(ACTION_PAUSE, 2001));
            builder.addAction(0, "结束", buildServiceAction(ACTION_RESET, 2003));
        } else {
            builder.setShowWhen(false);
            builder.setUsesChronometer(false);
            if (!isStopwatch) {
                builder.setProgress(1000, progressPermille, false);
            }
            builder.addAction(0, "继续", buildServiceAction(ACTION_RESUME, 2002));
            builder.addAction(0, "重置", buildServiceAction(ACTION_RESET, 2003));
        }

        return builder.build();
    }

    private PendingIntent buildServiceAction(String action, int requestCode) {
        Intent intent = new Intent(this, FocusLiveService.class);
        intent.setAction(action);
        return PendingIntent.getService(
            this,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }
}
