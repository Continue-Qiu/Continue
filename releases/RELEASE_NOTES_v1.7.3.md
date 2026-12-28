# Continue · 专注 v1.7.3 发布说明

- **版本**：`v1.7.3`（Android `versionCode: 17`）
- **标签**：`v1.7.3`

## 本版更新

### 1. 专注时间 60 秒后自动切换为「时:分」
- `00:00 – 00:59`（不足 60 秒）显示 **分:秒**，即时确认计时启动与最后 1 分钟收尾；
- 达到或超过 **60 秒** 后切换为 **时:分（`HH:MM`）**（例如满 1 分钟显示 `00:01`，满 1 小时显示 `01:00`），彻底消除跳秒带来的视觉疲劳，运行态冒号以 3.4 秒静谧呼吸律动传达计时状态。

### 2. 底部导航栏重绘：iOS 液态流体胶囊与物理点击回馈
- 全新 `FloatingNavBar` 采用双层光学折射底座与随焦点滑动的环境漫反射底光，适配哑光与液态玻璃两种材质及全部三套主题。
- 滑动光囊加入 **液态水滴拉伸形变动画** 与欠阻尼弹簧过冲轨迹；点击触发 **微光扩散涟漪 + 触觉震动 + 声学刻度反馈**，并为 4 枚标签图标定制差异化物理回弹（专注摆动、声景声波脉动、洞察柱体跃升、设置齿轮旋弹）。

### 3. 修复 Android 覆盖安装与专注记录持久化防丢失
- **覆盖安装彻底修复**：升级 `AppUpdaterPlugin` 改用 **Android 官方 `PackageInstaller.Session` 系统暂存区提交安装**（附 `UpdateInstallReceiver` 状态回调与 APK 包完整性校验），彻底解决自身覆盖安装时因进程重启导致 `FileProvider` 断连失败的问题；若旧设备存在早期调试版签名冲突，也会给出精准提示。
- **双层本机持久化保险库**：新增 `LocalVaultPlugin` 与 Web `IndexedDB` 镜像层。每次保存专注记录或变更偏好时自动落盘至应用私有存储，并在 Android 上零权限自动镜像至手机公共目录 **`Documents/Continue/continue-backup.json`**（卸载重装后仍留存在手机本地），启动时自动合并恢复；同时配置 Android Auto Backup 排除缓存视频、专保专注记录，并在 **设置 → 数据与备份** 提供「立即存入本机」与「从 Documents 恢复」一键入口。

## 校验与产物

- `npm run typecheck` / `npm run lint` / `npm test`（12 个测试文件共 45 项测试全部通过）/ `npm run build` / `npm run android:sync` 全部通过。
- 已发布签名瘦身 Release APK：`Continue-v1.7.3-release.apk` 与 `Continue-v1.7.3-release.sha256.txt`。
