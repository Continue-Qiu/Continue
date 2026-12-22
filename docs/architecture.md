# Continue 系统架构设计文档

本文档定义 **Continue** 的分层架构、关键数据流、核心算法与跨端封装接口契约，确保代码从 Web / PWA 平滑演进为 Capacitor 移动 App 与 Tauri 桌面 App。

---

## 一、整体分层架构

采用 **Feature-first + Domain/Platform 分层** 架构，严格遵守单向依赖原则：**UI 依赖 Store 与 Domain，Domain 零框架/DOM 依赖，Platform 隔离所有宿主 API 差异**。

```mermaid
flowchart TB
    subgraph Shell["App Shell 层 (src/app)"]
        AppProviders["AppProviders (Theme / Lifecycle / ErrorBoundary)"]
        AppShell["AppShell (Desktop Sidebar / Mobile TabBar / Zen Mode)"]
    end

    subgraph Features["业务特性层 (src/features)"]
        Focus["focus (计时主界面 / 呼吸 / 复盘)"]
        Sound["soundscape (6轨混音台 / 场景预设)"]
        Tasks["tasks (专注清单 / 标签筛选)"]
        Insights["insights (7日趋势 / 12周热力图)"]
        Settings["settings (主题 / 参数 / 备份 / 诊断)"]
    end

    subgraph Shared["通用共享层 (src/shared)"]
        Components["GlassCard / Button / Sheet / ToastHost"]
        Utils["time.ts / cn.ts"]
    end

    subgraph Domain["纯领域层 (src/domain) - 零 UI / DOM 依赖"]
        Models["models (Focus / Task / Sound / Stats)"]
        Presets["constants/presets.ts"]
        TimerEngine["engine/timerEngine.ts (零漂移状态机)"]
        StatsCalc["engine/statsCalculator.ts (统计引擎)"]
    end

    subgraph Platform["平台桥接层 (src/platform) - Adapter Pattern"]
        Detector["detector (web / pwa / capacitor / tauri)"]
        Notify["notifications & title sync"]
        Haptics["haptics (vibrate -> Capacitor)"]
        WakeLock["wakeLock (Screen Wake Lock)"]
        Lifecycle["lifecycle (visibilitychange)"]
        PiP["pip (Document Picture-in-Picture)"]
    end

    subgraph Infra["基础设施层 (src/infrastructure)"]
        Audio["audio (AmbientEngine / ChimePlayer)"]
        Storage["storage (localRepository / Schema v1)"]
    end

    Shell --> Features
    Features --> Shared
    Features --> Domain
    Features --> Platform
    Features --> Infra
    Platform -.后续原生替换.-> Native["Capacitor / Tauri 插件"]
    Storage -.未来云同步.-> CloudAPI["Sync API (Optional)"]
```

---

## 二、目录结构职责

```text
d:\Continue（专注）\
├── deploy/nginx/continue.conf   # 腾讯云宝塔 Nginx 生产配置模板
├── docs/                        # 调研报告、架构文档、封装指南
├── public/                      # 静态图标与 PWA 资源
├── tests/                       # Vitest 纯领域层单元测试
├── capacitor.config.ts          # Capacitor 原生封装预置配置
├── vite.config.ts               # Vite + Tailwind v4 + PWA 配置
└── src/
    ├── app/                     # 应用壳层、全局 Provider、ErrorBoundary
    ├── domain/                  # 纯 TS 领域模型、预设常量、状态机与统计算法
    │   ├── constants/
    │   ├── engine/
    │   └── models/
    ├── features/                # 按业务领域高内聚组织
    │   ├── focus/
    │   ├── soundscape/
    │   ├── tasks/
    │   ├── insights/
    │   └── settings/
    ├── infrastructure/          # 浏览器/外部能力实现
    │   ├── audio/               # 纯 Web Audio 合成声景与提示音
    │   └── storage/             # 版本化本地仓储、备份导出与导入校验
    ├── platform/                # 平台能力抽象与探测门面（App 封装的关键接缝）
    ├── shared/                  # 通用基础组件与时间/样式工具
    └── styles/                  # Design Token 与多主题 CSS 变量
```

---

## 三、核心技术设计

### 3.1 零漂移计时状态机（`src/domain/engine/timerEngine.ts`）

传统 `setInterval(() => setSec(s => s - 1), 1000)` 在浏览器标签页节流、手机锁屏、WebView 挂起时会产生严重漂移。

**Continue 的解法**：仅持久化关键时间戳，界面每秒仅做“当前墙钟与目标时间”的纯函数投影。

- **核心快照结构 `TimerSnapshot`**：
  - `mode`: `'pomodoro' | 'deep' | 'flow' | 'custom'`
  - `phase`: `'focus' | 'shortBreak' | 'longBreak'`
  - `status`: `'idle' | 'running' | 'paused' | 'completed'`
  - `durationMs`: 倒计时总时长（`flow` 模式为 `0`）
  - `startedAtMs`: 当前运行段开始的墙钟时间戳（`Date.now()`）
  - `targetEndAtMs`: 倒计时预期结束的墙钟时间戳
  - `accumulatedMs`: 暂停前已累计的真实专注时长
  - `completedFocusInCycle`: 当前长休周期内已完成的专注轮次

- **纯函数投影 `computeTimerView(snapshot, nowMs)`**：
  - 倒计时模式：`remainingMs = Math.max(0, targetEndAtMs - nowMs)`，`elapsedMs = durationMs - remainingMs`，`isFinished = status === 'running' && nowMs >= targetEndAtMs`。
  - 心流正计时模式：`elapsedMs = accumulatedMs + (nowMs - startedAtMs)`，`isFinished = false`（由用户主动结束结算）。
- **抗挂起恢复**：`platform.lifecycle` 监听 `visibilitychange` 与 `focus`，一旦用户切回前台立即执行一次时间戳校准；即便挂起 15 分钟，恢复瞬间精准显示剩余时间或自动结算完成。

### 3.2 纯 Web Audio 程序化声景引擎（`src/infrastructure/audio/ambientEngine.ts`）

为保证 PWA 离线可用、App 安装包极致轻量且零版权风险，6 轨自然声景全部通过 Web Audio API 实时合成：

| 轨道 | 合成策略 |
| :--- | :--- |
| `rain`（雨夜） | Pink Noise 循环缓冲 + 高通/带通滤波 + 缓慢振幅调制模拟雨滴层次 |
| `wind`（林风） | Pink Noise + 低通共振滤波器 + 慢速正弦 LFO 扫描截止频率 |
| `ocean`（海浪） | Brown Noise + 极低频（~0.11 Hz）LFO 驱动增益与滤波起伏 |
| `brownNoise`（暖噪） | 深度积分 Brown Noise + 柔和低通滤波，屏蔽人声干扰 |
| `fireplace`（壁炉） | 低频暖底噪 + 随机稀疏脉冲粒子（带通 1.8k~4kHz）模拟柴火爆裂 |
| `binaural`（双耳） | 左声道 200Hz / 右声道 210Hz 正弦波微差（10Hz Alpha 波辅助进入专注） |

所有音量调节均使用 `gain.setTargetAtTime(target, currentTime, 0.08)` 平滑过渡，杜绝滑块拖动时的爆音（Click/Pop）。

### 3.3 版本化本地存储与未来云同步契约

- 所有存储键统一使用命名空间与版本号前缀：`continue.v1.*`。
- 读写经过 `try/catch` 安全包装，在隐身模式、配额满或 JSON 损坏场景下不会导致白屏崩溃。
- 支持一键导出完整 JSON 备份包（含 `schemaVersion`、`exportedAt`、`sessions`、`tasks`、`settings`、`sound`），并支持校验导入与数据重置。
- **未来云同步接口预留**：所有变更实体均携带唯一 `id` 与 ISO 时间戳 `createdAt` / `completedAt`，后续对接服务器时只需实现基于时间戳的增量合并适配器（`syncRepository`），无需重构 UI 层。

### 3.4 平台桥接层（`src/platform/`）

UI 代码禁止直接散落调用 `Capacitor.isNativePlatform()` 或裸调浏览器敏感 API，统一经由 `platform` 门面调用：

| 能力 | Web / PWA 当前实现 | Capacitor 原生封装后替换目标 |
| :--- | :--- | :--- |
| 屏幕常亮 | `navigator.wakeLock.request('screen')` | `@capacitor-community/keep-awake` |
| 触觉反馈 | `navigator.vibrate(...)` | `@capacitor/haptics` |
| 阶段提醒 | `Notification API` + `document.title` | `@capacitor/local-notifications` |
| 生命周期 | `visibilitychange` / `window focus` | `@capacitor/app` `appStateChange` |
| 悬浮计时窗 | Document Picture-in-Picture API | 原生悬浮窗 / Dynamic Island / 桌面置顶窗 |
| 状态栏适配 | CSS `env(safe-area-inset-*)` | `@capacitor/status-bar` |

---

## 四、视觉与交互规范

1. **三套宁静主题**：`obsidian`（静谧深空，默认）、`forest`（深林禅意）、`paper`（暖纸晨光），全量由 CSS Custom Properties 驱动。
2. **移动端原生感**：
   - 使用 `100dvh` 动态视口高度，杜绝 iOS/Android 地址栏跳动。
   - 预留 `env(safe-area-inset-top/bottom/left/right)` 适配刘海屏与底部手势条。
   - 全局 `overscroll-behavior: none` 与 `-webkit-tap-highlight-color: transparent`。
   - 所有主要可点击控件最小触控尺寸 `>= 44x44px`。
3. **等宽数字**：所有计时数字强制启用 `font-variant-numeric: tabular-nums`，杜绝每秒数字跳动抖动。
4. **沉浸与键盘效率**：支持 `Space`（开始/暂停）、`R`（重置）、`F`（沉浸模式）、`Esc`（退出沉浸/关闭弹窗）。
