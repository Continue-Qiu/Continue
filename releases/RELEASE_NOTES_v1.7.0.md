# Continue · 专注 v1.7.0 发布说明

- **版本**：`v1.7.0`（Android `versionCode: 14`）
- **标签**：`v1.7.0`

## 本版重大升级

### 1. P0 · Android 安装包瘦身与实景视频按需缓存
- **安装包体积大幅缩减**：Android APK 不再内置 ~78 MB 的 8 段 1080p MP4 短片，仅保留 8 张轻量 1080p 首帧海报图（约 2.16 MB），使 APK 从 `83.53 MB` 锐减至约 `5–7 MB`。
- **多源按需离线缓存**：新增原生 `SceneVideoCache` 插件，首次切换至实景视频背景时自动按优先级（jsDelivr HTTPS CDN → GitHub Raw → 腾讯云兜底源）下载并永久缓存于本机存储，后续完全离线流畅播放；在 **设置 → 动态背景与流速** 中支持查看缓存大小、手动预缓存与一键清理。

### 2. P0 · Android 原生锁屏/通知栏实时倒计时与桌面小组件
- **锁屏/通知栏实时倒计时服务**（`FocusLiveService` + `FocusNativePlugin`）：基于 Android 原生 `Chronometer` 与 `FOREGROUND_SERVICE_SPECIAL_USE` 合规前台服务，在锁屏与通知栏实时倒计时并展示进度条，内置 **「暂停 / 继续 / 结束」** 快捷按钮并双向同步至应用状态。
- **Continue 桌面微件**（`ContinueFocusWidgetProvider`）：极简墨石圆角卡片，空闲时展示今日累计专注时长与轮次，运行期直接在桌面主屏实时平滑倒计时，轻触一键进入专注舞台。

### 3. P1 · 可选专注护栏与 WebDAV 无账号跨端同步
- **专注护栏**（默认关闭，保持零打扰基因）：支持在 **设置 → 计时与提醒** 或专注页 **本次专注设定** 中切换：
  - **温和提醒**：专注期切出应用超过 5 秒发送系统提醒并记录回归提示，不打断计时；
  - **严格护栏**：切出超过 10 秒自动暂停计时，回归后手动继续。
- **WebDAV 无账号云同步 & 跨端文本快照**：
  - 新增原生 `WebDavBridge` 插件绕过 Android WebView 跨域限制，支持坚果云、Nextcloud 或自建 NAS 双向同步，按 `session.id` 无冲突去重合并专注记录，并支持完成专注后自动静默同步（凭据仅存本机，不写入备份文件）。
  - 同时新增一键 **复制快照 / 粘贴恢复**，无需账号或服务器即可在电脑与手机间快速迁移数据。

## 校验与产物

- `npm run typecheck` / `npm run lint` / `npm test`（12 个测试文件全部通过）/ `npm run build` / `npm run android:sync` 全部通过。
- 已发布签名瘦身 Release APK：`Continue-v1.7.0-release.apk` 与 `Continue-v1.7.0-release.sha256.txt`。
