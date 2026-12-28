package com.continuefocus.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.lang.ref.WeakReference;

/**
 * Continue 原生专注桥接插件
 * - 统一驱动 Android 前台服务锁屏/通知栏实时倒计时条
 * - 实时同步桌面小组件（ContinueFocusWidgetProvider）显示状态
 * - 将通知栏按钮事件（pause / resume / reset）回传至 WebView 前端
 */
@CapacitorPlugin(name = "FocusNative")
public class FocusNativePlugin extends Plugin {
    private static volatile WeakReference<FocusNativePlugin> activeInstance = new WeakReference<>(null);

    @Override
    public void load() {
        super.load();
        activeInstance = new WeakReference<>(this);
    }

    @Override
    protected void handleOnDestroy() {
        FocusNativePlugin current = activeInstance.get();
        if (current == this) {
            activeInstance.clear();
        }
        super.handleOnDestroy();
    }

    public static void dispatchTimerAction(String action) {
        FocusNativePlugin plugin = activeInstance.get();
        if (plugin == null) return;
        JSObject payload = new JSObject();
        payload.put("action", action);
        plugin.notifyListeners("timerAction", payload, true);
    }

    @PluginMethod
    public void syncTimerState(PluginCall call) {
        Context context = getContext();
        String status = call.getString("status", "idle");
        String phaseLabel = call.getString("phaseLabel", "专注中");
        String taskTitle = call.getString("taskTitle", "");
        String formattedTime = call.getString("formattedTime", "25:00");
        boolean isStopwatch = Boolean.TRUE.equals(call.getBoolean("isStopwatch", false));
        long remainingMs = call.getLong("remainingMs", 0L);
        long elapsedMs = call.getLong("elapsedMs", 0L);
        int progressPermille = call.getInt("progressPermille", 0);
        int todayMinutes = call.getInt("todayMinutes", 0);
        int todaySessions = call.getInt("todaySessions", 0);
        boolean liveNotificationEnabled = Boolean.TRUE.equals(call.getBoolean("liveNotificationEnabled", true));

        // 1. 持久化桌面小组件状态并立即刷新全部小组件实例
        SharedPreferences prefs = context.getSharedPreferences(
            ContinueFocusWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        prefs.edit()
            .putString(ContinueFocusWidgetProvider.KEY_STATUS, status)
            .putString(ContinueFocusWidgetProvider.KEY_PHASE_LABEL, phaseLabel)
            .putString(ContinueFocusWidgetProvider.KEY_FORMATTED_TIME, formattedTime)
            .putBoolean(ContinueFocusWidgetProvider.KEY_IS_STOPWATCH, isStopwatch)
            .putLong(ContinueFocusWidgetProvider.KEY_REMAINING_MS, Math.max(0L, remainingMs))
            .putLong(ContinueFocusWidgetProvider.KEY_ELAPSED_MS, Math.max(0L, elapsedMs))
            .putLong(ContinueFocusWidgetProvider.KEY_UPDATED_WALL_MS, System.currentTimeMillis())
            .putInt(ContinueFocusWidgetProvider.KEY_TODAY_MINUTES, Math.max(0, todayMinutes))
            .putInt(ContinueFocusWidgetProvider.KEY_TODAY_SESSIONS, Math.max(0, todaySessions))
            .apply();
        ContinueFocusWidgetProvider.updateAllWidgets(context);

        // 2. 启动 / 更新 / 关闭锁屏与通知栏实时倒计时服务
        Intent serviceIntent = new Intent(context, FocusLiveService.class);
        if (!liveNotificationEnabled || "idle".equals(status) || "completed".equals(status)) {
            serviceIntent.setAction(FocusLiveService.ACTION_STOP);
            try {
                context.stopService(serviceIntent);
            } catch (Exception ignored) {
                // ignore
            }
        } else {
            serviceIntent.setAction(FocusLiveService.ACTION_SYNC);
            serviceIntent.putExtra(FocusLiveService.EXTRA_STATUS, status);
            serviceIntent.putExtra(FocusLiveService.EXTRA_PHASE_LABEL, phaseLabel);
            serviceIntent.putExtra(FocusLiveService.EXTRA_TASK_TITLE, taskTitle);
            serviceIntent.putExtra(FocusLiveService.EXTRA_FORMATTED_TIME, formattedTime);
            serviceIntent.putExtra(FocusLiveService.EXTRA_IS_STOPWATCH, isStopwatch);
            serviceIntent.putExtra(FocusLiveService.EXTRA_REMAINING_MS, Math.max(0L, remainingMs));
            serviceIntent.putExtra(FocusLiveService.EXTRA_ELAPSED_MS, Math.max(0L, elapsedMs));
            serviceIntent.putExtra(FocusLiveService.EXTRA_PROGRESS_PERMILLE, progressPermille);
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(serviceIntent);
                } else {
                    context.startService(serviceIntent);
                }
            } catch (Exception ignored) {
                // Android 后台限制或通知权限未授时静默降级
            }
        }

        JSObject res = new JSObject();
        res.put("ok", true);
        call.resolve(res);
    }

    @PluginMethod
    public void setKeepScreenOn(PluginCall call) {
        final boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        final Activity activity = getActivity();
        if (activity == null) {
            JSObject res = new JSObject();
            res.put("ok", false);
            call.resolve(res);
            return;
        }
        activity.runOnUiThread(() -> {
            Window window = activity.getWindow();
            if (window != null) {
                if (enabled) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            }
            JSObject res = new JSObject();
            res.put("ok", true);
            call.resolve(res);
        });
    }

    @PluginMethod
    public void setSystemBarsAppearance(PluginCall call) {
        final boolean isLight = Boolean.TRUE.equals(call.getBoolean("isLight", false));
        final String bgHex = call.getString("backgroundColor", isLight ? "#F4F1EA" : "#111110");
        final Activity activity = getActivity();
        if (activity == null) {
            JSObject res = new JSObject();
            res.put("ok", false);
            call.resolve(res);
            return;
        }
        activity.runOnUiThread(() -> {
            try {
                Window window = activity.getWindow();
                if (window != null) {
                    WindowInsetsControllerCompat controller =
                        WindowCompat.getInsetsController(window, window.getDecorView());
                    if (controller != null) {
                        controller.setAppearanceLightStatusBars(isLight);
                        controller.setAppearanceLightNavigationBars(isLight);
                    }
                }
                int parsedColor = Color.parseColor(bgHex);
                View root = activity.findViewById(android.R.id.content);
                if (root != null) {
                    root.setBackgroundColor(parsedColor);
                }
                if (getBridge() != null && getBridge().getWebView() != null) {
                    WebView webView = getBridge().getWebView();
                    webView.setBackgroundColor(parsedColor);
                }
            } catch (Exception ignored) {
                // ignore malformed color or legacy window restrictions
            }
            JSObject res = new JSObject();
            res.put("ok", true);
            call.resolve(res);
        });
    }
}
