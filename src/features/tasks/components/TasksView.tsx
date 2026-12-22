import { Check, Minus, Play, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { FOCUS_TAGS } from '@/domain/constants/presets';
import type { FocusTask } from '@/domain/models/task';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { useTaskStore } from '@/features/tasks/store/useTaskStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { Button } from '@/shared/components/Button';
import { GlassCard } from '@/shared/components/GlassCard';
import { useToastStore } from '@/shared/store/useToastStore';
import { cn } from '@/shared/utils/cn';

interface TasksViewProps {
  onJumpToFocus: () => void;
}

export function TasksView({ onJumpToFocus }: TasksViewProps) {
  const tasks = useTaskStore((state) => state.tasks);
  const addTask = useTaskStore((state) => state.addTask);
  const toggleComplete = useTaskStore((state) => state.toggleComplete);
  const deleteTask = useTaskStore((state) => state.deleteTask);
  const clearCompleted = useTaskStore((state) => state.clearCompleted);
  const replaceTasks = useTaskStore((state) => state.replaceTasks);

  const activeTaskId = useFocusStore((state) => state.activeTaskId);
  const setActiveTask = useFocusStore((state) => state.setActiveTask);
  const pushToast = useToastStore((state) => state.push);

  const [title, setTitle] = useState('');
  const [tagId, setTagId] = useState(FOCUS_TAGS[0].id);
  const [estimatedSessions, setEstimatedSessions] = useState(2);
  const [filterTag, setFilterTag] = useState<string>('all');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    addTask({ title, tagId, estimatedSessions });
    setTitle('');
    triggerTactile('press');
    pushToast('已加入清单', 'success');
  };

  const handleToggle = (task: FocusTask) => {
    toggleComplete(task.id);
    triggerTactile(!task.completed ? 'complete' : 'detent');
  };

  const handleDeleteWithUndo = (task: FocusTask) => {
    const previous = [...tasks];
    deleteTask(task.id);
    if (activeTaskId === task.id) setActiveTask(null);
    triggerTactile('reset');
    pushToast(`已删除「${task.title.slice(0, 12)}」`, 'info', {
      action: {
        label: '撤销',
        onClick: () => {
          replaceTasks(previous);
          triggerTactile('detent');
        },
      },
    });
  };

  const handleFocusTask = (task: FocusTask) => {
    setActiveTask(task.id, task.tagId);
    triggerTactile('press');
    onJumpToFocus();
  };

  const filteredTasks =
    filterTag === 'all' ? tasks : tasks.filter((item) => item.tagId === filterTag);
  const pendingTasks = filteredTasks.filter((item) => !item.completed);
  const completedTasks = filteredTasks.filter((item) => item.completed);

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--ink-1)]">
            清单
          </h1>
          <p className="text-xs text-[var(--ink-3)] mt-1">
            将待办关联到专注计时，完成每轮自动累计。
          </p>
        </div>
        <span className="text-xs tabular-nums text-[var(--ink-3)]">
          待办 {tasks.filter((t) => !t.completed).length}
        </span>
      </div>

      {/* 手机/平板竖屏单列；平板横屏与桌面双栏 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-6 space-y-4">
      {/* 添加输入 */}
      <GlassCard className="p-4">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="输入接下来要推进的事..."
              className="flex-1 min-w-0 h-10 rounded-xl surface-well px-3.5 text-sm placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] outline-none"
            />
            <Button type="submit" variant="primary" size="md" className="min-h-[40px] h-10 rounded-xl" disabled={!title.trim()}>
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">添加</span>
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1">
              {FOCUS_TAGS.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => {
                    triggerTactile('detent');
                    setTagId(tag.id);
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[11px] border cursor-pointer transition-colors',
                    tagId === tag.id
                      ? 'border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink-1)] font-medium'
                      : 'border-transparent text-[var(--ink-3)] hover:text-[var(--ink-2)]',
                  )}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: tag.color }}
                  />
                  {tag.name}
                </button>
              ))}
            </div>

            {/* 实体步进器 */}
            <div className="inline-flex items-center gap-2 text-[11px] text-[var(--ink-3)]">
              <span>预计轮次</span>
              <div className="inline-flex items-center rounded-lg surface-well h-7 p-0.5 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (estimatedSessions > 1) {
                      triggerTactile('detent');
                      setEstimatedSessions((v) => v - 1);
                    }
                  }}
                  aria-label="减少轮次"
                  className="h-6 w-6 rounded-md inline-flex items-center justify-center hover:bg-[var(--surface-2)] text-[var(--ink-2)] cursor-pointer"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-5 text-center text-xs font-medium tabular-nums text-[var(--ink-1)]">
                  {estimatedSessions}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (estimatedSessions < 12) {
                      triggerTactile('detent');
                      setEstimatedSessions((v) => v + 1);
                    }
                  }}
                  aria-label="增加轮次"
                  className="h-6 w-6 rounded-md inline-flex items-center justify-center hover:bg-[var(--surface-2)] text-[var(--ink-2)] cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        </form>
      </GlassCard>

      {/* 分类筛选 */}
      <div className="flex items-center flex-nowrap lg:flex-wrap gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => {
            triggerTactile('detent');
            setFilterTag('all');
          }}
          className={cn(
            'h-7 px-3 rounded-lg text-xs whitespace-nowrap border cursor-pointer transition-colors',
            filterTag === 'all'
              ? 'bg-[var(--surface-2)] border-[var(--hairline-strong)] text-[var(--ink-1)] font-medium'
              : 'border-transparent text-[var(--ink-3)] hover:text-[var(--ink-2)]',
          )}
        >
          全部 {tasks.length}
        </button>
        {FOCUS_TAGS.map((tag) => {
          const count = tasks.filter((item) => item.tagId === tag.id).length;
          return (
            <button
              key={tag.id}
              type="button"
              onClick={() => {
                triggerTactile('detent');
                setFilterTag(tag.id);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-xs whitespace-nowrap border cursor-pointer transition-colors',
                filterTag === tag.id
                  ? 'bg-[var(--surface-2)] border-[var(--hairline-strong)] text-[var(--ink-1)] font-medium'
                  : 'border-transparent text-[var(--ink-3)] hover:text-[var(--ink-2)]',
              )}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tag.color }} />
              {tag.name} {count > 0 && <span className="tabular-nums opacity-70">{count}</span>}
            </button>
          );
        })}
      </div>

      {/* 进行中分组（单一大表面 + 清晰分割线） */}
        </div>

        <div className="lg:col-span-7 space-y-5">
      {pendingTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--hairline-strong)] p-9 text-center text-xs text-[var(--ink-3)]">
          暂无待办事项。
        </div>
      ) : (
        <GlassCard className="p-0 overflow-hidden divide-y divide-[var(--hairline)]">
          {pendingTasks.map((task) => {
            const tag = FOCUS_TAGS.find((item) => item.id === task.tagId);
            const isActive = task.id === activeTaskId;
            return (
              <div
                key={task.id}
                className={cn(
                  'relative px-4 py-3.5 flex items-center justify-between gap-3 transition-colors group',
                  isActive ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--surface-2)]/45',
                )}
              >
                {isActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--accent)]" />
                )}

                <div className="flex items-start gap-3 min-w-0 flex-1 pl-0.5">
                  <button
                    type="button"
                    onClick={() => handleToggle(task)}
                    aria-label="标记完成"
                    className="mt-0.5 h-[18px] w-[18px] rounded-[5px] border border-[var(--hairline-strong)] hover:border-[var(--accent)] shrink-0 cursor-pointer transition-colors"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-[var(--ink-1)] font-medium break-words">
                      {task.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-1">
                      {tag && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-3)]">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: tag.color }}
                          />
                          {tag.name}
                        </span>
                      )}
                      <div className="inline-flex items-center gap-1" title="轮次进度">
                        {Array.from({
                          length: Math.max(task.estimatedSessions, task.completedSessions),
                        }).map((_, idx) => (
                          <span
                            key={idx}
                            className={cn(
                              'h-1.5 w-1.5 rounded-full',
                              idx < task.completedSessions
                                ? 'bg-[var(--accent)]'
                                : 'bg-[var(--surface-3)]',
                            )}
                          />
                        ))}
                        <span className="text-[11px] text-[var(--ink-3)] ml-1 tabular-nums">
                          {task.completedSessions}/{task.estimatedSessions}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant={isActive ? 'primary' : 'subtle'}
                    size="sm"
                    onClick={() => handleFocusTask(task)}
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span className="hidden sm:inline">{isActive ? '当前' : '专注'}</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleDeleteWithUndo(task)}
                    aria-label="删除任务"
                    className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[var(--ink-3)] opacity-70 sm:opacity-0 group-hover:opacity-100 hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer transition-all"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </GlassCard>
      )}

      {/* 已完成分组 */}
      {completedTasks.length > 0 && (
        <section className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[11px] font-medium tracking-wider uppercase text-[var(--ink-3)]">
              已完成 · {completedTasks.length}
            </span>
            <button
              type="button"
              onClick={() => {
                const previous = [...tasks];
                clearCompleted();
                triggerTactile('reset');
                pushToast('已清空已完成事项', 'info', {
                  action: {
                    label: '撤销',
                    onClick: () => replaceTasks(previous),
                  },
                });
              }}
              className="text-[11px] text-[var(--ink-3)] hover:text-[var(--danger)] cursor-pointer transition-colors"
            >
              清除
            </button>
          </div>
          <div className="rounded-2xl border border-[var(--hairline)] divide-y divide-[var(--hairline)] overflow-hidden opacity-75">
            {completedTasks.map((task) => (
              <div
                key={task.id}
                className="px-4 py-3 bg-[var(--surface-1)]/60 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggle(task)}
                    aria-label="恢复未完成"
                    className="h-[18px] w-[18px] rounded-[5px] bg-[var(--accent-break)] text-[var(--surface-0)] inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Check className="h-3 w-3 stroke-[3]" />
                  </button>
                  <span className="text-sm line-through text-[var(--ink-3)] truncate">
                    {task.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteWithUndo(task)}
                  aria-label="删除任务"
                  className="h-7 w-7 rounded-md inline-flex items-center justify-center text-[var(--ink-3)] hover:text-[var(--danger)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
        </div>
      </div>
    </div>
  );
}
