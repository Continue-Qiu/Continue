import { useEffect, useRef, useState, type WheelEvent as ReactWheelEvent } from 'react';
import type { ClockFaceProps } from '@/features/focus/components/clocks/types';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { cn } from '@/shared/utils/cn';
import { formatClockTime } from '@/shared/utils/time';

function FlipSegment({
  value,
  compact,
  label,
}: {
  value: string;
  compact: boolean;
  label: string;
}) {
  const prevRef = useRef(value);
  const [anim, setAnim] = useState<{ prev: string; curr: string; nonce: number } | null>(null);

  useEffect(() => {
    if (value !== prevRef.current) {
      const prev = prevRef.current;
      prevRef.current = value;
      setAnim((old) => ({ prev, curr: value, nonce: (old?.nonce ?? 0) + 1 }));
    }
  }, [value]);

  const cardSize = compact
    ? 'w-[clamp(76px,22dvh,104px)] h-[clamp(96px,28dvh,130px)] text-[clamp(44px,13dvh,64px)]'
    : 'w-[clamp(108px,min(28vw,19dvh),180px)] h-[clamp(132px,min(34vw,23dvh),216px)] text-[clamp(58px,min(15vw,10.5dvh),106px)]';

  const digitClass = 'tabular-nums font-medium tracking-[-0.04em] leading-none text-[var(--ink-1)]';

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className={cn(
          'relative rounded-2xl flip-perspective select-none',
          cardSize,
        )}
        style={{
          boxShadow: '0 14px 32px rgba(0, 0, 0, 0.34), inset 0 1px 0 var(--specular)',
        }}
      >
        {/* 静态上半：当前新值 */}
        <div className="absolute inset-x-0 top-0 h-1/2 overflow-hidden rounded-t-2xl bg-[var(--surface-2)] border border-[var(--hairline-strong)] border-b-0 flex items-end justify-center">
          <span className={cn(digitClass, 'translate-y-1/2')}>{value}</span>
        </div>

        {/* 静态下半：旧值（翻页期间）或当前值 */}
        <div className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden rounded-b-2xl bg-[var(--surface-1)] border border-[var(--hairline-strong)] border-t-0 flex items-start justify-center">
          <span className={cn(digitClass, '-translate-y-1/2')}>
            {anim ? anim.prev : value}
          </span>
        </div>

        {/* 翻页上半片：旧值向下折叠 */}
        {anim && (
          <div
            key={`top-${anim.nonce}`}
            className="flap-top-anim absolute inset-x-0 top-0 h-1/2 overflow-hidden rounded-t-2xl bg-[var(--surface-2)] border border-[var(--hairline-strong)] border-b-0 flex items-end justify-center z-10"
          >
            <span className={cn(digitClass, 'translate-y-1/2')}>{anim.prev}</span>
          </div>
        )}

        {/* 翻页下半片：新值展开覆盖 */}
        {anim && (
          <div
            key={`bot-${anim.nonce}`}
            onAnimationEnd={() => setAnim(null)}
            className="flap-bottom-anim absolute inset-x-0 bottom-0 h-1/2 overflow-hidden rounded-b-2xl bg-[var(--surface-1)] border border-[var(--hairline-strong)] border-t-0 flex items-start justify-center z-20"
          >
            <span className={cn(digitClass, '-translate-y-1/2')}>{anim.curr}</span>
          </div>
        )}

        {/* 中缝物理铰链线与侧边铆钉 */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] bg-[var(--surface-0)]/90 z-30 pointer-events-none"
        />
        <span
          aria-hidden="true"
          className="absolute -left-[2px] top-1/2 -translate-y-1/2 h-3.5 w-1 rounded-full bg-[var(--surface-3)] z-30"
        />
        <span
          aria-hidden="true"
          className="absolute -right-[2px] top-1/2 -translate-y-1/2 h-3.5 w-1 rounded-full bg-[var(--surface-3)] z-30"
        />
      </div>
      <span className="text-[10px] tracking-[0.16em] uppercase text-[var(--ink-3)]">{label}</span>
    </div>
  );
}

/**
 * 机械翻页钟（Split-Flap / Fliqlo 工业风格）
 */
export function FlipClock({
  formattedTime,
  phase,
  phaseLabel,
  status,
  progress,
  remainingMs,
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
  const parts = formattedTime.split(':');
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
        'flex flex-col items-center justify-center select-none',
        compact ? 'py-1' : 'min-h-[260px] sm:min-h-[312px] py-2',
      )}
    >
      <div className="flex items-center gap-1.5 mb-4">
        {isRunning && (
          <span
            className="h-1.5 w-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: accentColor }}
          />
        )}
        <span
          className="text-[10px] sm:text-[11px] font-medium tracking-[0.18em] uppercase"
          style={{ color: isRunning ? accentColor : 'var(--ink-3)' }}
        >
          {phaseLabel}
        </span>
      </div>

      <div className="flex items-start justify-center gap-2.5 sm:gap-3.5">
        {parts.length === 3 ? (
          <>
            <FlipSegment value={parts[0]} compact label="HR" />
            <div className={cn('h-[clamp(96px,28dvh,130px)] flex flex-col justify-center gap-2.5')}>
              <span className={cn('h-2 w-2 rounded-full bg-[var(--ink-3)]', isRunning && 'colon-blink')} />
              <span className={cn('h-2 w-2 rounded-full bg-[var(--ink-3)]', isRunning && 'colon-blink')} />
            </div>
            <FlipSegment value={parts[1]} compact label="MIN" />
            <div className={cn('h-[clamp(96px,28dvh,130px)] flex flex-col justify-center gap-2.5')}>
              <span className={cn('h-2 w-2 rounded-full bg-[var(--ink-3)]', isRunning && 'colon-blink')} />
              <span className={cn('h-2 w-2 rounded-full bg-[var(--ink-3)]', isRunning && 'colon-blink')} />
            </div>
            <FlipSegment value={parts[2]} compact label="SEC" />
          </>
        ) : (
          <>
            <FlipSegment value={parts[0] ?? '00'} compact={compact} label="MIN" />
            <div
              className={cn(
                'flex flex-col justify-center gap-3',
                compact ? 'h-[clamp(96px,28dvh,130px)]' : 'h-[clamp(132px,min(34vw,23dvh),216px)]',
              )}
            >
              <span
                className={cn(
                  'h-2 w-2 rounded-full transition-colors',
                  isRunning && 'colon-blink',
                )}
                style={{ backgroundColor: isRunning ? accentColor : 'var(--ink-3)' }}
              />
              <span
                className={cn(
                  'h-2 w-2 rounded-full transition-colors',
                  isRunning && 'colon-blink',
                )}
                style={{ backgroundColor: isRunning ? accentColor : 'var(--ink-3)' }}
              />
            </div>
            <FlipSegment value={parts[1] ?? '00'} compact={compact} label="SEC" />
          </>
        )}
      </div>

      {/* 底部极细进度槽与预计结束 */}
      <div className={cn('w-full max-w-[300px] sm:max-w-[340px] space-y-2.5', compact ? 'mt-3' : 'mt-6')}>
        <div className="h-[3px] w-full rounded-full bg-[var(--surface-3)] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`,
              backgroundColor: accentColor,
            }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-[var(--ink-3)] tabular-nums">
          <span>
            {isStopwatch
              ? '正计时'
              : finishClockText
                ? `预计 ${finishClockText} 结束`
                : '即将结束'}
          </span>
          {!isStopwatch && (
            <div className="flex items-center gap-1.5">
              {Array.from({ length: cyclesTotal }).map((_, idx) => (
                <span
                  key={idx}
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: idx < cycleCount ? accentColor : 'var(--hairline-strong)',
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
