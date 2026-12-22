import { FOCUS_TAGS } from '@/domain/constants/presets';
import type { FocusSession } from '@/domain/models/focus';
import type { FocusTask } from '@/domain/models/task';
import { SCHEMA_VERSION, STORAGE_KEYS } from '@/infrastructure/storage/storageKeys';

export interface ContinueBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  sessions: FocusSession[];
  tasks: FocusTask[];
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
  tasks: FocusTask[];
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

export function parseBackupFile(rawText: string): ContinueBackupPayload | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<ContinueBackupPayload>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.sessions) ||
      !Array.isArray(parsed.tasks)
    ) {
      return null;
    }
    return {
      schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : SCHEMA_VERSION,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      sessions: parsed.sessions,
      tasks: parsed.tasks,
      settings: parsed.settings,
      sound: parsed.sound,
    };
  } catch {
    return null;
  }
}

export function createStarterTasks(): FocusTask[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'starter-1',
      title: '完成今日最核心的一件深度工作',
      tagId: 'coding',
      estimatedSessions: 3,
      completedSessions: 0,
      completed: false,
      priority: 'high',
      createdAt: now,
      completedAt: null,
    },
    {
      id: 'starter-2',
      title: '专注阅读 25 分钟并提炼一条洞察',
      tagId: 'learning',
      estimatedSessions: 1,
      completedSessions: 0,
      completed: false,
      priority: 'medium',
      createdAt: now,
      completedAt: null,
    },
    {
      id: 'starter-3',
      title: '整理明天的时间块与优先级',
      tagId: 'planning',
      estimatedSessions: 1,
      completedSessions: 0,
      completed: false,
      priority: 'low',
      createdAt: now,
      completedAt: null,
    },
  ];
}

/**
 * 生成 14 天逼真的演示专注数据，便于用户首次直观体验洞察图表（可随时清除）。
 */
export function generateDemoSessions(nowDate: Date = new Date()): FocusSession[] {
  const notes = [
    '状态很沉稳，中途几乎没有切屏',
    '拆解完关键模块接口，推进顺畅',
    '搭配雨夜与暖噪很快进入心流',
    '完成章节精读并整理了思维导图',
    '午后精力回升，节奏很舒适',
  ];
  const titles = [
    '架构模块重构与接口定义',
    '精读分布式系统论文笔记',
    '撰写本周复盘与下周目标',
    '打磨界面排版与交互细节',
    '整理项目文档与待办清单',
  ];

  const results: FocusSession[] = [];
  for (let dayOffset = 13; dayOffset >= 0; dayOffset -= 1) {
    // 偶尔模拟休息日，更接近真实曲线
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
        taskId: null,
        taskTitle: titles[(dayOffset + i) % titles.length],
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
