export interface SceneVideoAsset {
  presetId: string;
  title: string;
  src: string;
  poster: string;
  sizeHintMb: number;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
}

const MIXKIT_FREE_VIDEO_LICENSE = 'Mixkit Stock Video Free License';
const MIXKIT_LICENSE_URL = 'https://mixkit.co/license/#videoFree';
const PEXELS_LICENSE = 'Pexels License';
const PEXELS_LICENSE_URL = 'https://www.pexels.com/license/';

/**
 * 与内置声景对应的真实场景短片。
 * 选用 1080p / 4K 原始素材，本地裁剪、静音并压缩为 1920×1080 H.264；来源与许可见 docs/video-credits.md。
 * Android APK 内置首帧海报图，短片文件在首次使用时按需远端缓存至本地存储。
 */
export const SCENE_VIDEOS: Record<string, SceneVideoAsset> = {
  'rainy-study': {
    presetId: 'rainy-study',
    title: 'Window on a rainy day',
    src: '/videos/rainy-study.mp4',
    poster: '/videos/rainy-study.jpg',
    sizeHintMb: 3.9,
    sourceUrl: 'https://mixkit.co/free-stock-video/window-on-a-rainy-day-2846',
    license: MIXKIT_FREE_VIDEO_LICENSE,
    licenseUrl: MIXKIT_LICENSE_URL,
  },
  'winter-hearth': {
    presetId: 'winter-hearth',
    title: 'Wood burning in a fireplace',
    src: '/videos/winter-hearth.mp4',
    poster: '/videos/winter-hearth.jpg',
    sizeHintMb: 7.8,
    sourceUrl: 'https://mixkit.co/free-stock-video/wood-burning-in-a-fireplace-1242',
    license: MIXKIT_FREE_VIDEO_LICENSE,
    licenseUrl: MIXKIT_LICENSE_URL,
  },
  'pine-mist': {
    presetId: 'pine-mist',
    title: 'Aerial view of a misty forest road in atmospheric fog',
    src: '/videos/pine-mist.mp4',
    poster: '/videos/pine-mist.jpg',
    sizeHintMb: 7.9,
    sourceUrl: 'https://www.pexels.com/video/35544622/',
    license: PEXELS_LICENSE,
    licenseUrl: PEXELS_LICENSE_URL,
  },
  'deep-tide': {
    presetId: 'deep-tide',
    title: 'Turquoise ocean background with foaming waves',
    src: '/videos/deep-tide.mp4',
    poster: '/videos/deep-tide.jpg',
    sizeHintMb: 15.5,
    sourceUrl: 'https://mixkit.co/free-stock-video/turquoise-ocean-background-with-foaming-waves-2091',
    license: MIXKIT_FREE_VIDEO_LICENSE,
    licenseUrl: MIXKIT_LICENSE_URL,
  },
  'afternoon-cafe': {
    presetId: 'afternoon-cafe',
    title: 'Cozy empty cafe interior with vintage decor and warm lights',
    src: '/videos/afternoon-cafe.mp4',
    poster: '/videos/afternoon-cafe.jpg',
    sizeHintMb: 3.5,
    sourceUrl: 'https://www.pexels.com/video/30574534/',
    license: PEXELS_LICENSE,
    licenseUrl: PEXELS_LICENSE_URL,
  },
  'midnight-train': {
    presetId: 'midnight-train',
    title: 'Train arriving at a brightly lit modern station at night',
    src: '/videos/midnight-train.mp4',
    poster: '/videos/midnight-train.jpg',
    sizeHintMb: 8.7,
    sourceUrl: 'https://www.pexels.com/video/33799026/',
    license: PEXELS_LICENSE,
    licenseUrl: PEXELS_LICENSE_URL,
  },
  'orbit-flow': {
    presetId: 'orbit-flow',
    title: 'Milky way seen at night',
    src: '/videos/orbit-flow.mp4',
    poster: '/videos/orbit-flow.jpg',
    sizeHintMb: 27.4,
    sourceUrl: 'https://mixkit.co/free-stock-video/milky-way-seen-at-night-4148',
    license: MIXKIT_FREE_VIDEO_LICENSE,
    licenseUrl: MIXKIT_LICENSE_URL,
  },
  'pure-silence': {
    presetId: 'pure-silence',
    title: 'Full moon with a soft haze',
    src: '/videos/pure-silence.mp4',
    poster: '/videos/pure-silence.jpg',
    sizeHintMb: 3.6,
    sourceUrl: 'https://mixkit.co/free-stock-video/full-moon-with-a-soft-haze-4433',
    license: MIXKIT_FREE_VIDEO_LICENSE,
    licenseUrl: MIXKIT_LICENSE_URL,
  },
};

export function getSceneVideo(presetId: string | null): SceneVideoAsset | null {
  return presetId ? SCENE_VIDEOS[presetId] ?? null : null;
}

/**
 * 多源按需拉取地址（优先 HTTPS CDN / GitHub，兜底云端测试服）。
 */
export function getSceneVideoRemoteUrls(presetId: string): string[] {
  const asset = getSceneVideo(presetId);
  if (!asset) return [];
  const fileName = asset.src.replace(/^\/videos\//, '');
  return [
    `https://cdn.jsdelivr.net/gh/Continue-Qiu/Continue@main/public/videos/${fileName}`,
    `https://raw.githubusercontent.com/Continue-Qiu/Continue/main/public/videos/${fileName}`,
    `http://124.220.160.104/videos/${fileName}`,
  ];
}
