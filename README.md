<div align="center">
  <img src="public/icons/icon-192.png" alt="Continue 应用图标" width="104" height="104" />

# Continue · 专注

**把注意力，留给真正重要的事。**

一款 Local-first（本地优先）、精密克制的跨端专注计时器。滴答不漂移，声景在本地实时合成，记录只留在你的设备里。

[![GitHub Release](https://img.shields.io/github/v/release/Continue-Qiu/Continue?style=flat-square&label=Release&color=E55B34)](https://github.com/Continue-Qiu/Continue/releases/latest)
[![CI](https://github.com/Continue-Qiu/Continue/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Continue-Qiu/Continue/actions/workflows/ci.yml)
![Platform](https://img.shields.io/badge/Platform-Web%20%7C%20PWA%20%7C%20Android-2E9A78?style=flat-square)
![Local-first](https://img.shields.io/badge/Privacy-Local--first-5B7FA3?style=flat-square)

[**下载 Android 正式版**](https://github.com/Continue-Qiu/Continue/releases/latest) · [快速开始](#快速开始) · [项目报告](docs/server-and-project-research-report.md) · [架构设计](docs/architecture.md)

</div>

<p align="center">
  <img src="docs/screenshots/focus-desktop.webp" alt="Continue 桌面端专注界面：默认待机巨幕、墨石主题与柔雾光晕流动背景" width="100%" />
</p>

<p align="center"><sub>桌面端 · 墨石主题 · 默认待机巨幕与柔雾光晕流动背景 —— 来自 v1.6.0 生产构建的真实渲染</sub></p>

## 为什么是 Continue

专注工具很容易变成另一块需要管理的待办清单。Continue 选择反过来做：**把复杂留在背后，把安静的界面留给当下。**

- **可信的时间**：以墙钟时间戳而非逐秒累加驱动计时，切后台、息屏或挂起后恢复，剩余时间仍然准确。
- **不被打断的空间**：7 款精密与巨幕表盘、10 轨实时合成的空间声景、流动效果与实景视频两类背景、三套哑光材质主题。
- **可重组的工作室**：导航位置、舞台构图、表盘大小、Dock 按钮、玻璃质感与强调色都可以按自己的方式布置。
- **只属于你的数据**：无需账号、没有遥测 SDK、音频不依赖远程素材，专注记录保存在设备本地，并支持 JSON 备份与恢复。

## 功能亮点

### 时间，跟随你的节奏

- **4 种计时模式**：经典番茄（25 + 5 分钟）、深度工作（50 + 10 分钟）、不限时长的心流正计时，以及自定义时长与周期。
- **7 款钟表样式**：精密刻度 `Chrono`、机械翻页 `Split-Flap`、指针时间盘 `Bauhaus`、极简巨幕 `Editorial`、点阵仪表 `Matrix`、刻度容器 `Vessel`、待机巨幕 `StandBy`；**待机巨幕现为默认表盘**，旧版默认会一次性平滑迁移，手动选择的其他表盘保持不变。
- **待机巨幕数字定制**：可在设置中单独选择圆润、纤薄、衬线或等宽数字，并从随主题、暖瓷、琥珀金、珊瑚橘、澄空蓝、青瓷绿、雾紫或自定义取色器中选择颜色；提供实时预览，所有表盘运行时的冒号保持稳定不闪烁。
- **有始有终的反馈**：完成专注后进行投入度评分与简短复盘，洞察页按日、周、分类和连续天数汇总；删除记录支持一键撤销。
- **键盘友好**：`Space` 开始/暂停，`↑` `↓` 调时，`C` 切换表盘，`M` 切换静音，`F` 进入沉浸，`R` 重置，`Esc` 退出。

### 空间，让注意力沉下来

- **10 轨 Web Audio 实时合成声景**：檐下雨幕、远雷低鸣、松林晚风、海岸潮汐、炉火围炉、午后咖啡、夜间列车、山涧溪流、深度暖噪与心流谐振，可自由混音。
- **8 套场景预设**：雨夜书房、冬夜壁炉、松林晨雾、深海潮汐、午后咖啡馆、午夜列车、星轨心流、纯粹静音；每套场景有自己的丝绸色板、节奏与声场配比。
- **专注声景轮盘**：在专注页打开轮盘，滑动浏览并确认场景。切换时原声先淡出，背景模糊换景，新声与画面再一起渐显。声景页选择场景也会同步专注背景；手动混音保留最近选中的场景画面。
- **空间声学与微交互**：程序化卷积混响、三维声像、多模态物理合成瞬态；内置「液态琉璃 / 精密机械 / 木鱼颂钵」3 套界面微声学与阶段钟磬主题。
- **流动背景与实景视频双来源**：流动效果保留「柔雾光晕」与纯 CSS GPU 合成的「纯色流（mono-flow）」，加强流动幅度、亮度与默认速度；也可切换为与当前声景匹配的实景视频，八套场景各有独立的本地 1080p 高码率静音短片，涵盖雾中森林公路、暖光复古咖啡馆与夜间列车。支持关闭 / 柔和 / 沉浸三档与减少动态效果降级。
- **背景流速**：设置中统一调节 `0.5×–2.0×`，同时控制流动动画与视频播放速度；数字显示稳定不闪烁。

### 一间可以重新布置的专注工作室

在设置里可以选择 **极简 / 待机巨幕 / 默认 / 自定义**：极简保留必要计时操作，待机巨幕一键启用纯色流动背景与 StandBy 超大数字时钟，默认恢复标准布局，自定义可保留自己的布局。界面还可切换多套本地字体，不依赖在线字体服务。**界面与布局工坊（Layout Studio）** 支持以下细调：

| 可调项 | 可选范围 |
| :--- | :--- |
| 导航栏位置 | 自适应 / 底部悬浮胶囊 / 左侧导航轨 / 顶部浮岛 |
| 专注舞台构图 | 居中极简 / 分栏液态玻璃仪表盘 |
| 表盘缩放 | 75% – 125% 无级调节 |
| 界面元素显隐 | 顶部状态细线、±5 分钟调时键、底部控制胶囊 |
| 空闲态专注 Dock | 7 种功能入口可自由增减与左右调序，一键恢复默认；计时运行后自动切换为必要的计时控制 |
| 液态玻璃质感 | 高透水晶 / 均衡液态 / 深邃磨砂，另可细调通透度与模糊半径 |
| 强调色 | 随主题，或朱砂、海盐青、松石绿、极光紫、琥珀金、暮云粉 |
| 主题 | 墨石 Graphite / 素纸 Alabaster / 松烟 Moss |

这些偏好与专注记录一起保存在本地，并包含在 JSON 备份中。

### 为每一种屏幕认真适配

- **手机竖屏、平板竖屏**：悬浮液态玻璃底部胶囊导航、安全区避让、触控与触感反馈。
- **手机横屏、平板横屏**：左侧导航轨与更宽阔的分栏舞台。
- **桌面浏览器**：顶部浮岛导航、键盘快捷键、可选的画中画迷你计时窗。

## 界面预览

| 界面与布局工坊 | 声景与氛围 |
| :---: | :---: |
| <img src="docs/screenshots/layout-studio.webp" alt="界面与布局工坊，实时调节导航、舞台、玻璃质感与强调色" width="100%" /> | <img src="docs/screenshots/soundscape-desktop.webp" alt="声景与氛围页面，内置 10 轨混音与八套沉浸场景卡" width="100%" /> |
| 实时调整导航、舞台构图、玻璃材质与强调色 | 10 轨混音台与八套沉浸声景 |

<p align="center">
  <img src="docs/screenshots/focus-video.webp" alt="待机巨幕叠加雨夜书房对应的实景视频背景：雨滴滑落的玻璃窗" width="100%" />
</p>

<p align="center"><sub>实景视频背景 · 雨夜书房对应雨窗片段（设置中可随时切回流动效果）</sub></p>

<p align="center">
  <img src="docs/screenshots/insights-demo.webp" alt="洞察页面：四张指标卡、7 日分布、分类占比、12 周专注热力图与最近记录" width="88%" />
</p>

<p align="center"><sub>洞察 · 图表与内置 14 天演示数据；真实个人记录只保存在本地</sub></p>

<p align="center">
  <img src="docs/screenshots/focus-mobile.webp" alt="Continue 手机竖屏界面，底部为悬浮液态玻璃导航胶囊" width="270" />
</p>

<p align="center"><sub>手机竖屏 · 悬浮胶囊导航与专注 Dock</sub></p>

> 以上截图均来自本项目实际运行的生产构建；洞察页使用应用内置的「载入 14 天示例数据」功能，不代表任何真实用户数据。

## 下载与安装

### Android

前往 GitHub 的 [**Releases**](https://github.com/Continue-Qiu/Continue/releases/latest) 下载最新正式版：

- 安装包：`Continue-v<版本号>-release.apk`
- 校验文件：`Continue-v<版本号>-release.sha256.txt`

在 Windows 上可以使用以下命令核对下载文件的 SHA-256：

```powershell
Get-FileHash .\Continue-v1.6.0-release.apk -Algorithm SHA256
```

也可以打开同目录下的 `.sha256.txt` 对照校验值。**安装新版本前建议先在「设置 → 数据与备份」导出 JSON 备份。**

- 包名：`com.continuefocus.app`
- Android 要求：API 23（Android 6.0）及以上；目标 SDK 35（Android 15）
- 签名状态：正式发布 APK 使用项目发布密钥签名，并随 Release 提供校验文件

### Web / PWA

本项目是标准的 Vite 静态站点，可部署到任意支持 HTTPS 的静态托管服务。PWA 离线缓存、屏幕常亮、系统通知等能力需要 **HTTPS 或 localhost** 环境。仓库当前不附带公开演示站点，本地运行方式见下一节，Nginx 配置模板见 [部署指南](docs/app-packaging-guide.md)。

## 快速开始

**环境要求**：Node.js 22（已验证版本 22.23.4）与 npm；如需构建 Android 安装包，还需要 JDK 21 与 Android SDK 35。

```bash
git clone https://github.com/Continue-Qiu/Continue.git
cd Continue
npm ci

# 启动本地开发服务器
npm run dev

# 构建 Web / PWA 生产包（输出到 dist/）
npm run build
npm run preview
```

### 工程校验

| 命令 | 作用 |
| :--- | :--- |
| `npm run typecheck` | 对 `tsconfig.app.json` 执行严格的 TypeScript 检查 |
| `npm run lint` | ESLint 9 + TypeScript + React Hooks 规则，忽略构建生成物 |
| `npm test` | Vitest 单元测试：计时状态机、统计、表盘预设、声景、视口与定制能力 |
| `npm run build` | 生成 Web / PWA 生产资源与 Service Worker |

历史发布的工程验证见 [v1.3.0 项目报告](docs/server-and-project-research-report.md)；当前版本功能与验证记录见 [v1.6.3 发布说明](releases/RELEASE_NOTES_v1.6.3.md)。

### 构建 Android 签名包

```powershell
npm run build
npx cap sync android
cd android
.\gradlew.bat assembleRelease
```

签名配置从 `android/keystore.properties` 读取，密钥库、密码与本地属性文件已加入忽略规则，不会进入版本库。完整步骤、签名约定与排障说明见 [部署与跨端 App 封装指南](docs/app-packaging-guide.md)。

## 技术架构

```mermaid
flowchart LR
    UI["App Shell 与 Features<br/>React 19 · Tailwind CSS 4"] --> DOMAIN["Domain<br/>纯 TypeScript 领域模型与引擎"]
    UI --> STORE["Zustand Stores<br/>专注 · 声景 · 设置 · 通知"]
    STORE --> INFRA["Infrastructure<br/>本地存储 · Web Audio"]
    STORE --> PLATFORM["Platform Bridge<br/>Web / Capacitor 适配"]
    DOMAIN --> UI
    INFRA --> UI
    PLATFORM --> UI
    UI --> SHELL["Web / PWA / Capacitor 7 Android"]
```

- **领域层与界面解耦**：计时状态机、统计聚合、预设数据均为纯 TypeScript，可直接由 Vitest 验证。
- **墙钟驱动零漂移**：持久化关键时间戳，通过纯函数投影剩余时间；后台节流与挂起恢复不依赖 `setInterval` 累加。
- **纯前端实时声学**：Web Audio 合成 10 轨立体声、程序化脉冲响应卷积混响与界面微声学，离线可用。
- **平台桥接**：原生端通过 Capacitor 接入触觉、状态栏、本地通知与应用生命周期；Web 端自动降级为浏览器能力。
- **本地优先存储**：版本化 `continue.v1.*` 键值、容错读写、JSON 备份导入导出。

<details>
<summary><strong>展开查看项目结构</strong></summary>

```text
Continue/
├── src/
│   ├── app/                  # AppShell、AppProviders、AmbientCanvas、ErrorBoundary
│   ├── domain/               # 模型、预设、timerEngine、statsCalculator（无 UI 依赖）
│   ├── features/
│   │   ├── focus/            # 专注舞台、布局工坊、7 款表盘、呼吸、会话复盘
│   │   ├── soundscape/       # 混音台、8 套场景、丝绸极光画布
│   │   ├── insights/         # 指标卡、7 日分布、分类占比、12 周热力图
│   │   └── settings/         # 主题、偏好、备份、诊断与布局设置
│   ├── infrastructure/       # 本地存储、Web Audio 引擎
│   ├── platform/             # 运行时探测、设备形态与 Capacitor/Web 桥接
│   ├── shared/               # 液态玻璃组件、MotionIcon、Toast、工具函数
│   └── styles/               # 设计令牌、材质、动效与响应式样式
├── android/                  # Capacitor 7 原生 Android 工程
├── docs/                     # 项目报告、架构设计、部署指南、展示截图
├── releases/                 # 版本说明（APK 与哈希文件只作为 Release 附件）
├── public/                   # 品牌图标、PWA 资源与八段 1080p 实景视频
├── tests/                    # Vitest 单元测试
└── deploy/                   # Nginx 配置模板
```

</details>

## 文档与版本记录

- [**项目报告（v1.3.0 基线）**](docs/server-and-project-research-report.md)：产品定位、关键决策、工程验证、发布物与后续方向。
- [**系统架构设计**](docs/architecture.md)：分层边界、计时与统计引擎、声学架构、平台桥接与视觉规范。
- [**部署与跨端 App 封装指南**](docs/app-packaging-guide.md)：Web/PWA 部署、Android 签名构建、发布检查与后续打包路径。
- [**v1.3.0 发布说明**](releases/RELEASE_NOTES_v1.3.0.md)：液态玻璃、布局工坊、空间声学与稳定性修复。
- [**v1.4.0 发布说明**](releases/RELEASE_NOTES_v1.4.0.md)：场景轮盘、音画过渡、体验预设与设置整理。
- [**实景视频来源与许可**](docs/video-credits.md)：八段 1080p 背景短片的 Mixkit / Pexels 原始来源、作者、许可与高码率处理记录。
- [**v1.5.0 发布说明**](releases/RELEASE_NOTES_v1.5.0.md)：纯色同系慢流背景引擎、iOS StandBy 风格待机巨幕表盘与一键待机体验预设。
- [**v1.5.1 发布说明**](releases/RELEASE_NOTES_v1.5.1.md)：默认哑光材质、全局字体与导航修复、专注纯时无字。
- [**v1.6.0 发布说明**](releases/RELEASE_NOTES_v1.6.0.md)：默认待机巨幕、数字定制、背景提速与实景视频重制。
- [**v1.6.1 发布说明**](releases/RELEASE_NOTES_v1.6.1.md)：设置关于自动拉起安装最新版、专注主页无进度条与圆点、无操作自动吸附与防视觉疲劳优化。
- [**v1.6.2 发布说明**](releases/RELEASE_NOTES_v1.6.2.md)：声景流光 1:1 同步主页、版本检测防重复下载、移除冗余副导航栏与横屏时间放大。
- [**v1.6.3 发布说明**](releases/RELEASE_NOTES_v1.6.3.md)：移除专注主页第二条胶囊栏实现全端单导航，时间数字按黄金矩形比例疏朗分布。
- [**v1.6.4 发布说明**](releases/RELEASE_NOTES_v1.6.4.md)：全表盘时钟数字大小可自定义（65%–145% + 5 档预设），全端统一页面栅格与专业化布局重构。
- [**v1.7.0 发布说明**](releases/RELEASE_NOTES_v1.7.0.md)：Android APK 瘦身（实景视频按需远端离线缓存）、锁屏/通知栏实时倒计时与桌面小组件、可选专注护栏与 WebDAV 无账号跨端同步。
- [**v1.7.1 发布说明**](releases/RELEASE_NOTES_v1.7.1.md)：修复时钟数字大小调节未居中问题、默认专注模式改为正向开始、设置页专业级重构、关于更新新增实时进度条与后台更新。
- [**v1.7.2 发布说明**](releases/RELEASE_NOTES_v1.7.2.md)：移除侧边与顶部导航栏，全端（手机横竖屏、平板横竖屏及桌面）统一合并为单一底部悬浮胶囊导航。
- [**v1.7.3 发布说明**](releases/RELEASE_NOTES_v1.7.3.md)：专注时间 60 秒后转「时:分」防跳秒干扰、iOS 液态流体胶囊导航栏重绘与差异化点击回馈、修复 Android 覆盖安装并新增本机双层持久化保险库防数据丢失。
- [**v1.7.4 发布说明**](releases/RELEASE_NOTES_v1.7.4.md)：取消专注开始/暂停按钮改为点击全屏任意位置即刻启停，新增适配三套主题的「水滴落湖」多层同心涟漪与水滴微音；修复实测柱图重叠、更新说明排版与钟表抽屉裁切；升级 Android 原生窗口常亮、双系统栏明暗适配与返回键抽屉栈。
- [全部历史版本](https://github.com/Continue-Qiu/Continue/releases)：每个版本的 Release 附件与更新记录。

### 版本路线

| 版本 | 主题 |
| :--- | :--- |
| v1.0.0 | Web / PWA / Android 首个正式版本 |
| v1.1.0 | 沉浸氛围、10 轨声景、点击唤醒 HUD、Android 15 适配 |
| v1.2.0 | 丝绸极光场景卡、双动态背景引擎、极简专注 Dock |
| v1.2.1 | 手机与平板竖屏的悬浮玻璃底部胶囊导航 |
| v1.3.0 | 全局液态玻璃、布局工坊、空间声学重制、图标物理动效与洞察页修复 |
| v1.4.0 | 场景联动、专注声景轮盘、极简/默认/自定义、字体与关于 |
| v1.5.0 | 纯色流动背景引擎（mono-flow）、iOS StandBy 超大数字表盘与待机巨幕体验预设 |
| v1.5.1 | 默认哑光材质、全局字体与导航修复、专注纯时无字 |
| v1.6.0 | 待机巨幕设为默认、数字样式与颜色定制、背景流动加强、移除丝绒、八段 1080p 实景视频与背景流速 |
| v1.6.1 | 设置关于自动拉起最新版安装、专注主页无进度条与圆点、无操作自动吸附与防视觉疲劳优化 |
| v1.6.2 | 声景流光 1:1 同步专注主页、关于版本防重复下载、移除冗余副导航与横屏大字放大 |
| v1.6.3 | 专注主页单导航极简控制、时间数字按黄金矩形比例疏朗排版 |
| v1.6.4 | 全表盘时钟数字大小自由定制、全应用栅格与视觉重心专业级布局重构 |
| v1.7.0 | APK 瘦身（视频按需缓存）、Android 锁屏倒计时与桌面微件、专注护栏与 WebDAV 无账号同步 |
| v1.7.1 | 修复全表盘数字缩放居中、默认正向计时起步、设置页专业重构、版本更新进度条与后台更新 |
| v1.7.2 | 移除侧边与顶部导航栏，全端统一合并为单一底部悬浮胶囊导航 |
| v1.7.3 | 60 秒切换「时:分」防疲劳显示、iOS 液态流体胶囊导航重绘、修复覆盖安装与本机双层持久化防丢数据 |
| **v1.7.4** | **专注页取消启停按钮改为全屏点击启停与三套主题「水滴落湖」多层涟漪、实测 UI/性能修复及 Android 原生常亮/双系统栏/返回键栈升级** |

> 当前交付范围为 Web、PWA 与 Android。架构为 iOS / Tauri 桌面封装预留了边界，但这两个目标尚未包含在本仓库的已发布构建中；云端同步同样不属于当前版本功能。

## 参与和反馈

- 遇到问题或有功能建议，欢迎提交 [GitHub Issue](https://github.com/Continue-Qiu/Continue/issues)。
- 提交代码前请运行 `npm run typecheck`、`npm run lint`、`npm test` 与 `npm run build`，并在说明中附上用户可见的变化或验证方式。
- 请勿提交签名密钥、`android/keystore.properties`、个人专注记录或包含真实账户信息的备份文件。

<div align="center">
  <sub>Continue · 专注 —— 留一段完整的时间，给真正重要的事。</sub>
</div>
