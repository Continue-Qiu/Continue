package com.continuefocus.app;

import com.getcapacitor.JSArray;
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
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * 实景视频按需下载与本地离线缓存插件
 * - APK 不再内置 ~78 MB 的 1080p 视频，仅保留首帧海报图
 * - 首次切到实景视频时按多源优先级流式下载到 filesDir/scene_videos/<presetId>.mp4
 * - 后续播放直接通过 Capacitor.convertFileSrc() 本地流式读取，完全离线可用
 */
@CapacitorPlugin(name = "SceneVideoCache")
public class SceneVideoCachePlugin extends Plugin {
    private static final Pattern SAFE_ID = Pattern.compile("^[a-z0-9-]+$");
    private static final long MIN_VALID_BYTES = 64 * 1024L;
    private static final ConcurrentHashMap<String, Object> LOCKS = new ConcurrentHashMap<>();

    private File getCacheDirRoot() {
        File dir = new File(getContext().getFilesDir(), "scene_videos");
        if (!dir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
        }
        return dir;
    }

    private File resolveTargetFile(String presetId) {
        return new File(getCacheDirRoot(), presetId + ".mp4");
    }

    @PluginMethod
    public void getCacheSummary(PluginCall call) {
        File dir = getCacheDirRoot();
        File[] files = dir.listFiles();
        JSArray cachedIds = new JSArray();
        JSObject items = new JSObject();
        long totalBytes = 0L;

        if (files != null) {
            for (File file : files) {
                if (!file.isFile()) continue;
                String name = file.getName();
                if (!name.endsWith(".mp4")) continue;
                long size = file.length();
                if (size < MIN_VALID_BYTES) continue;
                String presetId = name.substring(0, name.length() - 4);
                cachedIds.put(presetId);
                JSObject item = new JSObject();
                item.put("localPath", file.getAbsolutePath());
                item.put("sizeBytes", size);
                items.put(presetId, item);
                totalBytes += size;
            }
        }

        JSObject res = new JSObject();
        res.put("cachedIds", cachedIds);
        res.put("totalBytes", totalBytes);
        res.put("items", items);
        call.resolve(res);
    }

    @PluginMethod
    public void ensureCached(PluginCall call) {
        String presetId = call.getString("presetId");
        if (presetId == null || !SAFE_ID.matcher(presetId).matches()) {
            call.reject("Invalid presetId");
            return;
        }

        JSArray rawUrls = call.getArray("urls");
        List<String> urls = new ArrayList<>();
        if (rawUrls != null) {
            for (int i = 0; i < rawUrls.length(); i++) {
                String u = rawUrls.optString(i, "").trim();
                if (!u.isEmpty()) urls.add(u);
            }
        }

        File target = resolveTargetFile(presetId);
        if (target.isFile() && target.length() >= MIN_VALID_BYTES) {
            JSObject res = new JSObject();
            res.put("presetId", presetId);
            res.put("localPath", target.getAbsolutePath());
            res.put("sizeBytes", target.length());
            res.put("fromCache", true);
            call.resolve(res);
            return;
        }

        if (urls.isEmpty()) {
            call.reject("No remote URLs provided for " + presetId);
            return;
        }

        new Thread(() -> {
            Object lock = LOCKS.computeIfAbsent(presetId, k -> new Object());
            synchronized (lock) {
                if (target.isFile() && target.length() >= MIN_VALID_BYTES) {
                    JSObject res = new JSObject();
                    res.put("presetId", presetId);
                    res.put("localPath", target.getAbsolutePath());
                    res.put("sizeBytes", target.length());
                    res.put("fromCache", true);
                    call.resolve(res);
                    return;
                }

                Exception lastError = null;
                for (String sourceUrl : urls) {
                    File tmpFile = new File(getCacheDirRoot(), presetId + ".mp4.part");
                    try {
                        downloadFile(sourceUrl, tmpFile);
                        if (tmpFile.length() < MIN_VALID_BYTES) {
                            throw new IllegalStateException("Downloaded file too small: " + tmpFile.length());
                        }
                        if (target.exists()) {
                            //noinspection ResultOfMethodCallIgnored
                            target.delete();
                        }
                        if (!tmpFile.renameTo(target)) {
                            throw new IllegalStateException("Failed to finalize cached video");
                        }
                        JSObject res = new JSObject();
                        res.put("presetId", presetId);
                        res.put("localPath", target.getAbsolutePath());
                        res.put("sizeBytes", target.length());
                        res.put("fromCache", false);
                        call.resolve(res);
                        return;
                    } catch (Exception err) {
                        lastError = err;
                        if (tmpFile.exists()) {
                            //noinspection ResultOfMethodCallIgnored
                            tmpFile.delete();
                        }
                    }
                }
                call.reject(
                    "All video mirrors failed for " + presetId + ": " +
                        (lastError != null ? lastError.getMessage() : "unknown"),
                    lastError
                );
            }
        }).start();
    }

    @PluginMethod
    public void clearCache(PluginCall call) {
        String presetId = call.getString("presetId");
        File dir = getCacheDirRoot();
        int removed = 0;

        if (presetId != null && !presetId.trim().isEmpty()) {
            if (!SAFE_ID.matcher(presetId).matches()) {
                call.reject("Invalid presetId");
                return;
            }
            File target = resolveTargetFile(presetId);
            if (target.exists() && target.delete()) {
                removed = 1;
            }
        } else {
            File[] files = dir.listFiles();
            if (files != null) {
                for (File f : files) {
                    if (f.isFile() && f.delete()) {
                        removed += 1;
                    }
                }
            }
        }

        JSObject res = new JSObject();
        res.put("removed", removed);
        call.resolve(res);
    }

    private void downloadFile(String rawUrl, File dest) throws Exception {
        HttpURLConnection conn = null;
        try {
            String currentUrl = rawUrl;
            for (int hops = 0; hops < 6; hops++) {
                URL url = new URL(currentUrl);
                conn = (HttpURLConnection) url.openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(12000);
                conn.setReadTimeout(45000);
                conn.setRequestProperty("User-Agent", "Continue-Android-VideoCache");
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
            if (conn == null) {
                throw new IllegalStateException("No connection opened");
            }
            try (InputStream in = new BufferedInputStream(conn.getInputStream());
                 FileOutputStream out = new FileOutputStream(dest)) {
                byte[] buffer = new byte[32 * 1024];
                int read;
                while ((read = in.read(buffer)) != -1) {
                    out.write(buffer, 0, read);
                }
                out.flush();
            }
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }
}
