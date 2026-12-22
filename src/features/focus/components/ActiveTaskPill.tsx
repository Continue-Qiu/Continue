import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { FOCUS_TAGS } from '@/domain/constants/presets';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { Button } from '@/shared/components/Button';
import { Sheet } from '@/shared/components/Sheet';
import { cn } from '@/shared/utils/cn';

/**
 * 极简专注标签与一句话意图胶囊（替代旧版待办清单模块）
 */
export function ActiveTaskPill() {
  const [open, setOpen] = useState(false);
  const activeTagId = useFocusStore((state) => state.activeTagId);
  const intention = useFocusStore((state) => state.intention);
  const setActiveTag = useFocusStore((state) => state.setActiveTag);
  const setIntention = useFocusStore((state) => state.setIntention);

  const currentTag = FOCUS_TAGS.find((item) => item.id === activeTagId) ?? FOCUS_TAGS[0];

  return (
    <>
      <button
        type="button"
        onClick={() => {
          triggerTactile('detent');
          setOpen(true);
        }}
        className="group max-w-[88vw] sm:max-w-sm inline-flex items-center gap-2 h-8 px-3 rounded-full hover:bg-[var(--surface-1)] border border-transparent hover:border-[var(--hairline)] cursor-pointer transition-all"
      >
        <span
          className="h-2 w-2 rounded-full shrink-0"
          style={{ backgroundColor: currentTag.color }}
        />
        <span className="text-xs text-[var(--ink-2)] group-hover:text-[var(--ink-1)] truncate transition-colors">
          {intention.trim() ? intention : currentTag.name}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-[var(--ink-3)] shrink-0" />
      </button>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="本次专注"
        subtitle="选一个分类，或写下一句话聚焦此刻。"
      >
        <div className="space-y-5">
          <div>
            <div className="text-[11px] font-medium text-[var(--ink-3)] mb-2.5">分类标签</div>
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
            <label
              htmlFor="focus-intention-input"
              className="block text-[11px] font-medium text-[var(--ink-3)] mb-2"
            >
              一句话意图（可选）
            </label>
            <input
              id="focus-intention-input"
              type="text"
              value={intention}
              onChange={(event) => setIntention(event.target.value)}
              placeholder="例如：精读第三章 / 重构核心模块..."
              maxLength={48}
              className="w-full h-10 rounded-xl surface-well px-3.5 text-sm placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] outline-none"
            />
          </div>

          <div className="flex gap-2.5">
            <Button variant="primary" className="flex-1" onClick={() => setOpen(false)}>
              完成
            </Button>
            {intention && (
              <Button
                variant="ghost"
                onClick={() => {
                  triggerTactile('reset');
                  setIntention('');
                }}
              >
                清空
              </Button>
            )}
          </div>
        </div>
      </Sheet>
    </>
  );
}
