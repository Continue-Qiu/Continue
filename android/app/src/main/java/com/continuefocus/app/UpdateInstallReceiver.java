package com.continuefocus.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;

/**
 * 接收 Android PackageInstaller.Session 安装提交状态回调：
 * - STATUS_PENDING_USER_ACTION：立即拉起系统原生“更新 Continue（保留数据）”确认页
 * - STATUS_FAILURE_CONFLICT / 其它错误：将精准原因回传给前端提示用户
 */
public class UpdateInstallReceiver extends BroadcastReceiver {
    public static final String ACTION_INSTALL_RESULT = "com.continuefocus.app.action.INSTALL_RESULT";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !ACTION_INSTALL_RESULT.equals(intent.getAction())) {
            return;
        }

        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        String message = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);

        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirmIntent = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                ? intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class)
                : intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirmIntent != null) {
                confirmIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                boolean backgroundConfirm = AppUpdaterPlugin.shouldUseBackgroundConfirm();
                AppUpdaterPlugin.clearPendingBackgroundInstall();
                if (backgroundConfirm) {
                    // Android 12+ 后台 BroadcastReceiver 调用 startActivity 会被系统静默拦截，
                    // 优先发出高可达通知栏确认入口，防止后台更新完成却无提示。
                    AppUpdaterPlugin.notifyInstallResult(
                        "background_confirm_needed",
                        "新版本下载完成，请点击通知栏确认覆盖安装",
                        confirmIntent
                    );
                } else {
                    try {
                        context.startActivity(confirmIntent);
                    } catch (Exception err) {
                        AppUpdaterPlugin.notifyInstallResult(
                            "background_confirm_needed",
                            "请点击通知栏确认安装更新",
                            confirmIntent
                        );
                    }
                }
            }
            return;
        }

        AppUpdaterPlugin.clearPendingBackgroundInstall();

        if (status == PackageInstaller.STATUS_SUCCESS) {
            AppUpdaterPlugin.notifyInstallResult("installed", "更新安装完成", null);
            return;
        }

        if (status == PackageInstaller.STATUS_FAILURE_ABORTED) {
            AppUpdaterPlugin.notifyInstallResult("aborted", "已取消安装更新", null);
            return;
        }

        if (status == PackageInstaller.STATUS_FAILURE_CONFLICT) {
            AppUpdaterPlugin.notifyInstallResult(
                "signature_conflict",
                "检测到旧版签名冲突（如早期调试版），本地专注记录已自动保存至 Documents/Continue，请卸载旧版后安装正式版。",
                null
            );
            return;
        }

        if (status == PackageInstaller.STATUS_FAILURE_STORAGE) {
            AppUpdaterPlugin.notifyInstallResult("storage_full", "设备剩余存储空间不足，无法安装更新。", null);
            return;
        }

        AppUpdaterPlugin.notifyInstallResult(
            "failed",
            (message != null && !message.isEmpty()) ? ("安装失败：" + message) : "安装程序未能完成更新",
            null
        );
    }
}
