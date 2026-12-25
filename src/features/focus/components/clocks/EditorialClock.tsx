import type { WheelEvent as ReactWheelEvent } from 'react';
import type { ClockFaceProps } from '@/features/focus/components/clocks/types';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { cn } from '@/shared/utils/cn';

/**
 * 极简巨幕排版钟（Swiss Editorial Typography，仅保留时间数字）
 */
export function EditorialClock({
  formattedTime,
  status,
  isStopwatch,
  compact = false,
  onAdjust,
}: ClockFaceProps) {
  const canWheel = status === 'idle' && !isStopwatch && Boolean(onAdjust);
  const timeParts = formattedTime.split(':');

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!canWheel || !onAdjust) return;
    onAdjust(event.deltaY < 0 ? (event.shiftKey ? 5 : 1) : event.shiftKey ? -5 : -1);
    triggerTactile('detent');
  };

  return (
    <div
      onWheel={handleWheel}
      className={cn(
        'flex flex-col items-center justify-center w-full max-w-[min(82vw,calc(48dvh*1.618))] px-4 select-none',
        compact ? 'py-2' : 'min-h-[220px] sm:min-h-[280px] py-4',
      )}
    >
      <div
        className={cn(
          'tabular-nums font-extralight tracking-[0.015em] leading-[0.95] text-[var(--ink-1)] w-full flex items-baseline justify-between',
          compact
            ? 'text-[clamp(48px,calc(34dvh*var(--clock-digit-scale,1)),min(200px,46dvh))]'
            : 'text-[clamp(48px,calc(min(20vw,22dvh)*var(--clock-digit-scale,1)),min(232px,30dvh))]',
        )}
      >
        {timeParts.map((part, idx) => (
          <div key={idx} className="contents">
            {idx > 0 && (
              <span className="px-2 sm:px-4 text-[var(--ink-3)] font-thin">
                :
              </span>
            )}
            <span>{part}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
