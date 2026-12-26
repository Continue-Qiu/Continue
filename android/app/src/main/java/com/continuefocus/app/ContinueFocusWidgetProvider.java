package com.continuefocus.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;

/**
 * Continue 桌面极简专注小组件（AppWidget）
 * - 空闲态：展示今日累计专注分钟与轮次，点击直达专注舞台
 * - 运行态：接入原生 Chronometer 在主屏实时平滑倒计时/正计时，零后台唤醒耗电
 * - 暂停态：展示当前剩余读数与恢复提示
 */
public class ContinueFocusWidgetProvider extends AppWidgetProvider {
    public static final String PREFS_NAME = "continue_focus_widget_prefs";
    public static final String KEY_STATUS = "status";
    public static final String KEY_PHASE_LABEL = "phase_label";
    public static final String KEY_FORMATTED_TIME = "formatted_time";
    public static final String KEY_IS_STOPWATCH = "is_stopwatch";
    public static final String KEY_REMAINING_MS = "remaining_ms";
    public static final String KEY_ELAPSED_MS = "elapsed_ms";
    public static final String KEY_UPDATED_WALL_MS = "updated_wall_ms";
    public static final String KEY_TODAY_MINUTES = "today_minutes";
    public static final String KEY_TODAY_SESSIONS = "today_sessions";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateWidget(context, appWidgetManager, appWidgetId);
        }
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, ContinueFocusWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(component);
        if (ids == null || ids.length == 0) return;
        for (int id : ids) {
            updateWidget(context, manager, id);
        }
    }

    private static void updateWidget(Context context, AppWidgetManager manager, int widgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String status = prefs.getString(KEY_STATUS, "idle");
        String phaseLabel = prefs.getString(KEY_PHASE_LABEL, "Continue · 专注");
        String formattedTime = prefs.getString(KEY_FORMATTED_TIME, "25:00");
        boolean isStopwatch = prefs.getBoolean(KEY_IS_STOPWATCH, false);
        long remainingMs = prefs.getLong(KEY_REMAINING_MS, 0L);
        long elapsedMs = prefs.getLong(KEY_ELAPSED_MS, 0L);
        long updatedWallMs = prefs.getLong(KEY_UPDATED_WALL_MS, System.currentTimeMillis());
        int todayMinutes = prefs.getInt(KEY_TODAY_MINUTES, 0);
        int todaySessions = prefs.getInt(KEY_TODAY_SESSIONS, 0);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_continue_focus);

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context,
            1001,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);
        views.setOnClickPendingIntent(R.id.widget_cta_button, pendingIntent);

        long driftMs = Math.max(0L, System.currentTimeMillis() - updatedWallMs);
        long liveRemainingMs = Math.max(0L, remainingMs - driftMs);
        boolean activeCountdownRunning = "running".equals(status) && (isStopwatch || liveRemainingMs > 0L);

        if (activeCountdownRunning) {
            views.setTextViewText(R.id.widget_status_label, phaseLabel);
            views.setViewVisibility(R.id.widget_chronometer, View.VISIBLE);
            views.setViewVisibility(R.id.widget_time_text, View.GONE);

            long base = isStopwatch
                ? SystemClock.elapsedRealtime() - (elapsedMs + driftMs)
                : SystemClock.elapsedRealtime() + liveRemainingMs;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                views.setChronometerCountDown(R.id.widget_chronometer, !isStopwatch);
            }
            views.setChronometer(R.id.widget_chronometer, base, null, true);
            views.setTextViewText(
                R.id.widget_sub_text,
                "今日已专注 " + todayMinutes + " 分钟 · " + todaySessions + " 轮"
            );
            views.setTextViewText(R.id.widget_cta_button, "进入");
        } else if ("paused".equals(status)) {
            views.setTextViewText(R.id.widget_status_label, phaseLabel + " · 已暂停");
            views.setViewVisibility(R.id.widget_chronometer, View.GONE);
            views.setViewVisibility(R.id.widget_time_text, View.VISIBLE);
            views.setTextViewText(R.id.widget_time_text, formattedTime);
            views.setTextViewText(
                R.id.widget_sub_text,
                "今日已专注 " + todayMinutes + " 分钟 · 点击继续"
            );
            views.setTextViewText(R.id.widget_cta_button, "继续");
        } else {
            views.setTextViewText(R.id.widget_status_label, "Continue · 专注");
            views.setViewVisibility(R.id.widget_chronometer, View.GONE);
            views.setViewVisibility(R.id.widget_time_text, View.VISIBLE);
            views.setTextViewText(
                R.id.widget_time_text,
                todayMinutes > 0 ? ("今日 " + todayMinutes + " 分钟") : "准备开始专注"
            );
            views.setTextViewText(
                R.id.widget_sub_text,
                todaySessions > 0 ? ("已完成 " + todaySessions + " 轮专注") : "轻触进入极简专注空间"
            );
            views.setTextViewText(R.id.widget_cta_button, "开始");
        }

        manager.updateAppWidget(widgetId, views);
    }
}
