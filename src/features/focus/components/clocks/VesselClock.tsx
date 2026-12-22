import type { WheelEvent as ReactWheelEvent } from 'react';
import type { ClockFaceProps } from '@/features/focus/components/clocks/types';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { cn } from '@/shared/utils/cn';
import { formatClockTime } from '@/shared/utils/time';

/**
 * 刻度容器钟（立式玻璃槽 + 液位余量指示）
 */
export function VesselClock({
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

  // 倒计时从 100% 液位缓缓下降；正计时随每小时循环上升
  const fillPercent = isStopwatch
    ? Math.max(4, Math.round(progress * 100))
    : status === 'idle'
      ? 100
      : Math.max(0, Math.round((1 - progress) * 100));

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
        'relative flex items-center justify-center select-none',
        compact ? 'w-[220px] h-[clamp(192px,68dvh,256px)]' : 'w-[clamp(210px,62vw,264px)] h-[clamp(256px,46dvh,348px)]',
      )}
    >
      {/* 立式容器外框 */}
      <div
        className="relative w-full h-full rounded-[32px] surface-card border border-[var(--hairline-strong)] p-2.5 overflow-hidden"
        style={{
          boxShadow: 'inset 0 1px 0 var(--specular), 0 18px 42px rgba(0, 0, 0, 0.24)',
        }}
      >
        <div className="relative w-full h-full rounded-[22px] surface-well overflow-hidden">
          {/* 动态液位层 */}
          <div
            className="absolute inset-x-0 bottom-0 transition-all duration-500 ease-out"
            style={{
              height: `${fillPercent}%`,
              backgroundColor: accentColor,
              opacity: status === 'idle' ? 0.14 : 0.22,
            }}
          />
          {/* 液面锐利高光线 */}
          <div
            className="absolute inset-x-0 h-[2px] transition-all duration-500 ease-out"
            style={{
              bottom: `${fillPercent}%`,
              backgroundColor: accentColor,
              opacity: fillPercent <= 1 ? 0 : 0.88,
            }}
          />

          {/* 右侧精密量杯刻度 */}
          <svg
            viewBox="0 0 24 100"
            preserveAspectRatio="none"
            className="absolute right-2.5 top-5 bottom-5 w-4 h-[calc(100%-40px)] pointer-events-none"
            aria-hidden="true"
          >
            {Array.from({ length: 11 }).map((_, idx) => {
              const y = idx * 10;
              const isMajor = idx % 5 === 0;
              return (
                <line
                  key={idx}
                  x1={isMajor ? 4 : 11}
                  y1={y}
                  x2={22}
                  y2={y}
                  stroke={isMajor ? 'var(--tick-major)' : 'var(--tick-inactive)'}
                  strokeWidth={isMajor ? 1.1 : 0.7}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
          </svg>

          {/* 居中信息读数 */}
          <div className="relative z-10 h-full flex flex-col items-center justify-between py-6 px-5 text-center">
            <div className="flex items-center gap-1.5">
              {isRunning && (
                <span
                  className="h-1.5 w-1.5 rounded-full animate-pulse"
                  style={{ backgroundColor: accentColor }}
                />
              )}
              <span
                className="text-[10px] font-medium tracking-[0.18em] uppercase"
                style={{ color: isRunning ? accentColor : 'var(--ink-3)' }}
              >
                {phaseLabel}
              </span>
            </div>

            <div className="flex flex-col items-center">
              <div
                className={cn(
                  'tabular-nums font-light tracking-[-0.04em] leading-none text-[var(--ink-1)] flex items-baseline',
                  compact ? 'text-[38px]' : 'text-[46px] sm:text-[52px]',
                )}
              >
                {timeParts.map((part, idx) => (
                  <span key={idx} className="inline-flex items-baseline">
                    {idx > 0 && (
                      <span
                        className={cn(
                          'mx-[1px] text-[var(--ink-3)] font-extralight',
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
              <span className="text-[11px] text-[var(--ink-3)] tabular-nums mt-2.5">
                {isStopwatch
                  ? `${fillPercent}% / h`
                  : finishClockText
                    ? `余 ${fillPercent}% · ${finishClockText}`
                    : '即将结束'}
              </span>
            </div>

            {!isStopwatch ? (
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
            ) : (
              <span className="text-[10px] tracking-[0.14em] text-[var(--ink-3)]">FLOW</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
