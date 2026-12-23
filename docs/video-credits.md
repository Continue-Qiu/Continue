# 实景背景视频来源与处理记录

Continue 的实景背景只选用素材页明确标注为 **Free** 的实景素材：Mixkit 条目适用 [Mixkit Stock Video Free License](https://mixkit.co/license/#videoFree)，Pexels 条目适用 [Pexels License](https://www.pexels.com/license/)。本表记录原始来源与作者，便于审计和后续替换；如调整发布范围，请重新核对当时有效的许可条款。

## 选片原则

- 与声景语义一致，优先选择能直接传达「雨窗、壁炉、雾林、海浪、咖啡馆、夜间列车、银河、满月」的镜头。
- 优先选择无人或少人的氛围镜头，减少人脸、商标和文字对专注的干扰。
- 全部选用 1080p 或 4K 原始源，再由原始视频本地输出 1920×1080 成片。

## 来源清单

| 声景预设 | 原始素材 | 作者 / 来源 | 许可 |
| :--- | :--- | :--- | :--- |
| 雨夜书房 `rainy-study` | Window on a rainy day（雨滴玻璃与窗外灯光） | [Mixkit #2846](https://mixkit.co/free-stock-video/window-on-a-rainy-day-2846) | Mixkit Stock Video Free License |
| 冬夜壁炉 `winter-hearth` | Wood burning in a fireplace | [Mixkit #1242](https://mixkit.co/free-stock-video/wood-burning-in-a-fireplace-1242) | Mixkit Stock Video Free License |
| 松林晨雾 `pine-mist` | Aerial view of a misty forest road in atmospheric fog（无人机俯拍雾中森林公路） | Adem Albayrak · [Pexels #35544622](https://www.pexels.com/video/35544622/) | Pexels License |
| 深海潮汐 `deep-tide` | Turquoise ocean background with foaming waves（青绿海浪与白色浪沫） | [Mixkit #2091](https://mixkit.co/free-stock-video/turquoise-ocean-background-with-foaming-waves-2091) | Mixkit Stock Video Free License |
| 午后咖啡馆 `afternoon-cafe` | Cozy empty cafe interior with vintage decor and warm lights（复古暖光咖啡馆内景） | Oleksandr Plakhota · [Pexels #30574534](https://www.pexels.com/video/30574534/) | Pexels License |
| 午夜列车 `midnight-train` | Train arriving at a brightly lit modern station at night（夜间驶入灯光明亮站台的列车） | Jerry Gen · [Pexels #33799026](https://www.pexels.com/video/33799026/) | Pexels License |
| 星轨心流 `orbit-flow` | Milky way seen at night（山脉剪影上的银河夜空） | [Mixkit #4148](https://mixkit.co/free-stock-video/milky-way-seen-at-night-4148) | Mixkit Stock Video Free License |
| 纯粹静音 `pure-silence` | Full moon with a soft haze（朦胧薄雾中的满月） | [Mixkit #4433](https://mixkit.co/free-stock-video/full-moon-with-a-soft-haze-4433) | Mixkit Stock Video Free License |

## 清晰度与处理参数

原始素材分辨率：Mixkit 为 1920×1080；Pexels 雾林、咖啡馆、夜间列车为 3840×2160。所有成片在本地统一处理：

- 截取前 9–12 秒；移除音轨，声音继续由 Continue 自己的 Web Audio 声景引擎实时合成。
- Lanczos 缩放至 **1920×1080**，24fps，H.264 High Profile @ L4.1，yuv420p。
- x264 `preset slow`、`CRF 22`、参考帧 4、B 帧 3、GOP 48，`faststart` 将索引前置以便边下边播。
- 每段提取一张 1920×1080 高质量 JPEG 海报作为加载首帧。

与上一轮 960×540 / CRF 26 的预览版相比，像素量提升至 4 倍，同时降低压缩强度；全部八段成片合计约 **78.3 MB**，仅在用户选择「实景视频」并播放对应场景时按需加载，不进入 PWA 预缓存。

## 仓库内产物

- `public/videos/<preset-id>.mp4`：1080p 静音循环视频，共 8 段。
- `public/videos/<preset-id>.jpg`：对应成片首帧海报，共 8 张。
- 代码映射与许可元数据见 `src/domain/constants/sceneVideos.ts`。

原始 1080p / 4K 下载素材仅用于本地处理，不随项目分发。
