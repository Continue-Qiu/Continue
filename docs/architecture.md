# Continue 系统架构设计

> 适用版本：v1.3.0（2026-12-22）
> 本文描述仓库中**实际交付**的 Web / PWA / Capacitor Android 架构，不把尚未交付的桌面或云端能力写成既成事实。

## 1. 设计目标与边界

Continue 是一款本地优先的专注计时器。架构优先保证四件事：

1. **计时结果可信**：挂起、息屏、切后台恢复后，剩余时间由墙钟时间戳重新投影，而非依赖定时器回调逐秒自减。
2. **离线能力完整**：界面、声景、提示音与统计均在设备本地完成，不依赖远程音频、账号或后端 API。
3. **领域逻辑可验证**：计时、统计和预设数据保持为纯 TypeScript，通过 Vitest 直接测试。
4. **跨端有明确接缝**：浏览器专属能力经平台桥接收口；Capacitor Android 已随仓库交付，iOS 与 Tauri 仅预留扩展边界，未包含在已发布构建中。

```mermaid
flowchart TB
    subgraph Shell["应用外壳 src/app"]
        AppShell["AppShell：导航 / 页面切换 / 沉浸"]
        Providers["AppProviders：水合 / 主题 / 生命周期"]
        Ambient["AmbientCanvas：丝绒 / 光晕背景"]
    end

    subgraph Features["业务功能 src/features"]
        Focus["focus：专注舞台 / 表盘 / 布局工坊 / 复盘"]
        Sound["soundscape：混音台 / 场景 / 微动效"]
        Insights["insights：指标 / 图表 / 热力图 / 记录"]
        Settings["settings：主题 / 参数 / 备份 / 诊断"]
    end

    subgraph Domain["领域层 src/domain（纯 TypeScript）"]
        Models["models：Focus / Soundscape / Stats"]
        Presets["constants/presets.ts"]
        TimerEngine["engine/timerEngine.ts"]
        StatsEngine["engine/statsCalculator.ts"]
    end

    subgraph Runtime["状态与运行时"]
        Stores["Zustand Stores：专注 / 声景 / 设置 / Toast"]
        Audio["infrastructure/audio：环境声 / 提示音 / 微声学"]
        Storage["infrastructure/storage：localStorage / 备份"]
        Platform["platform：设备探测 / 生命周期 / 触觉 / 通知 / 状态栏 / Wake Lock / PiP"]
    end

    Shell --> Features
    Features --> Shared["shared：液态玻璃组件 / MotionIcon / 工具"]
    Features --> Domain
    Features --> Stores
    Stores --> Audio
    Stores --> Storage
    Stores --> Platform
    Shell --> Ambient
    Ambient --> Stores
```

## 2. 目录职责

```text
src/
├── app/                  AppShell、AppProviders、AmbientCanvas、ErrorBoundary
├── domain/
│   ├── constants/        模式、标签、10 轨声道、8 套场景、主题、表盘、强调色、声学主题、Dock 目录
│   ├── engine/           timerEngine.ts、statsCalculator.ts
│   └── models/           focus.ts、soundscape.ts、stats.ts
├── features/
│   ├── focus/            专注视图、6 款表盘、模式/会话/呼吸/复盘/声景快捷抽屉、LayoutStudioSheet、useFocusStore
│   ├── soundscape/       混音台、8 张场景卡、SceneArt 丝绸流体画布、useSoundStore、丝绸色板
│   ├── insights/         7 日分布、分类占比、12 周热力图、指标卡、最近记录
│   └── settings/         偏好与数据管理、备份导入导出、运行环境诊断、useSettingsStore
├── infrastructure/
│   ├── audio/            ambientEngine（10 轨环境声）、chimePlayer（钟磬）、tactileSound（界面微声学）
│   └── storage/          localRepository、storageKeys
├── platform/             运行时探测、viewport/useDeviceProfile、haptics、notifications、statusBar、lifecycle、wakeLock、pip、mediaSession
├── shared/               GlassCard、Button、Sheet、SegmentedControl、ToastHost、MotionIcon、time/cn 工具
└── styles/               Design Tokens、主题、玻璃材质、动效、响应式与减少动态效果规则
```

## 3. 核心领域

### 3.1 墙钟驱动的计时状态机

`src/domain/engine/timerEngine.ts` 不依赖 React、DOM 或存储。

- `TimerSnapshot` 保存模式、阶段、状态、总时长、当前段起始时间戳、目标结束时间戳、已累计有效时长与长休周期计数。
- `computeTimerView(snapshot, nowMs)` 是纯函数投影：倒计时模式用目标结束时间与当前墙钟计算剩余量；心流正计时用累计时长加当前运行段的时间差。
- `startTimer / pauseTimer / resumeTimer / resetTimer / skipPhase / adjustIdleDuration` 等转换函数负责状态迁移；暂停时把已运行时间结算进 `accumulatedMs`，恢复时开启新的时间戳区间。
- 完成一轮专注后先生成 `PendingSessionReview`，用户保存评分与备注后写入 `FocusSession`，可选择是否立即开始下一休息阶段。
- `useTimerTicker` 在界面层按帧/秒做视图刷新并驱动生命周期校准，但**不把定时器回调当作时间的真相来源**。

### 3.2 统计与热力图

`src/domain/engine/statsCalculator.ts` 将专注记录按本地日期聚合：

- 今日分钟与会话数、近 7 日序列和合计、总会话与总分钟、平均投入度、当前/最长连续天数、分类占比。
- 热力图生成最近 **84 天（12 周）** 的 `heatmapCells`，每格包含日期、分钟、会话数、强度等级 0–4。
- 页面标签、图表和测试必须与实际窗口一致；`InsightsView` 使用 `heatmapCells` 和 `onInspect` 绑定 `FocusHeatmap`。

### 3.3 版本化本地存储与备份

- 存储键统一为 `continue.v1.*`：`timer / sessions / settings / sound / ui`，`SCHEMA_VERSION = 1`。
- `readStorage` / `writeStorage` 使用 `try/catch` 容错，隐私模式或配额不足不会导致界面白屏。
- 导出的 JSON 备份包含 `schemaVersion`、`exportedAt`、`sessions`、`settings`、`sound`；导入时解析核心结构、水合设置与声景状态，并容忍旧版记录中已废弃的可选字段。
- 恢复设置时对枚举、数值范围、Dock 列表与强调色做校验或夹紧，避免异常备份把界面置于无效状态。
- 清除重置会清空命名空间内的本地键，并恢复专注、设置和声景 store 默认值。

## 4. 声学架构

### 4.1 10 轨实时合成环境声

`AmbientAudioEngine` 基于 Web Audio API 在本地合成下列声道，不包含任何外部音频素材：

| 声道 | 声音设计 |
| :--- | :--- |
| `rain` 檐下雨幕 | 双路粉噪、雨滴粒子与线性/带通滤波 |
| `thunder` 远雷低鸣 | 低频隆隆包络与随机远雷起伏 |
| `forest` 松林晚风 | 左右声道异步扫频风声 |
| `ocean` 海岸潮汐 | 非对称涨退海浪、碎浪白沫扫频 |
| `fireplace` 炉火围炉 | 炉膛暖底与随机木柴噼啪脉冲 |
| `cafe` 午后咖啡 | 柔和人声暖底、偶发杯碟碰撞瞬态 |
| `train` 夜间列车 | 双拍铁轨节奏与窗外风噪 |
| `stream` 山涧溪流 | 双路流动带通与水滴/气泡上扬谐振 |
| `brownNoise` 深度暖噪 | 棕噪屏蔽外界人声 |
| `binaural` 心流谐振 | 双耳微差节拍与 Alpha 泛音 |

- 图结构：声道增益 → 主总线（低架均衡、空气感低通、动态压缩）→ 输出；带空间感的声道另经发送增益到程序化立体声 `ConvolverNode` 脉冲响应混响后汇入主总线。
- 参数变化使用平滑时间常数或增益斜坡，避免拖动滑块产生爆音。
- 8 套 `SOUND_PRESETS` 复用同一组声道；「纯粹静音」用于保留背景氛围而不输出声音，场景卡由独立画布或同一套丝绸算法渲染。

### 4.2 提示音与界面微声学

- `chimePlayer` 提供专注阶段提示音；`tactileSound` 负责按钮、拨盘、归位等界面微声学，均由 Web Audio 合成。
- 3 套 `SOUND_PROFILES`：液态琉璃 `crystal`、精密机械 `mechanical`、木鱼颂钵 `zen`，可在设置页试听。
- 音效开关、提示音开关与主题配置保存在本地；环境声输出状态是运行时状态，不跨启动自动播放，以尊重浏览器自动播放策略。

## 5. 界面与视觉系统

### 5.1 专注舞台与响应式

- `AppShell` 负责四页导航、按设备决定或由用户强制指定导航位置、浏览器历史回退与 Capacitor 原生返回键。
- `useDeviceProfile` / `viewport` 识别桌面、平板、手机横竖屏，并考虑软键盘弹起。
- 专注界面显示状态细条、居中的表盘、主按钮与快捷 Dock；专注运行后 HUD 自动淡出，指针/触摸/键盘唤醒，桌面 `F` 或 `Esc` 可切换/退出纯粹沉浸。触摸端在沉浸中点击画面会恢复控件。
- 导航淡出或隐藏时不可再作为点击目标；触摸 Web/PWA 的沉浸退出不依赖键盘快捷键。

### 5.2 主题与材质

- 三套主题：墨石 `obsidian`（默认）、素纸 `paper`、松烟 `forest`，由 CSS Custom Properties 驱动，并同步 PWA `theme-color` 与 Android 状态栏文字明暗。
- 通用 `Sheet` 抽屉通过 React Portal 挂载到 `document.body`，位于导航等应用界面层之上，避免移动端底部胶囊遮挡抽屉操作或关闭按钮。
- 液态玻璃令牌包含玻璃底色 `--glass-opacity`、模糊半径 `--glass-blur`、方向性高光边与阴影；布局工坊提供预设与滑杆，用户偏好持久化并包含于备份。
- 强调色支持跟随主题或六款预设；深色/浅色主题各有对应色值。
- 版式采用移动安全区、`100dvh`/动态视口、触控最小目标、等宽数字 `tabular-nums`。系统 `prefers-reduced-motion` 下降低非必要动效。

### 5.3 布局工坊

`LayoutStudioSheet` 是设置面板而非独立路由，修改实时写入 `useSettingsStore`：

- 导航位置：自适应、底胶囊、左悬浮、顶浮岛。
- 专注舞台：居中极简、分栏液态玻璃仪表盘；表盘缩放 75%–125%。
- 显隐开关：顶部状态细线、±5 分钟调时键、底部控制胶囊。
- Dock 编排：目录含声景、表盘、呼吸、专注设定、布局工坊、纯粹沉浸、悬浮小窗 7 种；空闲态的专注 Dock 应用用户的选择与顺序，运行态改用必要计时操作（暂停/继续、重置、跳过等），保证计时控制稳定可达。
- 玻璃质感：高透水晶、均衡液态、深邃磨砂预设及通透度/模糊半径细调；强调色选择。

## 6. 平台桥接

| 能力 | Web / PWA | Capacitor Android |
| :--- | :--- | :--- |
| 运行时探测 | 浏览器能力检测、PWA 判断 | `@capacitor/core` 判断原生宿主 |
| 触觉反馈 | `navigator.vibrate`，不支持时静默降级 | `@capacitor/haptics` 的 impact / notification |
| 阶段通知 | Notification API（需权限） | `@capacitor/local-notifications` 本地调度 |
| 状态栏 | CSS 安全区 | `@capacitor/status-bar` 透明叠加与明暗样式 |
| 生命周期/返回键 | `visibilitychange`、`focus`、`popstate` | `@capacitor/app` 的 `appStateChange` 与返回键监听 |
| 屏幕常亮 | Screen Wake Lock API，能力不足时降级 | 当前同样使用 Web API，不额外声明独立常亮插件 |
| 悬浮计时窗 | Document Picture-in-Picture（支持的桌面 Chromium） | 原生悬浮窗不在当前版本范围 |
| 媒体控制 | Media Session API（支持时） | WebView 可用时使用 |

Capacitor 配置位于 `capacitor.config.ts`：`appId: com.continuefocus.app`、`appName: Continue`、`webDir: dist`、`androidScheme: https`。Android 构建参数位于 `android/variables.gradle` 与 `android/app/build.gradle`：`minSdk 23`、`compileSdk / targetSdk 35`、v1.3.0 的 `versionCode 5`。

## 7. 质量保证

| 检查 | 命令 | 覆盖 |
| :--- | :--- | :--- |
| 严格类型检查 | `npm run typecheck` | 直接加载 `tsconfig.app.json`，包含 `src`、`tests` 与构建配置；避免根引用配置未检查源码 |
| 静态检查 | `npm run lint` | TypeScript / React Hooks 规则；忽略 `dist` 与 Android 生成目录、构建资产 |
| 单元测试 | `npm test` | 计时状态机 5、统计 2、表盘 2、视口 4、声景 3、定制与备份校验 5，共 21 项 |
| 生产构建 | `npm run build` | Vite + PWA Service Worker，输出 `dist/` |
| 发布物核验 | Android 工具链 | `aapt2` 核对包名/版本，`apksigner` 验证签名，重建哈希与 SHA-256 文件 |

自动化测试覆盖领域规则与设置 store；真实界面的分辨率、导航、布局工坊、声景、洞察与设置切换作为发布前浏览器冒烟验证执行。真机马达、锁屏通知、不同厂商 WebView 音频听感仍需在目标设备上人工验收。

## 8. 已知实现边界与后续方向

- **未交付目标**：当前发布 Web、PWA、Android 正式签名 APK；iOS 需 macOS 工程流程，Tauri 桌面封装尚未建立工程，二者不在 v1.3.0 安装包内。
- **同步能力**：无账号、云同步、遥测或后端依赖；若未来引入同步，应在存储仓储之外增加可选适配层，不改变本地优先的数据归属。
- **原生常亮**：Android 当前复用 Web Wake Lock，不保证所有 WebView/厂商省电策略下与专用原生常亮插件等效。
- **纸白主题的部分材质**：通透度变量在不同表面覆盖的完整联动属于持续打磨项；选择预设、强调色、布局与深色主题主要效果不受影响。
- **测试范围**：领域单测与浏览器冒烟不能替代真机交互、音频听感和系统权限矩阵测试；发布说明不应把自动化结果描述为真机验收。
