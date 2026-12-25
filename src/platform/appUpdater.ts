import { Capacitor, registerPlugin } from '@capacitor/core';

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
  publishedAt: string | null;
}

interface AppUpdaterNativePlugin {
  installApk: (options: { url: string; versionName?: string }) => Promise<{
    status: 'launched' | 'permission_required';
  }>;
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
      assets?: Array<{ name?: string; browser_download_url?: string }>;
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
      publishedAt: data.published_at ?? null,
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function triggerLatestInstall(
  release: LatestReleaseInfo,
): Promise<'launched' | 'permission_required' | 'browser_download' | 'opened_release_page'> {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android' && release.apkUrl) {
    const result = await NativeAppUpdater.installApk({
      url: release.apkUrl,
      versionName: release.version,
    });
    return result.status;
  }

  if (release.apkUrl && typeof document !== 'undefined') {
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
