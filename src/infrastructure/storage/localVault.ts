import { registerPlugin } from '@capacitor/core';
import {
  parseBackupFile,
  type ContinueBackupPayload,
} from '@/infrastructure/storage/localRepository';
import { mergeFocusSessions } from '@/infrastructure/sync/webdavSync';
import { detectRuntimePlatform } from '@/platform/detector';

interface LocalVaultNativeBridge {
  saveSnapshot(options: { payload: string }): Promise<{
    ok: boolean;
    mirroredToDocuments: boolean;
    documentsPath: string;
  }>;
  loadSnapshot(): Promise<{
    privatePayload: string;
    publicPayload: string;
    documentsPath: string;
  }>;
  pickDocumentsBackup(): Promise<{
    cancelled: boolean;
    payload?: string;
  }>;
}

const NativeLocalVault = registerPlugin<LocalVaultNativeBridge>('LocalVault');

const IDB_NAME = 'continue-local-vault-v1';
const IDB_STORE = 'snapshots';
const IDB_KEY = 'latest';

function writeIndexedDbSnapshot(raw: string): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(false);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(raw, IDB_KEY);
          tx.oncomplete = () => {
            db.close();
            resolve(true);
          };
          tx.onerror = () => {
            db.close();
            resolve(false);
          };
        } catch {
          resolve(false);
        }
      };
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function readIndexedDbSnapshot(): Promise<string | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, 'readonly');
          const getReq = tx.objectStore(IDB_STORE).get(IDB_KEY);
          getReq.onsuccess = () => {
            db.close();
            resolve(typeof getReq.result === 'string' ? getReq.result : null);
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export interface LocalVaultSaveResult {
  ok: boolean;
  mirroredToDocuments: boolean;
  locationLabel: string;
}

/**
 * 将完整专注数据与设置写入本机持久层：
 * - Android：同步写入应用私有保险库 + 手机公共目录 Documents/Continue/continue-backup.json
 * - Web/PWA：同步镜像至 IndexedDB，免疫局部缓存清理
 */
export async function saveSnapshotToLocalVault(
  payload: ContinueBackupPayload,
): Promise<LocalVaultSaveResult> {
  const raw = JSON.stringify(payload);

  if (detectRuntimePlatform() === 'capacitor') {
    try {
      const res = await NativeLocalVault.saveSnapshot({ payload: raw });
      return {
        ok: Boolean(res.ok),
        mirroredToDocuments: Boolean(res.mirroredToDocuments),
        locationLabel: res.mirroredToDocuments
          ? res.documentsPath || 'Documents/Continue/continue-backup.json'
          : '应用私有本地保险库',
      };
    } catch {
      return { ok: false, mirroredToDocuments: false, locationLabel: '本地存储' };
    }
  }

  const ok = await writeIndexedDbSnapshot(raw);
  return {
    ok,
    mirroredToDocuments: false,
    locationLabel: '浏览器 IndexedDB 本地保险库',
  };
}

/**
 * 合并多个本地候选快照（私有保险库 + Documents 公共目录），确保零记录丢失。
 */
export function mergeVaultCandidates(
  candidates: Array<ContinueBackupPayload | null>,
): ContinueBackupPayload | null {
  const valid = candidates.filter((item): item is ContinueBackupPayload => Boolean(item));
  if (valid.length === 0) return null;

  let mergedSessions = valid[0].sessions;
  let newest = valid[0];
  for (let i = 1; i < valid.length; i += 1) {
    mergedSessions = mergeFocusSessions(mergedSessions, valid[i].sessions);
    if (valid[i].exportedAt > newest.exportedAt) {
      newest = valid[i];
    }
  }

  return {
    ...newest,
    sessions: mergedSessions,
  };
}

/**
 * 冷启动读取本机持久化保险库中保存的最新快照。
 */
export async function loadSnapshotFromLocalVault(): Promise<ContinueBackupPayload | null> {
  if (detectRuntimePlatform() === 'capacitor') {
    try {
      const res = await NativeLocalVault.loadSnapshot();
      const priv = res.privatePayload ? parseBackupFile(res.privatePayload) : null;
      const pub = res.publicPayload ? parseBackupFile(res.publicPayload) : null;
      return mergeVaultCandidates([priv, pub]);
    } catch {
      return null;
    }
  }

  const raw = await readIndexedDbSnapshot();
  return raw ? parseBackupFile(raw) : null;
}

/**
 * 打开系统文件选择器（Android 预定位至 Documents/Continue），支持卸载重装后零权限一键恢复本机历史备份。
 */
export async function pickLocalDocumentsBackup(): Promise<{
  cancelled: boolean;
  payload: ContinueBackupPayload | null;
}> {
  if (detectRuntimePlatform() !== 'capacitor') {
    return { cancelled: true, payload: null };
  }
  const res = await NativeLocalVault.pickDocumentsBackup();
  if (res.cancelled || !res.payload) {
    return { cancelled: Boolean(res.cancelled), payload: null };
  }
  return {
    cancelled: false,
    payload: parseBackupFile(res.payload),
  };
}

let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;

export function scheduleLocalVaultAutoSave(
  buildPayload: () => ContinueBackupPayload,
  delayMs = 450,
): void {
  if (typeof window === 'undefined') return;
  if (autoSaveTimer !== null) {
    clearTimeout(autoSaveTimer);
  }
  autoSaveTimer = setTimeout(() => {
    autoSaveTimer = null;
    void saveSnapshotToLocalVault(buildPayload());
  }, delayMs);
}
