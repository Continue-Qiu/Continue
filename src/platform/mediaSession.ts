/**
 * MediaSession 锁屏与通知栏控制适配层：
 * 安卓 Chrome / PWA 播放离线声景时，可在系统通知栏与锁屏展示 Continue 播放/暂停控件，
 * 同时降低系统回收后台音频页面的概率。
 */
export function updateMediaSession(options: {
  playing: boolean;
  title?: string;
  onPlay: () => void;
  onPause: () => void;
}): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
    return;
  }

  try {
    const ms = navigator.mediaSession;
    ms.playbackState = options.playing ? 'playing' : 'paused';

    if (typeof MediaMetadata !== 'undefined') {
      ms.metadata = new MediaMetadata({
        title: options.title ?? '专注声景',
        artist: 'Continue',
        album: '本地离线合成',
      });
    }

    ms.setActionHandler('play', () => options.onPlay());
    ms.setActionHandler('pause', () => options.onPause());
  } catch {
    // 某些嵌入式 WebView 可能不支持 MediaSession 动作注册
  }
}

export function clearMediaSession(): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
    return;
  }
  try {
    navigator.mediaSession.playbackState = 'none';
  } catch {
    // ignore
  }
}
