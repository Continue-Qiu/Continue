import { Check, ClipboardCopy, ClipboardPaste, Cloud, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import {
  extractPersistedSettings,
  useSettingsStore,
} from '@/features/settings/store/useSettingsStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import {
  buildBackupPayload,
  type ContinueBackupPayload,
} from '@/infrastructure/storage/localRepository';
import {
  decodeBackupSnapshot,
  encodeBackupSnapshot,
  loadWebDavConfig,
  saveWebDavConfig,
  syncWithWebDav,
  testWebDavConnection,
  type WebDavConfig,
} from '@/infrastructure/sync/webdavSync';
import { Button } from '@/shared/components/Button';
import { useToastStore } from '@/shared/store/useToastStore';
import { cn } from '@/shared/utils/cn';

function formatSyncTime(iso: string | null): string {
  if (!iso) return '尚未同步';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '尚未同步';
  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function collectCurrentPayload(): ContinueBackupPayload {
  const focus = useFocusStore.getState();
  const settings = useSettingsStore.getState();
  const sound = useSoundStore.getState();
  return buildBackupPayload({
    sessions: focus.sessions,
    settings: extractPersistedSettings(settings),
    sound: {
      masterVolume: sound.masterVolume,
      levels: sound.levels,
      activePresetId: sound.activePresetId,
      backdropPresetId: sound.backdropPresetId,
    },
  });
}

function applyRestoredPayload(payload: ContinueBackupPayload): void {
  const focus = useFocusStore.getState();
  const settings = useSettingsStore.getState();
  const sound = useSoundStore.getState();
  focus.replaceSessions(payload.sessions);
  if (payload.settings && typeof payload.settings === 'object') {
    settings.hydrate(payload.settings as Parameters<typeof settings.hydrate>[0]);
  }
  if (payload.sound && typeof payload.sound === 'object') {
    sound.hydrate(payload.sound as Parameters<typeof sound.hydrate>[0]);
  }
  focus.syncCustomDurations();
}

/**
 * 在完成一轮专注并保存记录后，如用户已开启 WebDAV 自动同步，则在后台静默执行一次双向合并同步。
 */
export async function triggerAutoWebDavSyncIfEnabled(): Promise<void> {
  const config = loadWebDavConfig();
  if (!config.autoSync || !config.url.trim()) return;
  const result = await syncWithWebDav(config, collectCurrentPayload());
  if (result.ok && result.mergedPayload && (result.addedFromRemote ?? 0) > 0) {
    useFocusStore.getState().replaceSessions(result.mergedPayload.sessions);
  }
}

export function WebDavSyncPanel() {
  const [config, setConfig] = useState<WebDavConfig>(() => loadWebDavConfig());
  const [busy, setBusy] = useState<'idle' | 'testing' | 'syncing'>('idle');
  const [statusHint, setStatusHint] = useState<{ ok: boolean; text: string } | null>(null);
  const [pasteBoxOpen, setPasteBoxOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const pushToast = useToastStore((state) => state.push);

  const updateField = <K extends keyof WebDavConfig>(key: K, value: WebDavConfig[K]) => {
    setConfig((prev) => {
      const next = { ...prev, [key]: value };
      saveWebDavConfig(next);
      return next;
    });
  };

  const handleTest = async () => {
    if (busy !== 'idle') return;
    triggerTactile('press');
    setBusy('testing');
    setStatusHint(null);
    try {
      saveWebDavConfig(config);
      const res = await testWebDavConnection(config);
      setStatusHint({ ok: res.ok, text: res.message });
      pushToast(res.message, res.ok ? 'success' : 'warning');
    } finally {
      setBusy('idle');
    }
  };

  const handleSyncNow = async () => {
    if (busy !== 'idle') return;
    triggerTactile('press');
    setBusy('syncing');
    setStatusHint(null);
    try {
      saveWebDavConfig(config);
      const res = await syncWithWebDav(config, collectCurrentPayload());
      if (res.ok && res.mergedPayload) {
        applyRestoredPayload(res.mergedPayload);
        setConfig((prev) => ({ ...prev, lastSyncedAt: res.syncedAt ?? new Date().toISOString() }));
        triggerTactile('complete');
        setStatusHint({ ok: true, text: res.message });
        pushToast(res.message, 'success');
      } else {
        setStatusHint({ ok: false, text: res.message });
        pushToast(res.message, 'warning');
      }
    } finally {
      setBusy('idle');
    }
  };

  const handleCopySnapshot = async () => {
    const raw = encodeBackupSnapshot(collectCurrentPayload());
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(raw);
        triggerTactile('complete');
        pushToast('已复制跨端同步快照到剪贴板，可在另一台设备粘贴恢复', 'success');
        return;
      }
    } catch {
      // fallback below
    }
    setPasteText(raw);
    setPasteBoxOpen(true);
    pushToast('请手动复制下方快照文本', 'info');
  };

  const handlePasteRestore = () => {
    const parsed = decodeBackupSnapshot(pasteText);
    if (!parsed) {
      pushToast('快照文本无效，请确认粘贴了完整 JSON', 'warning');
      return;
    }
    applyRestoredPayload(parsed);
    setPasteText('');
    setPasteBoxOpen(false);
    triggerTactile('complete');
    pushToast(`已从快照恢复 ${parsed.sessions.length} 条记录与偏好`, 'success');
  };

  return (
    <div className="space-y-4 border-t border-[var(--hairline)] pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cloud className="h-4 w-4 text-[var(--accent)]" />
          <span className="text-xs font-semibold text-[var(--ink-1)]">WebDAV 无账号云同步</span>
        </div>
        <span className="text-[10px] text-[var(--ink-3)] tabular-nums">
          上次同步：{formatSyncTime(config.lastSyncedAt)}
        </span>
      </div>

      <p className="text-[11px] leading-relaxed text-[var(--ink-3)]">
        支持坚果云、Nextcloud 或自建 NAS；凭据仅保存在本机，不会写入备份文件。双向同步按记录 ID 自动去重合并。
      </p>

      <div className="space-y-2.5">
        <input
          type="url"
          value={config.url}
          onChange={(e) => updateField('url', e.target.value)}
          placeholder="WebDAV 地址（如 https://dav.jianguoyun.com/dav/Continue/）"
          aria-label="WebDAV 服务器地址"
          className="w-full h-9 rounded-xl surface-well px-3 text-xs text-[var(--ink-1)] placeholder:text-[var(--ink-3)] outline-none focus:ring-1 focus:ring-[var(--accent)]"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={config.username}
            onChange={(e) => updateField('username', e.target.value)}
            placeholder="用户名 / 邮箱"
            aria-label="WebDAV 用户名"
            autoComplete="username"
            className="w-full h-9 rounded-xl surface-well px-3 text-xs text-[var(--ink-1)] placeholder:text-[var(--ink-3)] outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
          <input
            type="password"
            value={config.password}
            onChange={(e) => updateField('password', e.target.value)}
            placeholder="应用专用密码"
            aria-label="WebDAV 密码"
            autoComplete="current-password"
            className="w-full h-9 rounded-xl surface-well px-3 text-xs text-[var(--ink-1)] placeholder:text-[var(--ink-3)] outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          role="switch"
          aria-checked={config.autoSync}
          onClick={() => {
            triggerTactile('toggle');
            updateField('autoSync', !config.autoSync);
          }}
          className={cn(
            'h-8 px-3 rounded-full border text-[11px] font-medium inline-flex items-center gap-2 cursor-pointer transition-all',
            config.autoSync
              ? 'surface-panel border-[var(--accent)]/50 text-[var(--ink-1)]'
              : 'surface-well text-[var(--ink-3)] hover:text-[var(--ink-2)]',
          )}
        >
          <span
            className={cn(
              'h-2 w-2 rounded-full',
              config.autoSync ? 'bg-[var(--accent)]' : 'bg-[var(--ink-3)]/40',
            )}
          />
          完成专注后自动同步
        </button>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={busy !== 'idle'}
            onClick={() => void handleTest()}
          >
            {busy === 'testing' ? '测试中…' : '测试连接'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={busy !== 'idle'}
            onClick={() => void handleSyncNow()}
          >
            <RefreshCw className={cn('h-3.5 w-3.5', busy === 'syncing' && 'animate-spin')} />
            {busy === 'syncing' ? '同步中…' : '立即同步'}
          </Button>
        </div>
      </div>

      {statusHint && (
        <div
          className={cn(
            'rounded-xl px-3 py-2 text-[11px] flex items-center gap-2',
            statusHint.ok
              ? 'bg-[var(--accent-break-soft)] text-[var(--accent-break)]'
              : 'bg-[var(--danger-soft)] text-[var(--danger)]',
          )}
        >
          {statusHint.ok && <Check className="h-3.5 w-3.5 shrink-0" />}
          <span>{statusHint.text}</span>
        </div>
      )}

      {/* 快捷剪贴板快照迁移（无 WebDAV 时的局域网/跨端轻量通道） */}
      <div className="border-t border-[var(--hairline)] pt-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[var(--ink-2)]">跨端文本快照</span>
          <div className="flex flex-wrap gap-2">
            <Button variant="subtle" size="sm" onClick={() => void handleCopySnapshot()}>
              <ClipboardCopy className="h-3.5 w-3.5" />
              复制快照
            </Button>
            <Button
              variant="subtle"
              size="sm"
              onClick={() => {
                triggerTactile('detent');
                setPasteBoxOpen((open) => !open);
              }}
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              粘贴恢复
            </Button>
          </div>
        </div>

        {pasteBoxOpen && (
          <div className="space-y-2">
            <textarea
              rows={3}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="在此粘贴另一台设备复制的 Continue JSON 快照..."
              className="w-full rounded-xl surface-well p-3 text-[11px] font-mono text-[var(--ink-1)] placeholder:text-[var(--ink-3)] outline-none resize-none"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setPasteBoxOpen(false)}>
                取消
              </Button>
              <Button variant="primary" size="sm" onClick={handlePasteRestore}>
                确认恢复快照
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
