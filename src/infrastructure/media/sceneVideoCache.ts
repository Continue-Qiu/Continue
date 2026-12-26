import { Capacitor, registerPlugin } from '@capacitor/core';
import { getSceneVideo, getSceneVideoRemoteUrls } from '@/domain/constants/sceneVideos';
import { detectRuntimePlatform } from '@/platform/detector';

interface NativeVideoCacheSummary {
  cachedIds: string[];
  totalBytes: number;
  items: Record<string, { localPath: string; sizeBytes: number }>;
}

interface NativeEnsureResult {
  presetId: string;
  localPath: string;
  sizeBytes: number;
  fromCache: boolean;
}

interface SceneVideoCacheBridge {
  getCacheSummary(): Promise<NativeVideoCacheSummary>;
  ensureCached(options: { presetId: string; urls: string[] }): Promise<NativeEnsureResult>;
  clearCache(options?: { presetId?: string }): Promise<{ removed: number }>;
}

const NativeSceneVideoCache = registerPlugin<SceneVideoCacheBridge>('SceneVideoCache');
const WEB_VIDEO_CACHE_NAME = 'continue-scene-videos-v1';

export interface VideoCacheSummary {
  cachedIds: string[];
  totalBytes: number;
  mode: 'native' | 'web';
}

export type VideoResolveStatus = 'ready' | 'downloading' | 'error';

const listeners = new Set<() => void>();
const inflightDownloads = new Map<string, Promise<string | null>>();

function notifyCacheListeners(): void {
  listeners.forEach((fn) => fn());
}

export function subscribeVideoCache(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function formatBytesCompact(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function getVideoCacheSummary(): Promise<VideoCacheSummary> {
  if (detectRuntimePlatform() === 'capacitor') {
    try {
      const res = await NativeSceneVideoCache.getCacheSummary();
      return {
        cachedIds: Array.isArray(res.cachedIds) ? res.cachedIds : [],
        totalBytes: typeof res.totalBytes === 'number' ? res.totalBytes : 0,
        mode: 'native',
      };
    } catch {
      return { cachedIds: [], totalBytes: 0, mode: 'native' };
    }
  }

  if (typeof window === 'undefined' || !('caches' in window)) {
    return { cachedIds: [], totalBytes: 0, mode: 'web' };
  }

  try {
    const cache = await window.caches.open(WEB_VIDEO_CACHE_NAME);
    const keys = await cache.keys();
    const cachedIds: string[] = [];
    let totalBytes = 0;

    for (const req of keys) {
      const match = /\/videos\/([a-z0-9-]+)\.mp4$/i.exec(new URL(req.url).pathname);
      if (!match) continue;
      cachedIds.push(match[1]);
      const resp = await cache.match(req);
      const lenHeader = resp?.headers.get('content-length');
      if (lenHeader) {
        const parsed = Number.parseInt(lenHeader, 10);
        if (Number.isFinite(parsed)) totalBytes += parsed;
      }
    }
    return { cachedIds, totalBytes, mode: 'web' };
  } catch {
    return { cachedIds: [], totalBytes: 0, mode: 'web' };
  }
}

/**
 * 解析当前声景短片的可播放地址：
 * - Web / PWA：直接返回 `/videos/<presetId>.mp4`，支持无缝流式播放；如已手动缓存则复用浏览器缓存
 * - Capacitor Android：优先命中本地缓存文件，未命中时自动按多源优先级按需下载并转为 Capacitor 本地文件流 URL
 */
export async function resolvePlayableSceneVideo(presetId: string): Promise<string | null> {
  const asset = getSceneVideo(presetId);
  if (!asset) return null;

  if (detectRuntimePlatform() !== 'capacitor') {
    return asset.src;
  }

  const existing = inflightDownloads.get(presetId);
  if (existing) return existing;

  const task = (async () => {
    try {
      const urls = getSceneVideoRemoteUrls(presetId);
      const res = await NativeSceneVideoCache.ensureCached({ presetId, urls });
      notifyCacheListeners();
      return Capacitor.convertFileSrc(res.localPath);
    } catch {
      return null;
    } finally {
      inflightDownloads.delete(presetId);
    }
  })();

  inflightDownloads.set(presetId, task);
  return task;
}

/**
 * 手动预缓存指定声景的 1080p 实景视频（用于设置页「缓存当前短片」）。
 */
export async function prefetchSceneVideo(presetId: string): Promise<boolean> {
  const asset = getSceneVideo(presetId);
  if (!asset) return false;

  if (detectRuntimePlatform() === 'capacitor') {
    const src = await resolvePlayableSceneVideo(presetId);
    return Boolean(src);
  }

  if (typeof window === 'undefined' || !('caches' in window)) {
    return false;
  }

  try {
    const cache = await window.caches.open(WEB_VIDEO_CACHE_NAME);
    const resp = await fetch(asset.src);
    if (!resp.ok) return false;
    await cache.put(asset.src, resp.clone());
    notifyCacheListeners();
    return true;
  } catch {
    return false;
  }
}

export async function clearSceneVideoCache(presetId?: string): Promise<number> {
  if (detectRuntimePlatform() === 'capacitor') {
    try {
      const res = await NativeSceneVideoCache.clearCache(presetId ? { presetId } : {});
      notifyCacheListeners();
      return res.removed ?? 0;
    } catch {
      return 0;
    }
  }

  if (typeof window === 'undefined' || !('caches' in window)) {
    return 0;
  }

  try {
    const cache = await window.caches.open(WEB_VIDEO_CACHE_NAME);
    if (presetId) {
      const asset = getSceneVideo(presetId);
      if (!asset) return 0;
      const deleted = await cache.delete(asset.src);
      notifyCacheListeners();
      return deleted ? 1 : 0;
    }
    const keys = await cache.keys();
    await window.caches.delete(WEB_VIDEO_CACHE_NAME);
    notifyCacheListeners();
    return keys.length;
  } catch {
    return 0;
  }
}
