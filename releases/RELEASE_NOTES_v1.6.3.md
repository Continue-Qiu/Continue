# Continue v1.6.3 — 单导航极简专注控制与黄金矩形时钟排版

发布日期：2026-12-25  
包名：`com.continuefocus.app`  
版本：`1.6.3`（`versionCode: 12`）

## 更新亮点

1. **彻底移除专注页多余水平胶囊栏，全端仅保留单一主导航栏**
   - 取消专注主页原有的水平工具胶囊栏（`focus-dock`），不再出现与主导航栏上下堆叠的双胶囊视觉干扰。
   - 专注舞台下方仅保留一枚独立圆形「开始 / 暂停」按钮与一颗「专注控制台」入口按钮；设定、表盘、声景、呼吸、布局与沉浸模式收口于浮层控制台内。

2. **时间数字按黄金矩形（`1 : 1.618`）疏朗排版**
   - 优化待机巨幕（`StandBy`）、极简排版（`Editorial`）与机械翻页（`Flip`）的数字字距与容器尺度，横屏与竖屏均按黄金矩形比例展开，消除数字在中心挤作一团的压迫感。

## 质量验证

- `npm run typecheck`、`npm run lint` 零报错。
- `npm test`：11 个测试文件、38 项单元测试全部通过。
- `npm run build` & `npx cap sync android` 同步成功，Android release APK 通过 `aapt2` 与 `apksigner` 正式密钥签名验证。

## 发布附件

- `Continue-v1.6.3-release.apk` — Android 正式签名安装包
- `Continue-v1.6.3-release.sha256.txt` — 对应 APK 的 SHA-256 校验值
