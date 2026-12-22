# Continue（专注）项目调研报告与技术选型决策

> 调研日期：2026-12-22  
> 调研对象：腾讯云 · 上海节点（`124.220.160.104`）、主流专注产品与 GitHub 开源项目  
> 安全声明：本次对服务器仅执行**只读巡检**，未修改任何系统文件、防火墙或安全层配置；本报告不包含任何私钥口令或敏感凭据。

---

## 一、腾讯云服务器实地调研报告

### 1.1 基本信息与运行状态

| 项目 | 实测值 | 评估 |
| :--- | :--- | :--- |
| 主机名 | `VM-0-9-opencloudos` | 腾讯云轻量/云服务器 |
| 公网 IP | `124.220.160.104` | 正常可达（SSH 22 端口） |
| 操作系统 | OpenCloudOS 9.6 (`x86_64`) | 兼容 RHEL 9 生态 |
| 内核版本 | `6.6.119-51.5.oc9.x86_64` | LTS 内核，状态稳定 |
| CPU | 2 vCPU | 适合静态站托管与轻量 API |
| 内存 | 1.9 GiB（已用 873 MiB，可用约 1.0 GiB） | 宝塔+MySQL 占用部分常驻内存 |
| Swap | 1.0 GiB（已用 0 B） | 缓冲充足 |
| 系统盘 `/dev/vda1` | 50 GiB（已用 9.1 G，可用 41 G，19%） | 存储空间充裕 |
| 运行时长 / 负载 | 16 天 22 小时 / Load `0.00, 0.00, 0.00` | 完全空载状态 |

### 1.2 已安装环境与服务清单

| 组件 | 状态 / 版本 | 监听端口 | 说明 |
| :--- | :--- | :--- | :--- |
| 宝塔面板 (`BT-Panel`) | 运行中 | `*:8888` | 可用于站点托管与 SSL 证书续签 |
| Nginx | `1.30.8`（运行中） | `0.0.0.0:80`, `0.0.0.0:888` | 当前仅挂载默认占位配置 |
| MySQL | `5.7.44`（运行中） | `*:3306` | 仅含系统库（`mysql`/`performance_schema`/`sys`），无业务库 |
| PHP | `8.2`（已安装，未见业务站） | — | 宝塔默认环境 |
| Docker + containerd | `29.7.0`（运行中） | `127.0.0.1:41021` | **0 个容器，0 个镜像** |
| Python | `3.11.6` | — | 系统内置 |
| Git | `2.43.7` | — | 可用于拉取仓库或部署 |
| SQLite | `3.42.0` | — | 适合轻量级单机后端 |
| Node.js / npm / pnpm / PM2 / Redis / PostgreSQL / Caddy | **未安装** | — | 如需 Node 后端建议容器化部署 |

### 1.3 项目与目录清查结论

> **结论：服务器上大概率无业务项目的猜测已证实 —— 当前完全为空载就绪状态，无任何业务项目或历史站点在运行。**

- `/www/wwwroot/default`：空目录。
- `/www/server/panel/vhost/nginx/`：仅包含宝塔默认 `0.default.conf`（指向 `/www/server/nginx/html`）及 `phpfpm_status.conf`、`waf2monitor_data.conf` 等系统默认文件，无域名站点配置。
- `/root`、`/opt`、`/srv`、`/data`、`/var/www`：均无业务代码（`/var/www` 不存在）。
- `/www/dk_project`、`/www/server/python_project`、`/www/server/proxy_project`、`/www/server/go_project`、`/www/server/net_project`、`/www/server/ai_project`：全部为空。
- 定时任务：仅含腾讯云 `stargate` 监控脚本及 2 条宝塔默认 SSL 证书自动续签任务（`acme_v2.py`、`panel_ssl_task.py`）。

### 1.4 防火墙与端口策略现状

`firewalld`（`public` zone）当前已放行：`20/tcp`, `21/tcp`, `22/tcp`, `80/tcp`, `443/tcp`, `8888/tcp`, `6655/tcp`, `8088/tcp`, `38552/tcp`, `39000-40000/tcp`。

### 1.5 部署与运维建议

1. **采用“本地/CI 构建，服务器静态托管”模式**：服务器可用内存约 `1.0 GiB`，不建议直接在服务器上运行 `npm install` 或 Vite/Capacitor 构建，避免 OOM。推荐将构建好的 `dist/` 上传至宝塔站点目录（例如 `/www/wwwroot/continue`），由现有 Nginx `1.30.8` 托管。
2. **必须启用 HTTPS**：PWA 的 Service Worker、Screen Wake Lock、Notification API 及离线安装能力均要求安全上下文（HTTPS 或 `localhost`）。
3. **未来扩展云端同步服务**：若后续增加账号、跨端同步功能，推荐使用 Docker 运行轻量级 Node/Go API + SQLite 或复用现有 MySQL（需提前新建独立业务库与最小权限账户）。
4. **后续安全加固建议**（需用户确认后方可操作）：检查 `3306` 端口是否被云安全组对外放行，若无需公网直连建议仅限 `127.0.0.1` 或内网访问；按需关闭未使用的 FTP 端口（`20/21`、`39000-40000`）。

---

## 二、专注类产品与 GitHub 开源项目竞品调研

### 2.1 商业标杆产品拆解

| 产品 | 核心亮点 | UX 设计范式 | 对 Continue 的启发 |
| :--- | :--- | :--- | :--- |
| **Tide（潮汐）** | 专注计时 + 高品质自然声景 + 呼吸引导 + 睡眠管理 | “Calm Technology” 宁静美学、柔和自然渐变、极简控件自动淡出 | 声景与专注强融合、呼吸引导降低进入心流的阻力、文案克制温暖 |
| **Forest** | 视觉锚点与沉浸锁定、清晰的每日/每周/月度统计与标签分类 | 低认知负担的时间选择与强正向反馈 | 用标签维度的统计与温和的连续天数鼓励持续投入，避免惩罚性焦虑 |
| **Flow** | 番茄与心流模式切换、极简时间环 | 高对比度等宽数字、专注态隐藏非必要 UI | 保留极简沉浸模式，同时提供正计时“心流模式”不打断深度思考 |

### 2.2 GitHub 开源标杆项目调研

| 开源项目 | 技术栈 | 核心优势 | 局限与可改进点 |
| :--- | :--- | :--- | :--- |
| **Tomodoro** (`lazy-guy/tomodoro`) | JS / HTML / CSS (PWA) | 支持 Document Picture-in-Picture 迷你悬浮计时、内置白噪音、离线 PWA | 架构较朴素，缺少 TypeScript 与原生 App 桥接分层 |
| **Pomotroid** (`Splode/pomotroid`) | Rust / Svelte / Tauri | 极简高颜值圆环、主题切换、桌面端置顶轻量低耗 | 偏重桌面番茄计时，缺乏移动手势/安全区与统计洞察 |
| **Super Productivity** (`johannesjo/super-productivity`) | TypeScript / Angular / Electron | 完整的任务/时间追踪体系、Local-first 隐私优先、跨平台同步 | 功能较重，初用认知门槛较高，不符合“纯粹专注”定位 |
| **FocusFlow** (`Khushee16/focusflow`) | React / Vite / CSS | 清晰的 React 组件化结构、SVG 进度环、Web Audio 提示音与 Tab 标题同步 | 缺少严格分层、无声景混音与平台桥接抽象 |
| **Librefocus** (`leveled-up/librefocus`) | 原生 HTML/CSS/JS | 零臃肿、纯前端零依赖、极速启动 | 功能单一，不利于后续演进为商业级 App |

---

## 三、Continue 产品定位与技术选型决策

### 3.1 产品定位

**Continue（专注）** —— 一款 **Local-first（本地优先）、极简宁静、生来为跨端 App 封装设计** 的现代专注工作台。

核心价值主张：
1. **零漂移计时引擎**：纯墙钟时间戳驱动，切后台、息屏、手机挂起恢复后误差为 0ms；支持经典番茄、深度工作、心流正计时与自定义模式。
2. **100% 离线程序化声景引擎**：基于 Web Audio API 实时合成雨夜、林风、海浪、暖噪、壁炉与双耳节拍 6 轨声景，零外部 MP3 依赖，App 打包体积小、无版权与断网风险。
3. **无干扰极简体验**：提供“静谧深空 / 深林禅意 / 暖纸晨光”三套宁静主题、呼吸准备引导、沉浸全屏模式、桌面端悬浮 PiP 与温和的专注复盘。
4. **轻量任务与数据洞察**：任务与专注标签锚定，自动统计今日时长、7 日趋势、12 周热力图与连续天数。

### 3.2 技术选型矩阵

| 层次 | 选型 | 决策理由 |
| :--- | :--- | :--- |
| 前端框架 | **React 19 + TypeScript (strict)** | 生态成熟、强类型保障长线维护，方便与 Capacitor/Tauri 集成 |
| 构建与 PWA | **Vite 6 + vite-plugin-pwa** | 毫秒级 HMR、纯净 ESM 构建、一键生成 Web App Manifest 与 Service Worker |
| 样式系统 | **Tailwind CSS v4 + CSS Design Tokens** | 主题变量切换零运行时开销，原生适配移动安全区与触控规范 |
| 状态管理 | **Zustand** | 轻量、无模板代码，天然配合纯函数领域层与异步持久化 |
| 图标 | **lucide-react** | 统一极简线性视觉语言，支持 Tree-shaking |
| 单元测试 | **Vitest** | 与 Vite 无缝共享配置，极速验证纯领域层状态机与统计引擎 |
| 后续移动端封装 | **Capacitor 6+** | 直接打包 `dist/` 到 iOS / Android 原生工程，保留平台抽象层平滑接入 Haptics / LocalNotifications / Background Audio |
| 后续桌面端封装 | **Tauri 2+** | 直接复用 `dist/` 构建超小体积 Windows / macOS 原生应用（支持置顶窗口与系统托盘） |

### 3.3 下一步演进路线

- **Phase 1（当前已完成）**：专业架构 Web / PWA 核心版本（零漂移计时、离线声景、任务清单、洞察图表、主题与备份导出、封装诊断面板）。
- **Phase 2**：部署至腾讯云上海服务器（宝塔 Nginx + HTTPS），验证手机浏览器“添加到主屏幕”完整 PWA 体验。
- **Phase 3**：接入 Capacitor 打包 Android APK / iOS IPA，并将 `src/platform/` 中的 Web 降级实现替换为 `@capacitor/haptics`、`@capacitor/local-notifications`、`@capacitor/status-bar` 原生插件。
- **Phase 4（可选）**：基于腾讯云 Docker 部署轻量级同步 API，实现跨设备账本同步与云端备份。
