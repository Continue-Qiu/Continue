# Continue 部署与跨端 App 封装指南

本项目在架构设计阶段已完整预留 **PWA 部署**、**Capacitor 移动 App（Android / iOS）** 以及 **Tauri 桌面 App（Windows / macOS）** 三条发布路径，均直接复用 `npm run build` 生成的 `dist/` 目录，无需重写业务代码。

---

## 一、腾讯云上海服务器（宝塔面板 + Nginx）部署

基于实地调研，腾讯云服务器（`124.220.160.104`）已安装 **宝塔面板 + Nginx `1.30.8`** 且完全空载，可直接托管构建产物。

### 1.1 本地构建生产包

```powershell
# 确保当前会话可使用本地 Node 22
$env:PATH = "C:\Users\X2248\.workbuddy\binaries\node\versions\22.23.4-6;$env:PATH"
npm run typecheck
npm test
npm run build
```

构建完成后，产物位于 `dist/`（含 `index.html`、`manifest.webmanifest`、`sw.js` 及静态资源）。

### 1.2 上传至服务器并配置 Nginx

1. 登录宝塔面板 → **网站** → **添加站点**：
   - 填写你的域名（若暂无域名，可先填写 `124.220.160.104` 做 HTTP 演示，但 PWA 离线安装与系统通知需要 HTTPS）。
   - 根目录设置为：`/www/wwwroot/continue`。
   - PHP 版本选择：**纯静态**。
2. 将本地 `dist/` 目录中的**全部内容**上传至 `/www/wwwroot/continue/`。
3. 在站点设置 → **配置文件** 中，参考仓库模板 [`deploy/nginx/continue.conf`](../deploy/nginx/continue.conf) 配置：
   - SPA 路由回退：`try_files $uri $uri/ /index.html;`
   - `index.html` 与 `sw.js` 禁用强缓存（保证用户及时拿到新版本）
   - `/assets/` 开启 1 年不可变缓存与 gzip 压缩
   - 配置安全响应头（`X-Frame-Options`、`X-Content-Type-Options`、`Referrer-Policy`）
4. 在站点设置 → **SSL** 中申请 Let's Encrypt 免费证书并开启“强制 HTTPS”。

---

## 二、封装为 Android / iOS App（推荐：Capacitor）

仓库根目录已预置 [`capacitor.config.ts`](../capacitor.config.ts)（`appId: app.continue.focus`、`appName: Continue`、`webDir: dist`）。

### 2.1 安装 Capacitor 依赖并添加平台

```bash
npm install @capacitor/core @capacitor/cli
npm install @capacitor/app @capacitor/haptics @capacitor/status-bar @capacitor/local-notifications @capacitor-community/keep-awake

# 生成原生工程（仅首次执行）
npx cap add android
# macOS 环境可执行：
npx cap add ios
```

### 2.2 同步前端产物到原生工程

每次更新前端代码后执行：

```bash
npm run build
npx cap sync
```

### 2.3 原生插件替换接缝

由于所有宿主调用均已收口在 `src/platform/`，只需按文件替换内部实现即可获得完整原生体验：

| 文件 | 替换目标 |
| :--- | :--- |
| `src/platform/haptics.ts` | 调用 `Haptics.impact()` / `Haptics.notification()` |
| `src/platform/wakeLock.ts` | 调用 `KeepAwake.keepAwake()` / `KeepAwake.allowSleep()` |
| `src/platform/notifications.ts` | 调用 `LocalNotifications.schedule()`（锁屏也可准时响铃） |
| `src/platform/lifecycle.ts` | 补充 `CapApp.addListener('appStateChange', ...)` 与 Android 返回键处理 |

### 2.4 生成安装包

- **Android**：`npx cap open android` → 在 Android Studio 中构建 APK / AAB（或执行 `cd android && ./gradlew assembleDebug`）。
- **iOS（需 macOS + Xcode）**：`npx cap open ios` → 配置 Signing Team 后 Archive 发布。
- **App 图标与启动页**：安装 `@capacitor/assets`，基于 `public/icons/icon.svg` 自动生成全尺寸启动图与圆角图标。

---

## 三、封装为桌面端 App（可选：Tauri 2）

如果未来希望制作超轻量（< 10MB）且支持“置顶迷你窗”的 Windows / macOS 桌面软件：

```bash
npm install -D @tauri-apps/cli
npx tauri init
# 初始化时配置：
# - webDir: ../dist
# - devUrl: http://localhost:5173
# - beforeBuildCommand: npm run build
# - beforeDevCommand: npm run dev

# 启动桌面开发环境 / 构建安装包
npx tauri dev
npx tauri build
```

---

## 四、App 上架前检查清单

- [ ] 将 `public/icons/icon.svg` 渲染为 `192x192` 与 `512x512` PNG（兼容部分旧版 Android 启动器与 iOS 主屏幕图标）。
- [ ] 在真实手机上验证专注中切后台 5 分钟后恢复，计时零漂移。
- [ ] 验证安全区（顶部刘海、底部手势条）无遮挡。
- [ ] 验证无网络飞行模式下仍可启动应用、播放离线声景并保存记录。
