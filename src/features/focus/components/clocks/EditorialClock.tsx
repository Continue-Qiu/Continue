import type { WheelEvent as ReactWheelEvent } from 'react';
import type { ClockFaceProps } from '@/features/focus/components/clocks/types';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { cn } from '@/shared/utils/cn';

/**
 * 极简巨幕排版钟（Swiss Editorial Typography，仅保留时间数字）
 */
export function EditorialClock({
  formattedTime,
  displayMs,
  phaseLabel,
  status,
  isStopwatch,
  compact = false,
  onAdjust,
}: ClockFaceProps) {
  const canWheel = status === 'idle' && !isStopwatch && Boolean(onAdjust);
  const isMinuteCadence = status === 'running' && displayMs >= 60_000;
  const timeParts = formattedTime.split(':');

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!canWheel || !onAdjust) return;
    onAdjust(event.deltaY < 0 ? (event.shiftKey ? 5 : 1) : event.shiftKey ? -5 : -1);
    triggerTactile('detent');
  };

  return (
    <div
      onWheel={handleWheel}
      role="timer"
      aria-label={`${phaseLabel} ${formattedTime}`}
      className={cn(
        'flex flex-col items-center justify-center w-full max-w-full px-3 select-none text-center',
        compact ? 'py-2' : 'min-h-[220px] sm:min-h-[280px] py-4',
      )}
    >
      <div
        className={cn(
          'tabular-nums font-extralight tracking-[0.015em] leading-[0.95] text-[var(--ink-1)] w-full flex items-baseline justify-center whitespace-nowrap',
          timeParts.length === 3
            ? compact
              ? 'text-[clamp(36px,calc(min(14vw,28dvh)*var(--clock-digit-scale,1)),min(16vw,38dvh,152px))]'
              : 'text-[clamp(38px,calc(min(14vw,19dvh)*var(--clock-digit-scale,1)),min(16vw,26dvh,172px))]'
            : compact
              ? 'text-[clamp(44px,calc(min(20vw,32dvh)*var(--clock-digit-scale,1)),min(24vw,44dvh,196px))]'
              : 'text-[clamp(46px,calc(min(20vw,21dvh)*var(--clock-digit-scale,1)),min(25vw,30dvh,228px))]',
        )}
      >
        {timeParts.map((part, idx) => (
          <span key={idx} className="inline-flex items-baseline justify-center">
            {idx > 0 && (
              <span
                className={cn(
                  'mx-[0.12em] text-[var(--ink-3)] font-thin',
                  isMinuteCadence && 'colon-calm-breath',
                )}
              >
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
