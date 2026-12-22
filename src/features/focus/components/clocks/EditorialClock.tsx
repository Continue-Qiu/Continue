import type { WheelEvent as ReactWheelEvent } from 'react';
import type { ClockFaceProps } from '@/features/focus/components/clocks/types';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { cn } from '@/shared/utils/cn';
import { formatClockTime } from '@/shared/utils/time';

/**
 * 极简巨幕排版钟（Swiss Editorial Typography）
 */
export function EditorialClock({
  formattedTime,
  remainingMs,
  progress,
  phase,
  phaseLabel,
  status,
  isStopwatch,
  cycleCount,
  cyclesTotal,
  compact = false,
  onAdjust,
}: ClockFaceProps) {
  const isBreak = phase !== 'focus';
  const isRunning = status === 'running';
  const canWheel = status === 'idle' && !isStopwatch && Boolean(onAdjust);
  const accentColor = isBreak ? 'var(--accent-break)' : 'var(--accent)';
  const clampedPct = Math.round(Math.max(0, Math.min(1, progress)) * 100);
  const timeParts = formattedTime.split(':');
  const finishClockText =
    !isStopwatch && remainingMs > 0 ? formatClockTime(Date.now() + remainingMs) : null;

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
        compact ? 'py-2' : 'min-h-[260px] sm:min-h-[320px] py-4',
      )}
    >
      <div className="flex items-center gap-2 mb-3 sm:mb-4">
        {isRunning && (
          <span
            className="h-1.5 w-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: accentColor }}
          />
        )}
        <span
          className="text-[11px] font-medium tracking-[0.22em] uppercase"
          style={{ color: isRunning ? accentColor : 'var(--ink-3)' }}
        >
          {phaseLabel}
        </span>
      </div>

      {/* 超大极细瑞士等宽字标 */}
      <div
        className={cn(
          'tabular-nums font-extralight tracking-[-0.055em] leading-[0.95] text-[var(--ink-1)] flex items-baseline',
          compact
            ? 'text-[clamp(64px,22dvh,96px)]'
            : 'text-[clamp(80px,min(22vw,17dvh),168px)]',
        )}
      >
        {timeParts.map((part, idx) => (
          <span key={idx} className="inline-flex items-baseline">
            {idx > 0 && (
              <span
                className={cn(
                  'mx-[0.04em] text-[var(--ink-3)] font-thin',
                  isRunning && 'colon-blink',
                )}
              >
                :
              </span>
            )}
            <span>{part}</span>
          </span>
        ))}
      </div>

      {/* 水平精密刻度标尺 */}
      <div className={cn('w-full max-w-[400px] space-y-2.5', compact ? 'mt-5' : 'mt-8 sm:mt-10')}>
        <div className="relative h-[2px] w-full bg-[var(--hairline-strong)]">
          <div
            className="absolute inset-y-0 left-0 transition-all duration-300"
            style={{
              width: `${clampedPct}%`,
              backgroundColor: accentColor,
            }}
          />
          <span
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface-0)] transition-all duration-300"
            style={{
              left: `${clampedPct}%`,
              backgroundColor: accentColor,
            }}
          />
        </div>

        <div className="flex items-center justify-between text-[11px] text-[var(--ink-3)] tabular-nums">
          <span>
            {isStopwatch
              ? '正计时进行中'
              : finishClockText
                ? `预计 ${finishClockText} 结束`
                : '即将结束'}
          </span>
          <div className="flex items-center gap-3">
            {!isStopwatch && (
              <span className="inline-flex items-center gap-1">
                {Array.from({ length: cyclesTotal }).map((_, idx) => (
                  <span
                    key={idx}
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: idx < cycleCount ? accentColor : 'var(--hairline-strong)',
                    }}
                  />
                ))}
              </span>
            )}
            <span>{isStopwatch ? '∞' : `${clampedPct}%`}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
