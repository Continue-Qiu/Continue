import { registerPlugin } from '@capacitor/core';
import type { FocusSession } from '@/domain/models/focus';
import {
  parseBackupFile,
  readStorage,
  writeStorage,
  type ContinueBackupPayload,
} from '@/infrastructure/storage/localRepository';
import { STORAGE_KEYS } from '@/infrastructure/storage/storageKeys';
import { detectRuntimePlatform } from '@/platform/detector';

export interface WebDavConfig {
  url: string;
  username: string;
  password: string;
  autoSync: boolean;
  lastSyncedAt: string | null;
}

export const DEFAULT_WEBDAV_CONFIG: WebDavConfig = {
  url: '',
  username: '',
  password: '',
  autoSync: false,
  lastSyncedAt: null,
};

interface WebDavBridgeNative {
  request(options: {
    url: string;
    method: 'GET' | 'PUT' | 'HEAD' | 'OPTIONS' | 'DELETE';
    authorization?: string;
    body?: string;
    contentType?: string;
  }): Promise<{ status: number; body: string }>;
}

const NativeWebDav = registerPlugin<WebDavBridgeNative>('WebDavBridge');

export function loadWebDavConfig(): WebDavConfig {
  const stored = readStorage<Partial<WebDavConfig> | null>(STORAGE_KEYS.webdav, null);
  if (!stored || typeof stored !== 'object') return { ...DEFAULT_WEBDAV_CONFIG };
  return {
    url: typeof stored.url === 'string' ? stored.url : '',
    username: typeof stored.username === 'string' ? stored.username : '',
    password: typeof stored.password === 'string' ? stored.password : '',
    autoSync: Boolean(stored.autoSync),
    lastSyncedAt: typeof stored.lastSyncedAt === 'string' ? stored.lastSyncedAt : null,
  };
}

export function saveWebDavConfig(config: WebDavConfig): void {
  writeStorage(STORAGE_KEYS.webdav, config);
}

/**
 * 规范化 WebDAV 目标文件 URL：
 * - 若用户输入目录地址（如 https://dav.jianguoyun.com/dav/Continue/），自动补全 continue-sync.json
 * - 若用户输入具体 .json 文件路径，按原路径使用
 */
export function normalizeWebDavTargetUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return '';
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return '';
  }
  if (!/\.json$/i.test(parsed.pathname)) {
    parsed.pathname = parsed.pathname.endsWith('/')
      ? `${parsed.pathname}continue-sync.json`
      : `${parsed.pathname}/continue-sync.json`;
  }
  return parsed.toString();
}

/**
 * UTF-8 安全的 HTTP Basic 认证头编码（兼容中文与符号密码）。
 */
export function buildBasicAuthHeader(username: string, password: string): string {
  if (!username && !password) return '';
  const raw = `${username}:${password}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `Basic ${btoa(binary)}`;
}

/**
 * 按会话 ID 无冲突合并本地与远端专注记录，并按完成时间倒序排列。
 */
export function mergeFocusSessions(
  local: FocusSession[],
  remote: FocusSession[],
): FocusSession[] {
  const byId = new Map<string, FocusSession>();
  for (const item of remote) {
    if (item && typeof item.id === 'string' && item.id) {
      byId.set(item.id, item);
    }
  }
  for (const item of local) {
    if (item && typeof item.id === 'string' && item.id) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values()).sort((a, b) =>
    String(b.completedAt ?? '').localeCompare(String(a.completedAt ?? '')),
  );
}

/**
 * 跨端剪贴板快照编码 / 解码（不依赖账号或服务器，适合局域网/聊天工具快速迁移）。
 */
export function encodeBackupSnapshot(payload: ContinueBackupPayload): string {
  return JSON.stringify(payload);
}

export function decodeBackupSnapshot(raw: string): ContinueBackupPayload | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return parseBackupFile(trimmed);
}

async function performWebDavRequest(options: {
  url: string;
  method: 'GET' | 'PUT' | 'HEAD' | 'OPTIONS';
  authorization?: string;
  body?: string;
}): Promise<{ status: number; body: string }> {
  if (detectRuntimePlatform() === 'capacitor') {
    return NativeWebDav.request({
      ...options,
      contentType: 'application/json; charset=utf-8',
    });
  }

  const headers: Record<string, string> = {};
  if (options.authorization) headers.Authorization = options.authorization;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json; charset=utf-8';
  }

  const response = await fetch(options.url, {
    method: options.method,
    headers,
    body: options.body,
  });
  const body = await response.text().catch(() => '');
  return { status: response.status, body };
}

export interface WebDavTestResult {
  ok: boolean;
  message: string;
  remoteExists?: boolean;
}

export async function testWebDavConnection(config: WebDavConfig): Promise<WebDavTestResult> {
  const targetUrl = normalizeWebDavTargetUrl(config.url);
  if (!targetUrl) {
    return { ok: false, message: '请输入有效的 http:// 或 https:// WebDAV 地址。' };
  }

  try {
    const auth = buildBasicAuthHeader(config.username, config.password);
    const res = await performWebDavRequest({ url: targetUrl, method: 'GET', authorization: auth });
    if (res.status === 200) {
      return { ok: true, message: '连接成功，已检测到远端同步文件。', remoteExists: true };
    }
    if (res.status === 404) {
      return { ok: true, message: '认证通过，首次同步将在远端自动创建备份文件。', remoteExists: false };
    }
    if (res.status === 401 || res.status === 403) {
      return { ok: false, message: `鉴权失败（HTTP ${res.status}），请检查用户名或应用专用密码。` };
    }
    return { ok: false, message: `服务器返回状态 HTTP ${res.status}。` };
  } catch (err) {
    const isWeb = detectRuntimePlatform() !== 'capacitor';
    const detail = err instanceof Error ? err.message : '网络异常';
    return {
      ok: false,
      message: isWeb
        ? `连接失败（${detail}）。若浏览器提示跨域 CORS，请使用 Android 客户端或开启 WebDAV 跨域头。`
        : `连接失败：${detail}`,
    };
  }
}

export interface WebDavSyncResult {
  ok: boolean;
  message: string;
  mergedPayload?: ContinueBackupPayload;
  addedFromRemote?: number;
  syncedAt?: string;
}

/**
 * 双向合并同步：
 * 1. 拉取远端 JSON（404 视为首次上传）
 * 2. 按 session.id 无冲突合并双方专注记录
 * 3. 偏好与声景以导出时间戳较新者为准
 * 4. 回写合并后的完整快照至 WebDAV
 */
export async function syncWithWebDav(
  config: WebDavConfig,
  localPayload: ContinueBackupPayload,
): Promise<WebDavSyncResult> {
  const targetUrl = normalizeWebDavTargetUrl(config.url);
  if (!targetUrl) {
    return { ok: false, message: '请先填写有效的 WebDAV 服务器地址。' };
  }

  try {
    const auth = buildBasicAuthHeader(config.username, config.password);
    const getRes = await performWebDavRequest({
      url: targetUrl,
      method: 'GET',
      authorization: auth,
    });

    if (getRes.status === 401 || getRes.status === 403) {
      return { ok: false, message: `WebDAV 认证失败（HTTP ${getRes.status}）。` };
    }

    let remotePayload: ContinueBackupPayload | null = null;
    if (getRes.status === 200 && getRes.body.trim()) {
      remotePayload = parseBackupFile(getRes.body);
    } else if (getRes.status !== 404 && (getRes.status < 200 || getRes.status >= 300)) {
      return { ok: false, message: `拉取远端数据失败（HTTP ${getRes.status}）。` };
    }

    const mergedSessions = remotePayload
      ? mergeFocusSessions(localPayload.sessions, remotePayload.sessions)
      : localPayload.sessions;
    const addedFromRemote = Math.max(0, mergedSessions.length - localPayload.sessions.length);

    const useRemotePrefs = Boolean(
      remotePayload &&
        remotePayload.exportedAt &&
        remotePayload.exportedAt > localPayload.exportedAt,
    );

    const syncedAt = new Date().toISOString();
    const mergedPayload: ContinueBackupPayload = {
      schemaVersion: localPayload.schemaVersion,
      exportedAt: syncedAt,
      sessions: mergedSessions,
      settings: useRemotePrefs && remotePayload?.settings ? remotePayload.settings : localPayload.settings,
      sound: useRemotePrefs && remotePayload?.sound ? remotePayload.sound : localPayload.sound,
    };

    const putRes = await performWebDavRequest({
      url: targetUrl,
      method: 'PUT',
      authorization: auth,
      body: JSON.stringify(mergedPayload, null, 2),
    });

    if (putRes.status < 200 || putRes.status >= 300) {
      return { ok: false, message: `上传合并结果失败（HTTP ${putRes.status}）。` };
    }

    saveWebDavConfig({ ...config, lastSyncedAt: syncedAt });
    return {
      ok: true,
      message:
        addedFromRemote > 0
          ? `同步完成，合并新增 ${addedFromRemote} 条专注记录`
          : `同步完成，共 ${mergedSessions.length} 条记录已备份至云端`,
      mergedPayload,
      addedFromRemote,
      syncedAt,
    };
  } catch (err) {
    const isWeb = detectRuntimePlatform() !== 'capacitor';
    const detail = err instanceof Error ? err.message : '网络异常';
    return {
      ok: false,
      message: isWeb
        ? `同步失败（${detail}）。若目标 WebDAV 未开放浏览器跨域，请使用 Android 客户端同步。`
        : `同步失败：${detail}`,
    };
  }
}
