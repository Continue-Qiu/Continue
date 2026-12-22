# Continue（专注）

> 一款 **Local-first（本地优先）**、精密克制的跨端专注计时器，采用 **Web / PWA / Capacitor 7 Android** 一体化架构。

## 核心特性

- **零漂移计时引擎**：纯墙钟时间戳驱动的领域状态机，切后台 / 息屏 / 挂起恢复误差为 `0ms`；支持经典番茄（25m）、深度工作（50m）、心流正计时与自定义时长。
- **6 款工业精密风钟表样式**（快捷键 `C` 循环切换）：
  - **精密刻度 `Chrono`**：60 根径向表盘刻度，支持外环拖拽旋转与滚轮调时
  - **机械翻页 `Split-Flap`**：双翻页数字卡片，带中缝铰链与 3D 翻落动效
  - **指针时间盘 `Bauhaus`**：扇形余量色块 + 模拟指针 + 拖拽调时
  - **极简巨幕 `Editorial`**：瑞士平面排版大号等宽数字与水平标尺
  - **点阵仪表 `Matrix`**：5×7 精密 SVG 像素点阵视窗与 24 格分段电平条
  - **刻度容器 `Vessel`**：立式玻璃刻度槽与平缓升降液位
- **100% 离线程序化声景台**：纯 Web Audio API 实时合成雨夜、林风、海浪、暖噪、炉火与 10Hz Alpha 双耳节拍 6 轨自然声景，无外部音频文件依赖，并接入 MediaSession 锁屏/通知栏控制。
- **三套哑光材质主题**：墨石 `Graphite`、素纸 `Alabaster`、松烟 `Moss`，自动同步 Android 原生状态栏配色。
- **物理微声学与触觉反馈**：拨盘棘轮 / 按键轻按 / 勾选双音 / 归位轻响 + 原生 `@capacitor/haptics` 马达震动；删除任务与记录支持 Toast 一键「撤销」。
- **三端深度自适应**：
  - **安卓手机竖屏**：极简顶栏 + 底部安全区 Tab Bar（软键盘弹起自动避让）、返回手势优先退出沉浸/返回主页
  - **安卓手机横屏**：左侧 Navigation Rail + 左右分栏桌面时钟模式
  - **平板电脑**：Material 3 / iPadOS Navigation Rail + 双栏混音/清单布局
  - **电脑桌面**：顶部极简导航栏 + 弹簧滑动分段器 + 可折叠宽屏搭档栏 + 全套快捷键（`Space` / `↑↓` / `C` / `M` / `F` / `R` / `1–5` / `Esc`）
- **本地优先存储与备份**：数据保存在设备本地，支持 JSON 备份导出与校验导入恢复。

## 架构分层

```text
App Shell (src/app)  →  Features (src/features)  →  Domain Engine (src/domain, 零 UI 依赖)
                                ↓
             Platform Bridge (src/platform)  ·  Infrastructure (src/infrastructure)
                                ↓
                    Capacitor 7 Android (android/)
```

- 包名：`com.continuefocus.app`
- 版本：`v1.0.0` (`versionCode: 1`)
- 原生插件：`@capacitor/app`、`@capacitor/haptics`、`@capacitor/status-bar`、`@capacitor/local-notifications`

## 文档与配置

- [调研报告与技术选型决策](./docs/server-and-project-research-report.md)
- [系统架构设计文档](./docs/architecture.md)
- [部署与跨端 App 封装指南](./docs/app-packaging-guide.md)
- [Nginx 生产配置模板](./deploy/nginx/continue.conf)

## 开发与构建

```bash
npm install
npm run typecheck   # TypeScript 严格类型检查
npm test            # Vitest 单元测试（13 项）
npm run build       # 构建 Web / PWA 生产包（dist/）
```

### Android 打包

```bash
npx cap sync android
cd android && ./gradlew assembleRelease
```

> 注：签名密钥库 `*.jks` 与 `android/keystore.properties` 已严格忽略，不包含在仓库中。

## 安装包下载

已签名的正式版 Android 安装包可通过本仓库 **Releases** 页面下载（`Continue-v1.0.0-release.apk`，附 SHA-256 校验文件）。
