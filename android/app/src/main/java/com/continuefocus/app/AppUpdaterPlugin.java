package com.continuefocus.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import androidx.core.app.NotificationCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;

/**
 * Android 原生应用内更新插件
 * - 实时上报下载进度（百分比 / 已下载字节 / 总大小 / 实时速率）
 * - 支持「转入后台更新」：在 Android 通知栏展示原生下载进度条，完成后弹出点击安装通知并自动拉起系统安装程序
 * - 支持中途取消下载并安全清理临时文件
 */
@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {
    private static final String CHANNEL_ID = "continue_app_update_v1";
    private static final int NOTIFICATION_ID = 20262;

    private volatile boolean downloading = false;
    private volatile boolean inBackground = false;
    private volatile boolean cancelled = false;
    private volatile String activeVersion = "";
    private volatile int lastPercent = 0;
    private volatile long lastDownloaded = 0L;
    private volatile long lastTotal = -1L;

    @PluginMethod
    public void moveToBackground(PluginCall call) {
        inBackground = true;
        if (downloading) {
            updateProgressNotification(lastPercent, lastDownloaded, lastTotal);
        }
        JSObject res = new JSObject();
        res.put("ok", true);
        call.resolve(res);
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        cancelled = true;
        inBackground = false;
        cancelNotification();
        emitProgress("cancelled", 0, 0L, 0L, 0L);
        JSObject res = new JSObject();
        res.put("ok", true);
        call.resolve(res);
    }

    @PluginMethod
    public void installApk(PluginCall call) {
        String rawUrl = call.getString("url");
        if (rawUrl == null || rawUrl.trim().isEmpty()) {
            call.reject("Missing APK download URL");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent permIntent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName())
            );
            permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(permIntent);
            JSObject res = new JSObject();
            res.put("status", "permission_required");
            call.resolve(res);
            return;
        }

        if (downloading) {
            JSObject res = new JSObject();
            res.put("status", "already_downloading");
            call.resolve(res);
            return;
        }

        final String versionName = call.getString("versionName", "");
        final long expectedSize = call.getLong("expectedSizeBytes", -1L);
        final boolean startInBackground = Boolean.TRUE.equals(call.getBoolean("background", false));

        downloading = true;
        cancelled = false;
        inBackground = startInBackground;
        activeVersion = versionName != null ? versionName : "";
        lastPercent = 0;
        lastDownloaded = 0L;
        lastTotal = expectedSize;

        ensureChannel();
        emitProgress("connecting", 0, 0L, Math.max(0L, expectedSize), 0L);
        if (inBackground) {
            updateProgressNotification(-1, 0L, expectedSize);
        }

        new Thread(() -> {
            HttpURLConnection conn = null;
            File tmpFile = new File(getContext().getCacheDir(), "continue-latest.apk.part");
            try {
                File outFile = new File(getContext().getCacheDir(), "continue-latest.apk");

                String currentUrl = rawUrl.trim();
                for (int hops = 0; hops < 6; hops++) {
                    if (cancelled) break;
                    URL url = new URL(currentUrl);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(45000);
                    conn.setRequestProperty("User-Agent", "Continue-Android-Updater");
                    int code = conn.getResponseCode();
                    if (code >= 300 && code < 400) {
                        String next = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (next == null || next.isEmpty()) {
                            throw new IllegalStateException("Empty redirect location");
                        }
                        currentUrl = next;
                        continue;
                    }
                    if (code < 200 || code >= 300) {
                        throw new IllegalStateException("HTTP " + code);
                    }
                    break;
                }

                if (cancelled || conn == null) {
                    cleanupPart(tmpFile);
                    cancelNotification();
                    JSObject res = new JSObject();
                    res.put("status", "cancelled");
                    call.resolve(res);
                    return;
                }

                long contentLength = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N
                    ? conn.getContentLengthLong()
                    : conn.getContentLength();
                long totalBytes = contentLength > 0 ? contentLength : expectedSize;
                lastTotal = totalBytes;

                long downloaded = 0L;
                long lastEmitAt = 0L;
                long speedWindowStart = SystemClock.elapsedRealtime();
                long speedWindowBytes = 0L;
                long currentSpeedBps = 0L;

                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(tmpFile)) {
                    byte[] buffer = new byte[16 * 1024];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        if (cancelled) {
                            break;
                        }
                        out.write(buffer, 0, read);
                        downloaded += read;
                        speedWindowBytes += read;

                        long now = SystemClock.elapsedRealtime();
                        long dt = now - speedWindowStart;
                        if (dt >= 400L) {
                            currentSpeedBps = Math.round((speedWindowBytes * 1000.0) / dt);
                            speedWindowStart = now;
                            speedWindowBytes = 0L;
                        }

                        if (now - lastEmitAt >= 120L) {
                            int pct = totalBytes > 0
                                ? (int) Math.min(99L, (downloaded * 100L) / totalBytes)
                                : -1;
                            lastPercent = pct;
                            lastDownloaded = downloaded;
                            emitProgress("downloading", pct, downloaded, Math.max(0L, totalBytes), currentSpeedBps);
                            if (inBackground) {
                                updateProgressNotification(pct, downloaded, totalBytes);
                            }
                            lastEmitAt = now;
                        }
                    }
                    out.flush();
                }

                if (cancelled) {
                    cleanupPart(tmpFile);
                    cancelNotification();
                    JSObject res = new JSObject();
                    res.put("status", "cancelled");
                    call.resolve(res);
                    return;
                }

                if (outFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    outFile.delete();
                }
                if (!tmpFile.renameTo(outFile)) {
                    throw new IllegalStateException("Failed to prepare APK file");
                }

                long finalBytes = outFile.length();
                lastPercent = 100;
                lastDownloaded = finalBytes;
                lastTotal = finalBytes;
                emitProgress("installing", 100, finalBytes, finalBytes, currentSpeedBps);

                Uri contentUri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    outFile
                );

                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(contentUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);

                if (inBackground) {
                    showReadyToInstallNotification(installIntent);
                } else {
                    cancelNotification();
                }

                try {
                    getContext().startActivity(installIntent);
                } catch (Exception ignored) {
                    // Android 后台限制无法直接拉起时，用户可通过系统通知栏一键点击安装
                    showReadyToInstallNotification(installIntent);
                }

                JSObject res = new JSObject();
                res.put("status", "launched");
                call.resolve(res);
            } catch (Exception err) {
                cleanupPart(tmpFile);
                cancelNotification();
                emitProgress("error", 0, lastDownloaded, Math.max(0L, lastTotal), 0L);
                call.reject("Download or install failed: " + err.getMessage(), err);
            } finally {
                downloading = false;
                inBackground = false;
                if (conn != null) {
                    conn.disconnect();
                }
            }
        }).start();
    }

    private void cleanupPart(File file) {
        if (file != null && file.exists()) {
            //noinspection ResultOfMethodCallIgnored
            file.delete();
        }
    }

    private void emitProgress(
        String phase,
        int percent,
        long downloadedBytes,
        long totalBytes,
        long speedBps
    ) {
        JSObject data = new JSObject();
        data.put("phase", phase);
        data.put("percent", percent);
        data.put("downloadedBytes", downloadedBytes);
        data.put("totalBytes", totalBytes);
        data.put("speedBps", speedBps);
        notifyListeners("downloadProgress", data, true);
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(CHANNEL_ID) != null) return;

        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "应用版本更新",
            NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription("在后台下载新版 Continue 安装包时展示进度");
        channel.setShowBadge(false);
        channel.enableVibration(false);
        channel.setSound(null, null);
        nm.createNotificationChannel(channel);
    }

    private void updateProgressNotification(int percent, long downloadedBytes, long totalBytes) {
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        Intent openIntent = new Intent(getContext(), MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
            getContext(),
            2090,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String title = activeVersion.isEmpty()
            ? "正在后台下载 Continue 更新"
            : ("正在后台下载 Continue v" + activeVersion);
        String text = totalBytes > 0 && percent >= 0
            ? String.format(Locale.US, "%.1f MB / %.1f MB · %d%%", downloadedBytes / 1048576.0, totalBytes / 1048576.0, percent)
            : String.format(Locale.US, "已下载 %.1f MB…", downloadedBytes / 1048576.0);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(getContext(), CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_continue)
            .setColor(Color.parseColor("#E55B34"))
            .setContentTitle(title)
            .setContentText(text)
            .setContentIntent(contentIntent)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setProgress(100, Math.max(0, percent), percent < 0);

        try {
            nm.notify(NOTIFICATION_ID, builder.build());
        } catch (Exception ignored) {
            // 通知权限未授时忽略
        }
    }

    private void showReadyToInstallNotification(Intent installIntent) {
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        PendingIntent pendingInstall = PendingIntent.getActivity(
            getContext(),
            2091,
            installIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String title = activeVersion.isEmpty()
            ? "Continue 新版安装包已就绪"
            : ("Continue v" + activeVersion + " 下载完成");

        NotificationCompat.Builder builder = new NotificationCompat.Builder(getContext(), CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_continue)
            .setColor(Color.parseColor("#5CA07B"))
            .setContentTitle(title)
            .setContentText("点击立即安装最新版本")
            .setContentIntent(pendingInstall)
            .setAutoCancel(true)
            .setOngoing(false);

        try {
            nm.notify(NOTIFICATION_ID, builder.build());
        } catch (Exception ignored) {
            // ignore
        }
    }

    private void cancelNotification() {
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.cancel(NOTIFICATION_ID);
        }
    }
}
