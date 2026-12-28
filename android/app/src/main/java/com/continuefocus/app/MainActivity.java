package com.continuefocus.app;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private String lastInsetScript = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppUpdaterPlugin.class);
        registerPlugin(SceneVideoCachePlugin.class);
        registerPlugin(FocusNativePlugin.class);
        registerPlugin(WebDavBridgePlugin.class);
        registerPlugin(LocalVaultPlugin.class);
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        // 真正全屏 Edge-to-Edge：让动态背景完整铺满状态栏、挖孔区与底部手势条，无顶部硬边或局部死区
        WindowCompat.setDecorFitsSystemWindows(window, false);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setNavigationBarContrastEnforced(false);
            window.setStatusBarContrastEnforced(false);
        }

        View root = findViewById(android.R.id.content);
        if (root != null) {
            root.setBackgroundColor(Color.parseColor("#111110"));
            // 严禁对 root 设置硬 setPadding，改为精确 dp 注入 CSS 变量，由前端动态背景全屏穿透、交互内容精准避让
            ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
                Insets bars = insets.getInsets(
                    WindowInsetsCompat.Type.systemBars()
                        | WindowInsetsCompat.Type.displayCutout()
                        | WindowInsetsCompat.Type.captionBar()
                );
                Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
                float density = v.getResources().getDisplayMetrics().density;
                int topDp = Math.round(bars.top / density);
                int bottomDp = Math.round(bars.bottom / density);
                int leftDp = Math.round(bars.left / density);
                int rightDp = Math.round(bars.right / density);
                int imeDp = Math.round(ime.bottom / density);

                lastInsetScript = String.format(
                    java.util.Locale.US,
                    "(function(){var s=document.documentElement.style;" +
                        "s.setProperty('--native-inset-top','%dpx');" +
                        "s.setProperty('--native-inset-bottom','%dpx');" +
                        "s.setProperty('--native-inset-left','%dpx');" +
                        "s.setProperty('--native-inset-right','%dpx');" +
                        "s.setProperty('--native-ime-bottom','%dpx');" +
                        "})();",
                    topDp, bottomDp, leftDp, rightDp, imeDp
                );
                injectInsets();
                return insets;
            });
            ViewCompat.requestApplyInsets(root);
        }

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.setBackgroundColor(Color.parseColor("#111110"));
            WebSettings settings = webView.getSettings();
            settings.setMediaPlaybackRequiresUserGesture(false);
            // 页面首帧加载后兜底重注入一次，确保冷启动第一帧顶部安全区 100% 精准生效
            webView.postDelayed(this::injectInsets, 200);
            webView.postDelayed(this::injectInsets, 700);
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().postDelayed(this::injectInsets, 150);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            injectInsets();
        }
    }

    private void injectInsets() {
        if (lastInsetScript == null || this.bridge == null) return;
        WebView webView = this.bridge.getWebView();
        if (webView != null) {
            webView.post(() -> webView.evaluateJavascript(lastInsetScript, null));
        }
    }
}
