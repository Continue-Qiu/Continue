import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

const RELEASES_LATEST_API = 'https://api.github.com/repos/Continue-Qiu/Continue/releases/latest';
export const RELEASES_LATEST_PAGE = 'https://github.com/Continue-Qiu/Continue/releases/latest';

export interface LatestReleaseInfo {
  version: string;
  tagName: string;
  name: string;
  notes: string;
  htmlUrl: string;
  apkUrl: string | null;
  apkName: string | null;
  apkSizeBytes: number | null;
  publishedAt: string | null;
}

export interface UpdateDownloadProgress {
  phase: 'connecting' | 'downloading' | 'installing' | 'cancelled' | 'error';
  /** 0–100；未知总大小时为 -1 */
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
  speedBps: number;
}

export interface UpdateInstallResultEvent {
  status: 'installed' | 'aborted' | 'signature_conflict' | 'storage_full' | 'background_confirm_needed' | 'failed';
  message: string;
}

interface AppUpdaterNativePlugin {
  installApk: (options: {
    url: string;
    versionName?: string;
    expectedSizeBytes?: number;
    background?: boolean;
  }) => Promise<{
    status: 'launched' | 'permission_required' | 'cancelled' | 'already_downloading';
  }>;
  moveToBackground: () => Promise<{ ok: boolean }>;
  cancelDownload: () => Promise<{ ok: boolean }>;
  addListener: ((
    eventName: 'downloadProgress',
    listenerFunc: (event: UpdateDownloadProgress) => void,
  ) => Promise<PluginListenerHandle>) &
    ((
      eventName: 'installResult',
      listenerFunc: (event: UpdateInstallResultEvent) => void,
    ) => Promise<PluginListenerHandle>);
}

const NativeAppUpdater = registerPlugin<AppUpdaterNativePlugin>('AppUpdater');

export function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, '').split('-')[0] ?? '0.0.0';
}

export function compareSemver(a: string, b: string): number {
  const pa = normalizeVersion(a).split('.').map((part) => Number.parseInt(part, 10) || 0);
  const pb = normalizeVersion(b).split('.').map((part) => Number.parseInt(part, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function formatTransferSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatTransferSpeed(bps: number): string {
  if (!Number.isFinite(bps) || bps <= 0) return '';
  if (bps < 1024 * 1024) return `${Math.max(1, Math.round(bps / 1024))} KB/s`;
  return `${(bps / (1024 * 1024)).toFixed(1)} MB/s`;
}

export async function fetchLatestRelease(): Promise<LatestReleaseInfo> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(RELEASES_LATEST_API, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      tag_name?: string;
      name?: string;
      body?: string;
      html_url?: string;
      published_at?: string;
      assets?: Array<{ name?: string; size?: number; browser_download_url?: string }>;
    };

    const tagName = data.tag_name?.trim() || '';
    const assets = Array.isArray(data.assets) ? data.assets : [];
    const apkAsset =
      assets.find((item) => typeof item.name === 'string' && /\.apk$/i.test(item.name)) ?? null;

    return {
      version: normalizeVersion(tagName || '0.0.0'),
      tagName: tagName || 'latest',
      name: data.name?.trim() || `Continue ${tagName}`,
      notes: data.body?.trim() || '',
      htmlUrl: data.html_url || RELEASES_LATEST_PAGE,
      apkUrl: apkAsset?.browser_download_url ?? null,
      apkName: apkAsset?.name ?? null,
      apkSizeBytes: typeof apkAsset?.size === 'number' ? apkAsset.size : null,
      publishedAt: data.published_at ?? null,
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function moveNativeUpdateToBackground(): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
  try {
    await NativeAppUpdater.moveToBackground();
  } catch {
    // ignore
  }
}

export function subscribeNativeInstallResult(
  onResult: (event: UpdateInstallResultEvent) => void,
): () => void {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return () => {};
  }
  let disposed = false;
  let handleRef: PluginListenerHandle | null = null;
  void NativeAppUpdater.addListener('installResult', onResult)
    .then((handle) => {
      if (disposed) {
        void handle.remove();
      } else {
        handleRef = handle;
      }
    })
    .catch(() => {});
  return () => {
    disposed = true;
    if (handleRef) void handleRef.remove();
  };
}

export async function cancelNativeUpdateDownload(): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
  try {
    await NativeAppUpdater.cancelDownload();
  } catch {
    // ignore
  }
}

export type InstallOutcome =
  | 'launched'
  | 'permission_required'
  | 'cancelled'
  | 'browser_download'
  | 'opened_release_page';

export async function triggerLatestInstall(
  release: LatestReleaseInfo,
  options?: {
    background?: boolean;
    onProgress?: (progress: UpdateDownloadProgress) => void;
    signal?: AbortSignal;
  },
): Promise<InstallOutcome> {
  const onProgress = options?.onProgress;

  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' && release.apkUrl) {
    let handle: PluginListenerHandle | null = null;
    try {
      if (onProgress) {
        handle = await NativeAppUpdater.addListener('downloadProgress', onProgress);
      }
      const result = await NativeAppUpdater.installApk({
        url: release.apkUrl,
        versionName: release.version,
        expectedSizeBytes: release.apkSizeBytes ?? undefined,
        background: options?.background ?? false,
      });
      if (result.status === 'already_downloading') {
        return 'launched';
      }
      return result.status;
    } finally {
      if (handle) {
        void handle.remove();
      }
    }
  }

  if (release.apkUrl && typeof document !== 'undefined') {
    const totalHint = release.apkSizeBytes ?? 0;
    onProgress?.({
      phase: 'connecting',
      percent: 0,
      downloadedBytes: 0,
      totalBytes: totalHint,
      speedBps: 0,
    });

    // 浏览器端优先尝试 ReadableStream 实时测速与进度条，跨域受限时无缝回退至浏览器原生下载
    try {
      const resp = await fetch(release.apkUrl, { signal: options?.signal });
      if (resp.ok && resp.body) {
        const headerLen = Number.parseInt(resp.headers.get('content-length') || '', 10);
        const totalBytes = Number.isFinite(headerLen) && headerLen > 0 ? headerLen : totalHint;
        const reader = resp.body.getReader();
        const chunks: Uint8Array<ArrayBuffer>[] = [];
        let downloaded = 0;
        let windowStart = performance.now();
        let windowBytes = 0;
        let speedBps = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(new Uint8Array(value));
            downloaded += value.byteLength;
            windowBytes += value.byteLength;
            const now = performance.now();
            const dt = now - windowStart;
            if (dt >= 300) {
              speedBps = Math.round((windowBytes * 1000) / dt);
              windowStart = now;
              windowBytes = 0;
            }
            const pct = totalBytes > 0 ? Math.min(99, Math.round((downloaded * 100) / totalBytes)) : -1;
            onProgress?.({
              phase: 'downloading',
              percent: pct,
              downloadedBytes: downloaded,
              totalBytes,
              speedBps,
            });
          }
        }

        onProgress?.({
          phase: 'installing',
          percent: 100,
          downloadedBytes: downloaded,
          totalBytes: totalBytes || downloaded,
          speedBps,
        });

        const blob = new Blob(chunks, { type: 'application/vnd.android.package-archive' });
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = release.apkName || `Continue-${release.tagName}.apk`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
        return 'browser_download';
      }
    } catch (err) {
      if (options?.signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
        onProgress?.({
          phase: 'cancelled',
          percent: 0,
          downloadedBytes: 0,
          totalBytes: 0,
          speedBps: 0,
        });
        return 'cancelled';
      }
      // GitHub Release 资源重定向跨域时直接交由浏览器原生下载管线
    }

    onProgress?.({
      phase: 'installing',
      percent: 100,
      downloadedBytes: totalHint,
      totalBytes: totalHint,
      speedBps: 0,
    });
    const link = document.createElement('a');
    link.href = release.apkUrl;
    if (release.apkName) link.download = release.apkName;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    return 'browser_download';
  }

  if (typeof window !== 'undefined') {
    window.open(release.htmlUrl || RELEASES_LATEST_PAGE, '_blank', 'noopener,noreferrer');
  }
  return 'opened_release_page';
}
