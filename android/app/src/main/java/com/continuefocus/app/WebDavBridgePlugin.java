package com.continuefocus.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * 原生 WebDAV HTTP 桥接插件
 * 绕过 Android WebView 对第三方 WebDAV 服务器（如坚果云 / Nextcloud / 自建 NAS）的 CORS 限制。
 */
@CapacitorPlugin(name = "WebDavBridge")
public class WebDavBridgePlugin extends Plugin {
    @PluginMethod
    public void request(PluginCall call) {
        String rawUrl = call.getString("url");
        String method = call.getString("method", "GET");
        String authHeader = call.getString("authorization", "");
        String body = call.getString("body", null);
        String contentType = call.getString("contentType", "application/json; charset=utf-8");

        if (rawUrl == null || rawUrl.trim().isEmpty()) {
            call.reject("Missing WebDAV URL");
            return;
        }
        String upperMethod = method == null ? "GET" : method.toUpperCase(java.util.Locale.US);
        if (!"GET".equals(upperMethod) && !"PUT".equals(upperMethod) &&
            !"HEAD".equals(upperMethod) && !"OPTIONS".equals(upperMethod) &&
            !"DELETE".equals(upperMethod)) {
            call.reject("Unsupported HTTP method: " + upperMethod);
            return;
        }

        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(rawUrl.trim());
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod(upperMethod);
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(25000);
                conn.setRequestProperty("User-Agent", "Continue-WebDAV-Client");
                if (authHeader != null && !authHeader.isEmpty()) {
                    conn.setRequestProperty("Authorization", authHeader);
                }

                if ("PUT".equals(upperMethod) && body != null) {
                    byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
                    conn.setDoOutput(true);
                    conn.setRequestProperty("Content-Type", contentType);
                    conn.setFixedLengthStreamingMode(bytes.length);
                    try (OutputStream out = conn.getOutputStream()) {
                        out.write(bytes);
                        out.flush();
                    }
                }

                int status = conn.getResponseCode();
                InputStream stream = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
                String respBody = "";
                if (stream != null) {
                    try (InputStream in = stream;
                         ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = in.read(buf)) != -1) {
                            baos.write(buf, 0, n);
                        }
                        respBody = baos.toString("UTF-8");
                    }
                }

                JSObject res = new JSObject();
                res.put("status", status);
                res.put("body", respBody);
                call.resolve(res);
            } catch (Exception err) {
                call.reject("WebDAV request failed: " + err.getMessage(), err);
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        }).start();
    }
}
