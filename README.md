# Continue（专注）

> 一款 **Local-first（本地优先）**、精密克制的跨端专注计时器，采用 **Web / PWA / Capacitor 7 Android** 一体化架构。

## 核心特性

- **零漂移计时引擎**：纯墙钟时间戳驱动的领域状态机，切后台 / 息屏 / 挂起恢复误差为 `0ms`；支持经典番茄（25m）、深度工作（50m）、心流正计时与自定义时长，移除繁琐清单后以轻量「分类标签 + 一句话意图」回归纯粹专注。
- **6 款工业精密风钟表样式**（快捷键 `C` 循环切换）：
  - **精密刻度 `Chrono`**：60 根径向表盘刻度，支持外环拖拽旋转与滚轮调时
  - **机械翻页 `Split-Flap`**：双翻页数字卡片，带中缝铰链与 3D 翻落动效
  - **指针时间盘 `Bauhaus`**：扇形余量色块 + 模拟指针 + 拖拽调时
  - **极简巨幕 `Editorial`**：瑞士平面排版大号等宽数字与水平标尺
  - **点阵仪表 `Matrix`**：5×7 精密 SVG 像素点阵视窗与 24 格分段电平条
  - **刻度容器 `Vessel`**：立式玻璃刻度槽与平缓升降液位
- **双引擎全屏动态背景（`AmbientCanvas`）**：同时内置**「哑光丝绒流体」**（二阶域扭曲慢速消光丝绸褶皱，切换场景无缝融色）与**「柔雾光晕」**（经典 3 层漂移径向模糊光场）两套引擎，支持 `关闭 / 柔和 / 沉浸` 三档浓度调节，色彩温度与呼吸节奏随当前场景音与深浅主题实时联动。
- **10 轨立体声离线声景引擎 + 8 套整卡全铺丝绸流体场景**：纯 Web Audio API 实时合成檐下雨幕、远雷低鸣、松林晚风、海岸潮汐、冬夜壁炉、午后咖啡、夜间列车、山涧溪流、深暖棕噪与心流谐振，无外部音频文件依赖；8 张场景卡采用整卡全铺丝绸极光流体渲染，并内置专注页快捷抽屉。
- **沉浸极简三段式专注舞台 + 点击唤醒（Tap-to-Wake）**：顶部一行细字状态（模式 · 阶段 · 意图）+ 中央放大光学居中表盘 + 底部单一悬浮磨砂胶囊 Dock；开始专注 2.2 秒后自动平滑隐藏外围导航与控制层，轻触屏幕 / 移动鼠标 / 按键立即唤醒，4.5 秒无操作后自动隐去。
- **三套哑光材质主题与全新纯白镂空品牌图标**：墨石 `Graphite`、素纸 `Alabaster`、松烟 `Moss`，自动同步 Android 原生状态栏配色与自适应图标（含 Android 13+ 单色主题图标）。
- **物理微声学与触觉反馈**：拨盘棘轮 / 按键轻按 / 归位轻响 + 原生 `@capacitor/haptics` 马达震动；删除记录支持 Toast 一键「撤销」。
- **三端深度自适应**：
  - **安卓手机竖屏**：极简透明悬浮顶栏 + 底部安全区 Tab Bar（软键盘弹起自动避让）、Android 15 完整 Edge-to-Edge 安全区适配、返回手势优先退出沉浸/返回主页
  - **安卓手机横屏**：左侧 Navigation Rail + 左右分栏桌面时钟模式
  - **平板电脑**：Material 3 / iPadOS Navigation Rail + 双栏混音布局
  - **电脑桌面**：顶部极简导航栏 + 弹簧滑动分段器 + 可折叠宽屏搭档栏 + 全套快捷键（`Space` / `↑↓` / `C` / `M` / `F` / `R` / `1–4` / `Esc`）
- **本地优先存储与备份**：数据保存在设备本地，支持 JSON 备份导出与校验导入恢复（兼容旧版备份）。

## 架构分层

```text
App Shell (src/app)  →  Features (src/features)  →  Domain Engine (src/domain, 零 UI 依赖)
                                ↓
             Platform Bridge (src/platform)  ·  Infrastructure (src/infrastructure)
                                ↓
                    Capacitor 7 Android (android/)
```

- 主导航（4 项）：`专注` · `声景` · `洞察` · `设置`
- 包名：`com.continuefocus.app`
- 版本：`v1.2.0` (`versionCode: 3`)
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
npm test            # Vitest 单元测试（16 项）
npm run build       # 构建 Web / PWA 生产包（dist/）
```

### Android 打包

```bash
npx cap sync android
cd android && ./gradlew assembleRelease
```

> 注：签名密钥库 `*.jks` 与 `android/keystore.properties` 已严格忽略，不包含在仓库中。

## 安装包下载

已签名的正式版 Android 安装包可通过本仓库 **Releases** 页面下载（`Continue-v1.2.0-release.apk`，附 SHA-256 校验文件）。
