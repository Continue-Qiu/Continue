# Continue 部署与发布指南

> 适用版本：v1.3.0
> 范围：Web / PWA 静态部署、Capacitor 7 Android 正式签名 APK、GitHub Release 发布。iOS 与 Tauri 桌面仍为后续可选方向，当前仓库未提供已交付工程或安装包。

## 1. 环境与质量门槛

| 工具 | 版本要求 | 用途 |
| :--- | :--- | :--- |
| Node.js / npm | Node.js 22 与配套 npm | 类型、测试、Vite/PWA 构建、Capacitor CLI |
| JDK | 21 | Gradle 与 APK 签名工具 |
| Android SDK | Platform 35、Build-Tools 35.0.0 | 编译、打包、aapt2/apksigner 核验 |
| Git | 2.x | 版本管理与 GitHub 推送 |

在仓库根目录执行：

```bash
npm ci
npm run typecheck   # 直接检查 tsconfig.app.json
npm run lint
npm test
npm run build
```

四项均需成功；不要只看 `vite build` 的退出码，它本身不执行 TypeScript 类型检查。脚本与覆盖范围见 [package.json](../package.json) 和 [项目报告](server-and-project-research-report.md)。

## 2. Web / PWA 部署

### 2.1 生成生产包

```bash
npm run build
npm run preview   # 本地检查 dist/，默认 http://127.0.0.1:4173
```

输出到 `dist/`：入口 `index.html`、哈希静态资源、`manifest.webmanifest`、`registerSW.js`、`sw.js`、Workbox 运行时与图标。`dist/` 为忽略项，不应提交进 Git。

### 2.2 静态服务器与 HTTPS

Continue 不需要 Node 服务运行，只需将 `dist/` 内容托管到支持 HTTPS 的静态站点或 CDN。PWA 的 Service Worker、离线安装、系统通知、Screen Wake Lock 与 Media Session 行为在安全上下文（HTTPS 或 localhost）才可靠。

仓库提供 [Nginx 站点模板](../deploy/nginx/continue.conf)：

1. 将 `server_name continue.example.com;` 替换为你的实际域名，将 `root` 调整为站点目录。
2. 启用 TLS（如 Let's Encrypt），将 HTTP 跳转到 HTTPS。
3. 入口 HTML、`sw.js`、`registerSW.js`、Manifest 使用 `no-cache`/`no-store`；哈希 `assets/` 可长期 `immutable` 缓存。
4. 原样保留或按需调整安全响应头与 gzip。修改后运行 `nginx -t` 再 reload。
5. 打开站点验证首屏、刷新、断网重载（已访问资源）、安装为 PWA 与权限提示。

> 不要把服务器私钥、面板密码、真实主机巡检信息写入仓库或展示页面。公开文档使用域名占位符即可。

## 3. Android 正式签名包

### 3.1 工程配置

| 配置 | v1.3.0 值 |
| :--- | :--- |
| `capacitor.config.ts` | `appId: com.continuefocus.app`、`appName: Continue`、`webDir: dist`、`androidScheme: https` |
| applicationId / namespace | `com.continuefocus.app` |
| versionName / versionCode | `1.3.0` / `5` |
| compileSdk / targetSdk / minSdk | 35 / 35 / 23 |
| 已接入原生插件 | `@capacitor/app`、`@capacitor/haptics`、`@capacitor/local-notifications`、`@capacitor/status-bar` |

Android 工程、Gradle Wrapper 与必要原生资源已在仓库中，无需重新 `cap add android`。版本发布时同步更新 `package.json`、`android/app/build.gradle`、README 与发布说明，并保持 `package-lock.json` 根版本一致。

### 3.2 签名准备（仅发布者持有）

`android/app/build.gradle` 在 `android/keystore.properties` 存在时启用 release 签名。该文件与密钥库均被忽略，不能提交、上传为 Release 附件或发到 Issue。

```properties
storeFile=<keystore.jks 的路径>
storePassword=<密钥库口令>
keyAlias=<发布密钥别名>
keyPassword=<密钥口令>
```

首次创建发布密钥示例（在安全终端执行，不要将真实口令写进脚本历史）：

```bash
keytool -genkeypair -v -keystore continue-release.jks -alias continue-release -keyalg RSA -keysize 4096 -validity 10000
```

- 将密钥库放在仓库外或已被忽略的安全位置；`storeFile` 可使用绝对路径或相对 Android 应用模块的路径。
- 将 `android/keystore.properties` 放在 [build.gradle](../android/app/build.gradle) 读取的 `android/` 目录。
- 备份密钥与口令。更换签名密钥会导致已安装用户无法直接覆盖升级。
- 官方发布沿用同一发布密钥；如果密钥丢失或变化，必须明确告知用户并说明迁移方式，不能仅重算哈希掩盖签名变化。

### 3.3 同步并构建

每次 Web 源码变化并产出新 `dist/` 后：

```powershell
npm run build
npx cap sync android
Set-Location android
.\gradlew.bat clean assembleRelease
```

Linux/macOS 将 `.\gradlew.bat` 替换为 `./gradlew`。`clean` 让 Capacitor 同步后的静态资源完整进入新包，避免旧散列文件残留。

- Gradle 输出：`android/app/build/outputs/apk/release/app-release.apk`
- 签名配置：`android/app/build.gradle` 中 `signingConfigs.release`
- 路径兼容：仓库的 `android/gradle.properties` 已启用 `android.overridePathCheck=true`，允许在 Windows 的含中文目录名下构建；迁移到纯 ASCII 路径同样适用。
- 若 `keystore.properties` 不存在，release 构建不会具备正式签名，不能作为发布包。

### 3.4 发布前核验

以下命令使用 PowerShell；将工具目录和 APK 路径替换为你的环境。签名验证需要 JDK 的 `java` 在 `PATH` 中或设置 `JAVA_HOME`。

```powershell
$apk = '.\android\app\build\outputs\apk\release\app-release.apk'
$aapt2 = '<ANDROID_SDK>\build-tools\35.0.0\aapt2.exe'
$apksigner = '<ANDROID_SDK>\build-tools\35.0.0\apksigner.bat'

& $aapt2 dump badging $apk |
  Select-String -Pattern '^package:|^application-label:|^sdkVersion:|^targetSdkVersion:'
& $apksigner verify --verbose --print-certs $apk
Get-FileHash $apk -Algorithm SHA256
```

必须确认：

- [ ] `package: name='com.continuefocus.app'`，`versionName='1.3.0'`，`versionCode='5'`（随版本更新）。
- [ ] 签名验证成功（至少 v1、v2；v3/v4 取决于工具链配置但不得为无效签名）。
- [ ] 包内 `assets/public/index.html` 引用的 JS/CSS 哈希与最新 `dist/index.html` 一致；必要时解包 APK 或对照构建资源确认关键修复已进入包内。
- [ ] 与上一次正式版使用同一发布证书；不要只比较新包与校验文件，否则“旧错误包 + 新哈希”仍会通过一致性检查。
- [ ] 在真机上验证首次安装/覆盖安装、主页面、洞察页、声景播放、模式切换和离线启动。自动化冒烟不替代真机手测。

### 3.5 整理本地发布物

仓库的 `releases/` 只跟踪版本说明 Markdown；`.gitignore` 忽略 `releases/*.apk` 和 `releases/*.sha256.txt`，二进制通过 GitHub Release 附件分发。

```powershell
$version = '1.3.0'
$apk = '.\android\app\build\outputs\apk\release\app-release.apk'
$target = ".\releases\Continue-v$version-release.apk"
Copy-Item -LiteralPath $apk -Destination $target -Force
$hash = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLower()
$checksum = ".\releases\Continue-v$version-release.sha256.txt"
"$hash  $(Split-Path -Leaf $target)" | Set-Content -LiteralPath $checksum -Encoding ascii -NoNewline
Add-Content -LiteralPath $checksum -Value "`n" -NoNewline -Encoding ascii
Get-Content -LiteralPath $checksum
```

Linux 可等价使用 `sha256sum Continue-v1.3.0-release.apk > Continue-v1.3.0-release.sha256.txt`。校验行应为 `<小写 SHA-256><两个空格><APK 文件名>`，并确认文件与 Gradle 输出字节一致。

## 4. GitHub 发布

1. 更新版本号、`releases/RELEASE_NOTES_v1.3.0.md`、README 与项目报告，确保 `git diff --check` 无空白错误，审查 `git status` 不包含密钥、APK、临时文件或个人数据。
2. 运行第 1 节全部质量门槛；提交并推送到 `main`。推送 CI 应通过。
3. 创建并推送版本标签（示例为带说明标签）：

   ```bash
   git tag -a v1.3.0 -m "Continue v1.3.0"
   git push origin main
   git push origin v1.3.0
   ```

4. 在 GitHub Releases 选择现有标签 `v1.3.0`，标题例如 `Continue v1.3.0 — 全局液态玻璃、布局工坊与空间声学重制`，正文使用对应版本说明并附仓库绝对链接。
5. 上传且只上传最终签名 APK 与 `.sha256.txt` 作为附件。不要上传 `keystore.properties`、`.jks`、整份 `android/` 构建目录或包含本机路径的日志。
6. 发布后重新下载附件核对大小与 SHA-256；在网页上核对 README 图片、内部链接、仓库简介、Topics 与 Release 最新标记。

## 5. 仓库展示信息

GitHub 的“关于”区域建议保持：

- **Description**：产品定位、核心特色、支持平台，避免堆砌关键词。
- **Topics**：`focus-timer`、`pomodoro`、`pomodoro-timer`、`productivity`、`pwa`、`capacitor`、`android`、`local-first`、`react`、`typescript`、`vite`、`web-audio`、`liquid-glass`。
- **README**：首屏用真实产品截图与一句话价值主张；明确下载、功能、快速开始、验证方式、文档链接和当前交付边界。
- 截图放在 `docs/screenshots/`，使用产品真实渲染；演示数据截图应明确标注。更新界面后同步重拍，避免“展示页描述超前于实际产品”。

## 6. 后续封装路径（当前未交付）

- **iOS**：需要 macOS、Xcode、Apple 签名与独立验证流程，当前仓库没有构建好的 IPA 或已验收的 iOS 工程。
- **Tauri 2 桌面**：可作为未来单独工作项评估；届时在确认桌面壳、系统托盘/悬浮窗与跨平台签名后再写进正式下载说明。
- **云端同步**：当前无账号与后端。如启动该方向，优先考虑本地可离线、端到端加密、导出可迁移；不要把增加云端依赖作为修复本地问题的前提。
