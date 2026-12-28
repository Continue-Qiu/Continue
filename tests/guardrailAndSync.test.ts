import { beforeEach, describe, expect, it } from 'vitest';
import { FOCUS_MODES } from '@/domain/constants/presets';
import { getSceneVideoRemoteUrls } from '@/domain/constants/sceneVideos';
import {
  GUARDRAIL_GENTLE_DELAY_MS,
  GUARDRAIL_STRICT_PAUSE_MS,
  evaluateGuardrailReturn,
} from '@/domain/engine/focusGuardrail';
import type { FocusSession } from '@/domain/models/focus';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { sanitizeGuardrailMode } from '@/features/settings/preferences';
import {
  extractPersistedSettings,
  useSettingsStore,
} from '@/features/settings/store/useSettingsStore';
import { formatBytesCompact } from '@/infrastructure/media/sceneVideoCache';
import { buildBackupPayload, parseBackupFile } from '@/infrastructure/storage/localRepository';
import { mergeVaultCandidates } from '@/infrastructure/storage/localVault';
import {
  buildBasicAuthHeader,
  decodeBackupSnapshot,
  encodeBackupSnapshot,
  mergeFocusSessions,
  normalizeWebDavTargetUrl,
} from '@/infrastructure/sync/webdavSync';
import {
  compareSemver,
  formatTransferSize,
  formatTransferSpeed,
} from '@/platform/appUpdater';

describe('P0-1 / P1 — 按需视频镜像、专注护栏与 WebDAV 无账号同步', () => {
  beforeEach(() => {
    useSettingsStore.getState().resetDefaults();
  });

  it('实景视频按需远端镜像地址按优先级排列并安全格式化体积', () => {
    const urls = getSceneVideoRemoteUrls('rainy-study');
    expect(urls).toHaveLength(3);
    expect(urls[0]).toMatch(/^https:\/\/cdn\.jsdelivr\.net\/.*\/rainy-study\.mp4$/);
    expect(urls[1]).toMatch(/^https:\/\/raw\.githubusercontent\.com\/.*\/rainy-study\.mp4$/);
    expect(urls[2]).toBe('http://124.220.160.104/videos/rainy-study.mp4');
    expect(getSceneVideoRemoteUrls('unknown-id')).toEqual([]);

    expect(formatBytesCompact(0)).toBe('0 MB');
    expect(formatBytesCompact(512 * 1024)).toBe('512 KB');
    expect(formatBytesCompact(4 * 1024 * 1024)).toBe('4.0 MB');
  });

  it('专注护栏准确评估离开时长对应的温和提醒与严格自动暂停', () => {
    expect(evaluateGuardrailReturn('off', 60_000)).toBe('none');
    expect(evaluateGuardrailReturn('gentle', GUARDRAIL_GENTLE_DELAY_MS - 1)).toBe('none');
    expect(evaluateGuardrailReturn('gentle', GUARDRAIL_GENTLE_DELAY_MS)).toBe('gentle_nudge');
    expect(evaluateGuardrailReturn('gentle', 60_000)).toBe('gentle_nudge');
    expect(evaluateGuardrailReturn('strict', GUARDRAIL_GENTLE_DELAY_MS)).toBe('gentle_nudge');
    expect(evaluateGuardrailReturn('strict', GUARDRAIL_STRICT_PAUSE_MS - 1)).toBe('gentle_nudge');
    expect(evaluateGuardrailReturn('strict', GUARDRAIL_STRICT_PAUSE_MS)).toBe('strict_pause');
    expect(evaluateGuardrailReturn('strict', Number.NaN)).toBe('none');
  });

  it('专注护栏模式写入持久化设置、拒绝非法值并支持备份往返', () => {
    const store = useSettingsStore.getState();
    expect(store.guardrailMode).toBe('off');
    expect(sanitizeGuardrailMode('invalid', 'off')).toBe('off');

    store.setGuardrailMode('strict');
    expect(useSettingsStore.getState().guardrailMode).toBe('strict');

    const backup = buildBackupPayload({
      sessions: [],
      sound: {},
      settings: extractPersistedSettings(useSettingsStore.getState()),
    });
    store.resetDefaults();
    expect(useSettingsStore.getState().guardrailMode).toBe('off');

    const parsed = parseBackupFile(JSON.stringify(backup));
    store.hydrate(parsed?.settings as Parameters<typeof store.hydrate>[0]);
    expect(useSettingsStore.getState().guardrailMode).toBe('strict');
  });

  it('WebDAV URL 规范化、UTF-8 Basic 认证与跨端文本快照编解码正确', () => {
    expect(normalizeWebDavTargetUrl('https://dav.jianguoyun.com/dav/Continue/')).toBe(
      'https://dav.jianguoyun.com/dav/Continue/continue-sync.json',
    );
    expect(normalizeWebDavTargetUrl('https://nas.local/webdav/backup')).toBe(
      'https://nas.local/webdav/backup/continue-sync.json',
    );
    expect(normalizeWebDavTargetUrl('https://nas.local/webdav/my.json')).toBe(
      'https://nas.local/webdav/my.json',
    );
    expect(normalizeWebDavTargetUrl('ftp://invalid.host/file')).toBe('');
    expect(normalizeWebDavTargetUrl('not-a-url')).toBe('');

    const auth = buildBasicAuthHeader('user@example.com', '密码123!');
    expect(auth.startsWith('Basic ')).toBe(true);
    expect(auth.length).toBeGreaterThan(10);

    const payload = buildBackupPayload({ sessions: [], settings: { theme: 'paper' }, sound: {} });
    const text = encodeBackupSnapshot(payload);
    const decoded = decodeBackupSnapshot(text);
    expect(decoded?.sessions).toEqual([]);
    expect((decoded?.settings as { theme?: string })?.theme).toBe('paper');
    expect(decodeBackupSnapshot('broken')).toBeNull();
  });

  it('双向合并专注记录按 ID 去重并按完成时间倒序排列', () => {
    const make = (id: string, completedAt: string, durationSec: number): FocusSession => ({
      id,
      mode: 'pomodoro',
      phase: 'focus',
      tagId: 'coding',
      durationSec,
      startedAt: completedAt,
      completedAt,
    });
    const local = [
      make('s-1', '2026-12-26T10:00:00.000Z', 1500),
      make('s-3', '2026-12-26T12:00:00.000Z', 3000),
    ];
    const remote = [
      make('s-1', '2026-12-26T10:00:00.000Z', 1200),
      make('s-2', '2026-12-26T11:00:00.000Z', 1500),
    ];
    const merged = mergeFocusSessions(local, remote);
    expect(merged.map((item) => item.id)).toEqual(['s-3', 's-2', 's-1']);
    // 相同 ID 以本地较新编辑为准
    expect(merged.find((item) => item.id === 's-1')?.durationSec).toBe(1500);
  });

  it('默认专注模式为正向计时，更新速率与体积格式化正确', () => {
    expect(FOCUS_MODES[0].id).toBe('flow');
    useFocusStore.getState().resetTimerToDefault();
    expect(useFocusStore.getState().snapshot).toMatchObject({
      mode: 'flow',
      phase: 'focus',
      status: 'idle',
      durationMs: 0,
    });

    expect(compareSemver('1.7.1', '1.7.0')).toBe(1);
    expect(compareSemver('v1.7.1', '1.7.1')).toBe(0);
    expect(formatTransferSize(5_510_389)).toBe('5.3 MB');
    expect(formatTransferSpeed(512 * 1024)).toBe('512 KB/s');
    expect(formatTransferSpeed(2.5 * 1024 * 1024)).toBe('2.5 MB/s');

    const a = buildBackupPayload({
      sessions: [
        {
          id: 'vault-1',
          mode: 'flow',
          phase: 'focus',
          tagId: 'coding',
          durationSec: 1200,
          startedAt: '2026-12-28T09:00:00.000Z',
          completedAt: '2026-12-28T09:20:00.000Z',
        },
      ],
      settings: { theme: 'obsidian' },
      sound: {},
    });
    const b = {
      ...buildBackupPayload({
        sessions: [
          {
            id: 'vault-2',
            mode: 'flow',
            phase: 'focus',
            tagId: 'writing',
            durationSec: 1800,
            startedAt: '2026-12-28T10:00:00.000Z',
            completedAt: '2026-12-28T10:30:00.000Z',
          },
        ],
        settings: { theme: 'forest' },
        sound: {},
      }),
      exportedAt: '2026-12-29T00:00:00.000Z',
    };
    const mergedVault = mergeVaultCandidates([a, null, b]);
    expect(mergedVault?.sessions.map((s) => s.id)).toEqual(['vault-2', 'vault-1']);
    expect((mergedVault?.settings as { theme?: string })?.theme).toBe('forest');
  });
});
