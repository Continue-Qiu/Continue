import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { FOCUS_TAGS } from '@/domain/constants/presets';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { useTaskStore } from '@/features/tasks/store/useTaskStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { Sheet } from '@/shared/components/Sheet';
import { cn } from '@/shared/utils/cn';

export function ActiveTaskPill() {
  const [open, setOpen] = useState(false);
  const activeTaskId = useFocusStore((state) => state.activeTaskId);
  const activeTagId = useFocusStore((state) => state.activeTagId);
  const setActiveTask = useFocusStore((state) => state.setActiveTask);
  const setActiveTag = useFocusStore((state) => state.setActiveTag);
  const tasks = useTaskStore((state) => state.tasks);

  const activeTasks = tasks.filter((item) => !item.completed);
  const currentTask = activeTasks.find((item) => item.id === activeTaskId);
  const currentTag = FOCUS_TAGS.find((item) => item.id === activeTagId) ?? FOCUS_TAGS[0];

  return (
    <>
      <button
        type="button"
        onClick={() => {
          triggerTactile('detent');
          setOpen(true);
        }}
        className="group max-w-[90vw] sm:max-w-md inline-flex items-center gap-2 h-8 px-3 rounded-lg hover:bg-[var(--surface-1)] border border-transparent hover:border-[var(--hairline)] cursor-pointer transition-all"
      >
        <span
          className="h-2 w-2 rounded-full shrink-0"
          style={{ backgroundColor: currentTag.color }}
        />
        <span className="text-xs text-[var(--ink-2)] group-hover:text-[var(--ink-1)] truncate transition-colors">
          {currentTask ? currentTask.title : currentTag.name}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-[var(--ink-3)] shrink-0" />
      </button>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="关联专注目标"
        subtitle="选择分类标签，或绑定一条待办自动累计轮次。"
      >
        <div className="space-y-5">
          <div>
            <div className="text-[11px] font-medium text-[var(--ink-3)] mb-2.5">分类</div>
            <div className="flex flex-wrap gap-1.5">
              {FOCUS_TAGS.map((tag) => {
                const selected = tag.id === activeTagId;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => {
                      triggerTactile('detent');
                      setActiveTag(tag.id);
                    }}
                    className={cn(
                      'inline-flex items-center gap-2 h-8 px-3 rounded-lg text-xs border cursor-pointer transition-all',
                      selected
                        ? 'border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink-1)] font-medium'
                        : 'border-[var(--hairline)] bg-transparent text-[var(--ink-2)] hover:bg-[var(--surface-2)]',
                    )}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: tag.color }}
                    />
                    {tag.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-medium text-[var(--ink-3)]">待办事项</span>
              {activeTaskId && (
                <button
                  type="button"
                  onClick={() => {
                    triggerTactile('detent');
                    setActiveTask(null);
                    setOpen(false);
                  }}
                  className="text-[11px] text-[var(--ink-3)] hover:text-[var(--ink-1)] cursor-pointer"
                >
                  解除关联
                </button>
              )}
            </div>

            {activeTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--hairline-strong)] p-5 text-center text-xs text-[var(--ink-3)]">
                暂无待办，可在「清单」中添加。
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--hairline)] divide-y divide-[var(--hairline)] overflow-hidden max-h-60 calm-scroll">
                {activeTasks.map((task) => {
                  const tag = FOCUS_TAGS.find((item) => item.id === task.tagId);
                  const selected = task.id === activeTaskId;
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => {
                        triggerTactile('detent');
                        setActiveTask(task.id, task.tagId);
                        setOpen(false);
                      }}
                      className={cn(
                        'w-full flex items-center justify-between gap-3 px-3.5 py-3 text-left cursor-pointer transition-colors',
                        selected
                          ? 'bg-[var(--accent-soft)]'
                          : 'bg-[var(--surface-1)] hover:bg-[var(--surface-2)]',
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: tag?.color ?? 'var(--ink-3)' }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm text-[var(--ink-1)] truncate">
                            {task.title}
                          </div>
                          <div className="text-[11px] text-[var(--ink-3)] mt-0.5 tabular-nums">
                            {tag?.name ?? '未分类'} · {task.completedSessions}/{task.estimatedSessions} 轮
                          </div>
                        </div>
                      </div>
                      {selected && (
                        <Check className="h-4 w-4 text-[var(--accent)] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </Sheet>
    </>
  );
}
