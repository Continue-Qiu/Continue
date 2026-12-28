package com.continuefocus.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Continue 本机持久化保险库插件（防数据丢失）
 * 1. 应用私有文件层：filesDir/continue_vault/continue-vault.json（免疫 WebView 缓存清理与覆盖更新）
 * 2. 公共文档镜像层：Documents/Continue/continue-backup.json（Android 10+ 零权限 MediaStore，卸载重装后仍留存在设备本机）
 * 3. 零权限系统文件选择器：一键定位到 Documents/Continue 恢复旧版卸载前遗留的备份文件
 */
@CapacitorPlugin(name = "LocalVault")
public class LocalVaultPlugin extends Plugin {
    private static final String PRIVATE_DIR = "continue_vault";
    private static final String PRIVATE_FILE = "continue-vault.json";
    private static final String PUBLIC_SUBDIR = "Continue";
    private static final String PUBLIC_FILE = "continue-backup.json";
    private static final String PREFS_NAME = "continue_local_vault_prefs";
    private static final String KEY_PUBLIC_DOC_URI = "public_doc_uri";

    private Uri getCachedPublicUri() {
        try {
            SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_PUBLIC_DOC_URI, null);
            return (raw != null && !raw.isEmpty()) ? Uri.parse(raw) : null;
        } catch (Exception ignored) {
            return null;
        }
    }

    private void saveCachedPublicUri(Uri uri) {
        if (uri == null) return;
        try {
            SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(KEY_PUBLIC_DOC_URI, uri.toString()).apply();
        } catch (Exception ignored) {
            // ignore
        }
    }

    private File getPrivateFile() {
        File dir = new File(getContext().getFilesDir(), PRIVATE_DIR);
        if (!dir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
        }
        return new File(dir, PRIVATE_FILE);
    }

    @PluginMethod
    public void saveSnapshot(PluginCall call) {
        String payload = call.getString("payload");
        if (payload == null || payload.isEmpty()) {
            call.reject("Empty snapshot payload");
            return;
        }

        new Thread(() -> {
            try {
                byte[] bytes = payload.getBytes(StandardCharsets.UTF_8);
                writePrivateAtomic(bytes);
                boolean mirroredToDocuments = mirrorToPublicDocuments(bytes);

                JSObject res = new JSObject();
                res.put("ok", true);
                res.put("mirroredToDocuments", mirroredToDocuments);
                res.put("documentsPath", "Documents/" + PUBLIC_SUBDIR + "/" + PUBLIC_FILE);
                call.resolve(res);
            } catch (Exception err) {
                call.reject("Local vault save failed: " + err.getMessage(), err);
            }
        }).start();
    }

    @PluginMethod
    public void loadSnapshot(PluginCall call) {
        new Thread(() -> {
            try {
                String privateJson = readPrivateFile();
                String publicJson = readPublicDocumentsIfAccessible();

                JSObject res = new JSObject();
                res.put("privatePayload", privateJson != null ? privateJson : "");
                res.put("publicPayload", publicJson != null ? publicJson : "");
                res.put("documentsPath", "Documents/" + PUBLIC_SUBDIR + "/" + PUBLIC_FILE);
                call.resolve(res);
            } catch (Exception err) {
                call.reject("Local vault load failed: " + err.getMessage(), err);
            }
        }).start();
    }

    @PluginMethod
    public void pickDocumentsBackup(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[] { "application/json", "text/plain", "*/*" });
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                Uri initial = Uri.parse(
                    "content://com.android.externalstorage.documents/document/primary%3ADocuments%2FContinue"
                );
                intent.putExtra(DocumentsContract.EXTRA_INITIAL_URI, initial);
            } catch (Exception ignored) {
                // ignore
            }
        }
        startActivityForResult(call, intent, "handlePickBackupResult");
    }

    @ActivityCallback
    private void handlePickBackupResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject res = new JSObject();
            res.put("cancelled", true);
            call.resolve(res);
            return;
        }
        Uri uri = result.getData().getData();
        if (uri == null) {
            call.reject("No file selected");
            return;
        }
        try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
            if (in == null) {
                call.reject("Unable to read selected file");
                return;
            }
            String content = readStreamUtf8(in);
            JSObject res = new JSObject();
            res.put("cancelled", false);
            res.put("payload", content);
            call.resolve(res);
        } catch (Exception err) {
            call.reject("Failed to read backup: " + err.getMessage(), err);
        }
    }

    private void writePrivateAtomic(byte[] bytes) throws Exception {
        File target = getPrivateFile();
        File tmp = new File(target.getParentFile(), PRIVATE_FILE + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(bytes);
            out.getFD().sync();
        }
        if (target.exists()) {
            //noinspection ResultOfMethodCallIgnored
            target.delete();
        }
        if (!tmp.renameTo(target)) {
            try (FileOutputStream out = new FileOutputStream(target)) {
                out.write(bytes);
                out.flush();
            }
            //noinspection ResultOfMethodCallIgnored
            tmp.delete();
        }
    }

    private String readPrivateFile() {
        File target = getPrivateFile();
        if (!target.isFile() || target.length() <= 0) return null;
        try (FileInputStream in = new FileInputStream(target)) {
            return readStreamUtf8(in);
        } catch (Exception ignored) {
            return null;
        }
    }

    private boolean mirrorToPublicDocuments(byte[] bytes) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentResolver resolver = getContext().getContentResolver();
            Uri collection = MediaStore.Files.getContentUri("external");
            String relativePath = Environment.DIRECTORY_DOCUMENTS + "/" + PUBLIC_SUBDIR + "/";

            // 1. 优先复用本实例已持久化的 MediaStore Uri，杜绝卸载重装后重复创建 (1)/(2)/(3) 副本
            Uri cachedUri = getCachedPublicUri();
            if (cachedUri != null) {
                try (OutputStream out = resolver.openOutputStream(cachedUri, "wt")) {
                    if (out != null) {
                        out.write(bytes);
                        out.flush();
                        return true;
                    }
                } catch (Exception ignored) {
                    // 缓存 Uri 失效时继续走查找/创建逻辑
                }
            }

            Uri existingUri = findExistingMediaStoreFile(resolver, collection, relativePath, PUBLIC_FILE);

            try {
                Uri targetUri = existingUri;
                if (targetUri == null) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.DISPLAY_NAME, PUBLIC_FILE);
                    values.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                    values.put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath);
                    targetUri = resolver.insert(collection, values);
                }
                if (targetUri == null) return false;
                try (OutputStream out = resolver.openOutputStream(targetUri, "wt")) {
                    if (out == null) return false;
                    out.write(bytes);
                    out.flush();
                }
                saveCachedPublicUri(targetUri);
                return true;
            } catch (Exception ignored) {
                // 若此前卸载遗留同名文件由旧 UID 创建导致不可覆写，写入独立最新副本并记住其 Uri
                try {
                    Uri fallbackUri = findExistingMediaStoreFile(
                        resolver,
                        collection,
                        relativePath,
                        "continue-backup-latest.json"
                    );
                    if (fallbackUri == null) {
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.MediaColumns.DISPLAY_NAME, "continue-backup-latest.json");
                        values.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                        values.put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath);
                        fallbackUri = resolver.insert(collection, values);
                    }
                    if (fallbackUri == null) return false;
                    try (OutputStream out = resolver.openOutputStream(fallbackUri, "wt")) {
                        if (out == null) return false;
                        out.write(bytes);
                        out.flush();
                    }
                    saveCachedPublicUri(fallbackUri);
                    return true;
                } catch (Exception ignoredInner) {
                    return false;
                }
            }
        }

        // Android 9 及以下尝试直接写入公共 Documents 目录
        try {
            File docs = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS);
            File dir = new File(docs, PUBLIC_SUBDIR);
            if (!dir.exists() && !dir.mkdirs()) return false;
            File outFile = new File(dir, PUBLIC_FILE);
            try (FileOutputStream out = new FileOutputStream(outFile)) {
                out.write(bytes);
                out.flush();
            }
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    private String readPublicDocumentsIfAccessible() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentResolver resolver = getContext().getContentResolver();
            Uri cachedUri = getCachedPublicUri();
            if (cachedUri != null) {
                try (InputStream in = resolver.openInputStream(cachedUri)) {
                    if (in != null) return readStreamUtf8(in);
                } catch (Exception ignored) {
                    // fallback to query
                }
            }
            Uri collection = MediaStore.Files.getContentUri("external");
            String relativePath = Environment.DIRECTORY_DOCUMENTS + "/" + PUBLIC_SUBDIR + "/";
            for (String candidate : new String[] { PUBLIC_FILE, "continue-backup-latest.json" }) {
                Uri uri = findExistingMediaStoreFile(resolver, collection, relativePath, candidate);
                if (uri != null) {
                    try (InputStream in = resolver.openInputStream(uri)) {
                        if (in != null) return readStreamUtf8(in);
                    } catch (Exception ignored) {
                        // continue
                    }
                }
            }
        }

        try {
            File docs = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS);
            File file = new File(new File(docs, PUBLIC_SUBDIR), PUBLIC_FILE);
            if (file.isFile() && file.canRead() && file.length() > 0) {
                try (FileInputStream in = new FileInputStream(file)) {
                    return readStreamUtf8(in);
                }
            }
        } catch (Exception ignored) {
            // ignore
        }
        return null;
    }

    private Uri findExistingMediaStoreFile(
        ContentResolver resolver,
        Uri collection,
        String relativePath,
        String displayName
    ) {
        String selection = MediaStore.MediaColumns.RELATIVE_PATH + "=? AND " +
            MediaStore.MediaColumns.DISPLAY_NAME + "=?";
        String[] args = new String[] { relativePath, displayName };
        try (Cursor cursor = resolver.query(
            collection,
            new String[] { MediaStore.MediaColumns._ID },
            selection,
            args,
            null
        )) {
            if (cursor != null && cursor.moveToFirst()) {
                long id = cursor.getLong(0);
                return ContentUris.withAppendedId(collection, id);
            }
        } catch (Exception ignored) {
            // ignore
        }
        return null;
    }

    private String readStreamUtf8(InputStream in) throws Exception {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) != -1) {
            baos.write(buf, 0, n);
        }
        return baos.toString("UTF-8");
    }
}
