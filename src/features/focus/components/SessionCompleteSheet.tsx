import { Check } from 'lucide-react';
import { useState } from 'react';
import { FOCUS_TAGS } from '@/domain/constants/presets';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { Button } from '@/shared/components/Button';
import { Sheet } from '@/shared/components/Sheet';
import { useToastStore } from '@/shared/store/useToastStore';
import { cn } from '@/shared/utils/cn';
import { formatMinutesCn } from '@/shared/utils/time';

export function SessionCompleteSheet() {
  const pendingReview = useFocusStore((state) => state.pendingReview);
  const savePendingReview = useFocusStore((state) => state.savePendingReview);
  const discardPendingReview = useFocusStore((state) => state.discardPendingReview);
  const autoStartBreak = useSettingsStore((state) => state.autoStartBreak);
  const pushToast = useToastStore((state) => state.push);

  const [rating, setRating] = useState(4);
  const [note, setNote] = useState('');

  if (!pendingReview) return null;

  const tag = FOCUS_TAGS.find((item) => item.id === pendingReview.tagId);
  const minutes = Math.max(1, Math.round(pendingReview.durationSec / 60));

  const handleSave = (startNext: boolean) => {
    triggerTactile('complete');
    savePendingReview(rating, note, startNext);
    setNote('');
    setRating(4);
    pushToast(startNext ? '已记录，休息计时开始' : '已保存到专注记录', 'success');
  };

  return (
    <Sheet
      open={Boolean(pendingReview)}
      onClose={() => handleSave(false)}
      title="完成本轮专注"
    >
      <div className="space-y-5">
        <div className="rounded-xl p-4 surface-well flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-10 w-10 rounded-full bg-[var(--accent-break-soft)] text-[var(--accent-break)] flex items-center justify-center shrink-0">
              <Check className="h-5 w-5 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <div className="text-xl font-medium text-[var(--ink-1)] tabular-nums leading-tight">
                {pendingReview.durationSec < 60
                  ? `${pendingReview.durationSec} 秒`
                  : formatMinutesCn(minutes)}
              </div>
              <div className="text-xs text-[var(--ink-3)] mt-0.5 truncate">
                {pendingReview.taskTitle ?? tag?.name ?? '自由专注'}
              </div>
            </div>
          </div>

          {tag && (
            <span className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-md bg-[var(--surface-2)] text-[var(--ink-2)] shrink-0">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: tag.color }}
              />
              {tag.name}
            </span>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-[var(--ink-2)]">投入度评分</span>
            <span className="text-[11px] text-[var(--ink-3)] tabular-nums">{rating} / 5</span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  triggerTactile('detent');
                  setRating(value);
                }}
                className={cn(
                  'h-10 rounded-xl text-sm font-medium tabular-nums border cursor-pointer transition-all',
                  value === rating
                    ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]'
                    : value < rating
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)]/25 text-[var(--ink-1)]'
                      : 'bg-[var(--surface-2)] border-[var(--hairline)] text-[var(--ink-3)] hover:text-[var(--ink-1)]',
                )}
              >
                {value}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="session-note-input"
            className="block text-xs text-[var(--ink-2)] mb-2"
          >
            简短备注（可选）
          </label>
          <textarea
            id="session-note-input"
            rows={2}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="记下进展，方便下一轮接续..."
            className="w-full rounded-xl surface-well px-3.5 py-2.5 text-sm placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] outline-none resize-none"
          />
        </div>

        <div className="flex gap-2.5">
          <Button
            variant="primary"
            className="flex-1"
            onClick={() => handleSave(true || autoStartBreak)}
          >
            {pendingReview.nextPhase === 'longBreak' ? '记录并长休' : '记录并短休'}
          </Button>
          <Button variant="secondary" onClick={() => handleSave(false)}>
            仅记录
          </Button>
        </div>

        <button
          type="button"
          onClick={discardPendingReview}
          className="w-full text-center text-[11px] text-[var(--ink-3)] hover:text-[var(--ink-2)] cursor-pointer transition-colors"
        >
          丢弃本次记录
        </button>
      </div>
    </Sheet>
  );
}
