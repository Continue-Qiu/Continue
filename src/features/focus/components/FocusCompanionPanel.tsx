import { Check, Plus, Power } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { FOCUS_TAGS, SOUND_PRESETS } from '@/domain/constants/presets';
import { calculateInsights } from '@/domain/engine/statsCalculator';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { useTaskStore } from '@/features/tasks/store/useTaskStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { GlassCard } from '@/shared/components/GlassCard';
import { cn } from '@/shared/utils/cn';

/**
 * 电脑宽屏专注搭档侧栏（>= 1280px 可折叠显示）
 * 集成今日统计摘要、待办速切/快添、以及一键声景预设。
 */
export function FocusCompanionPanel() {
  const [quickTitle, setQuickTitle] = useState('');

  const sessions = useFocusStore((state) => state.sessions);
  const activeTaskId = useFocusStore((state) => state.activeTaskId);
  const setActiveTask = useFocusStore((state) => state.setActiveTask);
  const tasks = useTaskStore((state) => state.tasks);
  const addTask = useTaskStore((state) => state.addTask);
  const toggleComplete = useTaskStore((state) => state.toggleComplete);

  const soundEnabled = useSoundStore((state) => state.enabled);
  const activePresetId = useSoundStore((state) => state.activePresetId);
  const toggleSound = useSoundStore((state) => state.toggleEnabled);
  const applyPreset = useSoundStore((state) => state.applyPreset);

  const summary = useMemo(() => calculateInsights(sessions, new Date(), FOCUS_TAGS), [sessions]);
  const pendingTasks = tasks.filter((item) => !item.completed).slice(0, 5);

  const handleQuickAdd = (event: FormEvent) => {
    event.preventDefault();
    if (!quickTitle.trim()) return;
    const created = addTask({
      title: quickTitle,
      tagId: useFocusStore.getState().activeTagId,
      estimatedSessions: 2,
    });
    setActiveTask(created.id, created.tagId);
    setQuickTitle('');
    triggerTactile('press');
  };

  return (
    <aside className="hidden xl:flex flex-col gap-4 w-[300px] shrink-0 py-6 pr-6">
      {/* 今日摘要 */}
      <GlassCard className="p-4">
        <div className="text-[10px] font-medium tracking-[0.14em] uppercase text-[var(--ink-3)] mb-3">
          今日概览
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <div className="text-lg font-medium tabular-nums text-[var(--ink-1)] leading-none">
              {summary.todayMinutes}
              <span className="text-[10px] text-[var(--ink-3)] ml-0.5">m</span>
            </div>
            <div className="text-[10px] text-[var(--ink-3)] mt-1">时长</div>
          </div>
          <div>
            <div className="text-lg font-medium tabular-nums text-[var(--ink-1)] leading-none">
              {summary.todaySessions}
            </div>
            <div className="text-[10px] text-[var(--ink-3)] mt-1">轮次</div>
          </div>
          <div>
            <div className="text-lg font-medium tabular-nums text-[var(--ink-1)] leading-none">
              {summary.currentStreak}
              <span className="text-[10px] text-[var(--ink-3)] ml-0.5">d</span>
            </div>
            <div className="text-[10px] text-[var(--ink-3)] mt-1">连续</div>
          </div>
        </div>
      </GlassCard>

      {/* 待办速切与快添 */}
      <GlassCard className="p-0 overflow-hidden flex flex-col">
        <div className="px-4 py-3 border-b border-[var(--hairline)] flex items-center justify-between">
          <span className="text-[10px] font-medium tracking-[0.14em] uppercase text-[var(--ink-3)]">
            当前待办
          </span>
          <span className="text-[10px] tabular-nums text-[var(--ink-3)]">
            {tasks.filter((t) => !t.completed).length}
          </span>
        </div>

        <form onSubmit={handleQuickAdd} className="p-3 border-b border-[var(--hairline)] flex gap-1.5">
          <input
            type="text"
            value={quickTitle}
            onChange={(event) => setQuickTitle(event.target.value)}
            placeholder="快速添加并锚定..."
            className="flex-1 min-w-0 h-8 rounded-lg surface-well px-2.5 text-xs placeholder:text-[var(--ink-3)] outline-none"
          />
          <button
            type="submit"
            disabled={!quickTitle.trim()}
            aria-label="添加任务"
            className="h-8 w-8 rounded-lg bg-[var(--surface-2)] border border-[var(--hairline-strong)] inline-flex items-center justify-center text-[var(--ink-1)] hover:bg-[var(--surface-3)] disabled:opacity-40 cursor-pointer shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </form>

        <div className="divide-y divide-[var(--hairline)]">
          {pendingTasks.length === 0 ? (
            <div className="px-4 py-6 text-center text-[11px] text-[var(--ink-3)]">
              暂无待办
            </div>
          ) : (
            pendingTasks.map((task) => {
              const active = task.id === activeTaskId;
              const tag = FOCUS_TAGS.find((t) => t.id === task.tagId);
              return (
                <div
                  key={task.id}
                  className={cn(
                    'relative px-3.5 py-2.5 flex items-center gap-2.5 transition-colors',
                    active ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--surface-2)]/45',
                  )}
                >
                  {active && (
                    <span className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full bg-[var(--accent)]" />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      toggleComplete(task.id);
                      triggerTactile('complete');
                    }}
                    aria-label="完成"
                    className="h-4 w-4 rounded-[4px] border border-[var(--hairline-strong)] hover:border-[var(--accent)] shrink-0 inline-flex items-center justify-center cursor-pointer"
                  >
                    {task.completed && <Check className="h-2.5 w-2.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerTactile('detent');
                      setActiveTask(task.id, task.tagId);
                    }}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="text-xs text-[var(--ink-1)] truncate">{task.title}</div>
                    <div className="text-[10px] text-[var(--ink-3)] flex items-center gap-1.5 mt-0.5 tabular-nums">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: tag?.color ?? 'var(--ink-3)' }}
                      />
                      <span>{task.completedSessions}/{task.estimatedSessions}</span>
                    </div>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </GlassCard>

      {/* 声景快捷预设 */}
      <GlassCard className="p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-medium tracking-[0.14em] uppercase text-[var(--ink-3)]">
            声景
          </span>
          <button
            type="button"
            onClick={() => {
              triggerTactile('press');
              void toggleSound();
            }}
            className={cn(
              'h-6 px-2 rounded-md inline-flex items-center gap-1 text-[10px] border cursor-pointer transition-colors',
              soundEnabled
                ? 'bg-[var(--accent-break-soft)] border-[var(--accent-break)]/40 text-[var(--accent-break)]'
                : 'border-[var(--hairline)] text-[var(--ink-3)] hover:text-[var(--ink-2)]',
            )}
          >
            <Power className="h-2.5 w-2.5" />
            {soundEnabled ? '开启' : '静音'}
          </button>
        </div>

        <div className="space-y-1.5">
          {SOUND_PRESETS.map((preset) => {
            const active = soundEnabled && activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  triggerTactile('detent');
                  void applyPreset(preset.id);
                }}
                className={cn(
                  'w-full px-3 py-2 rounded-lg text-left border cursor-pointer transition-colors flex items-center justify-between',
                  active
                    ? 'bg-[var(--surface-2)] border-[var(--accent)]/50 text-[var(--ink-1)]'
                    : 'bg-transparent border-[var(--hairline)] text-[var(--ink-2)] hover:bg-[var(--surface-2)]/60',
                )}
              >
                <span className="text-xs font-medium">{preset.name}</span>
                <span className="text-[10px] text-[var(--ink-3)]">{preset.description.split(' · ')[0]}</span>
              </button>
            );
          })}
        </div>
      </GlassCard>
    </aside>
  );
}
