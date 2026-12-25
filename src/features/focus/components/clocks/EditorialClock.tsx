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
        'flex flex-col items-center justify-center w-full max-w-[520px] px-2 select-none',
        compact ? 'py-2' : 'min-h-[220px] sm:min-h-[280px] py-4',
      )}
    >
      <div
        className={cn(
          'tabular-nums font-extralight tracking-[-0.055em] leading-[0.95] text-[var(--ink-1)] flex items-baseline',
          compact
            ? 'text-[clamp(80px,36dvh,152px)]'
            : 'text-[clamp(84px,min(24vw,22dvh),180px)]',
        )}
      >
        {timeParts.map((part, idx) => (
          <span key={idx} className="inline-flex items-baseline">
            {idx > 0 && (
              <span className="mx-[0.04em] text-[var(--ink-3)] font-thin">
                :
              </span>
            )}
            <span>{part}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
