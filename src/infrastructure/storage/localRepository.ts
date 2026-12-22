import { FOCUS_TAGS } from '@/domain/constants/presets';
import type { FocusSession } from '@/domain/models/focus';
import { SCHEMA_VERSION, STORAGE_KEYS } from '@/infrastructure/storage/storageKeys';

export interface ContinueBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  sessions: FocusSession[];
  settings: unknown;
  sound: unknown;
}

export function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 隐私模式或存储配额已满时静默忽略
  }
}

export function clearAllStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    Object.values(STORAGE_KEYS).forEach((key) => {
      window.localStorage.removeItem(key);
    });
  } catch {
    // ignore
  }
}

export function buildBackupPayload(data: {
  sessions: FocusSession[];
  settings: unknown;
  sound: unknown;
}): ContinueBackupPayload {
  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    ...data,
  };
}

export function downloadBackupFile(payload: ContinueBackupPayload): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const datePart = new Date().toISOString().slice(0, 10);
  anchor.href = url;
  anchor.download = `continue-backup-${datePart}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/**
 * 兼容旧版备份文件（即使包含 tasks 字段也能安全解析核心专注数据）。
 */
export function parseBackupFile(rawText: string): ContinueBackupPayload | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<ContinueBackupPayload>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sessions)) {
      return null;
    }
    return {
      schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : SCHEMA_VERSION,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      sessions: parsed.sessions,
      settings: parsed.settings,
      sound: parsed.sound,
    };
  } catch {
    return null;
  }
}

/**
 * 生成 14 天演示专注数据，便于用户快速预览图表效果。
 */
export function generateDemoSessions(nowDate: Date = new Date()): FocusSession[] {
  const notes = [
    '状态很沉稳，中途几乎没有切屏',
    '搭配雨夜书房与暖噪很快进入心流',
    '完成章节精读并整理了核心笔记',
    '午后精力回升，节奏很舒适',
    '一气呵成收尾了关键段落',
  ];
  const intentions = [
    '深度架构推演与接口定稿',
    '精读技术论文与批注',
    '撰写本周复盘与思考',
    '打磨界面视觉细节',
    '安静呼吸与思绪清空',
  ];

  const results: FocusSession[] = [];
  for (let dayOffset = 13; dayOffset >= 0; dayOffset -= 1) {
    if (dayOffset === 9 || dayOffset === 4) continue;
    const count = dayOffset === 0 ? 2 : 1 + ((dayOffset * 3) % 3);
    for (let i = 0; i < count; i += 1) {
      const completed = new Date(
        nowDate.getFullYear(),
        nowDate.getMonth(),
        nowDate.getDate() - dayOffset,
        9 + i * 3,
        15 + (dayOffset % 4) * 10,
      );
      const durationMin = i % 2 === 0 ? 25 : 50;
      const started = new Date(completed.getTime() - durationMin * 60_000);
      const tag = FOCUS_TAGS[(dayOffset + i) % FOCUS_TAGS.length];

      results.push({
        id: `demo-${dayOffset}-${i}`,
        mode: durationMin === 50 ? 'deep' : 'pomodoro',
        phase: 'focus',
        tagId: tag.id,
        intention: intentions[(dayOffset + i) % intentions.length],
        durationSec: durationMin * 60,
        startedAt: started.toISOString(),
        completedAt: completed.toISOString(),
        rating: 4 + ((dayOffset + i) % 2),
        note: notes[(dayOffset + i) % notes.length],
      });
    }
  }

  return results.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}
