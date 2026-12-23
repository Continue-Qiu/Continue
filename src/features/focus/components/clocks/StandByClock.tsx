import type { WheelEvent as ReactWheelEvent } from 'react';
import type { ClockFaceProps } from '@/features/focus/components/clocks/types';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { cn } from '@/shared/utils/cn';
import { formatClockTime } from '@/shared/utils/time';

/**
 * iOS 待机模式（StandBy）风格超大数字表盘
 * - 复用现有计时状态与更新逻辑，零额外定时器或 RAF
 * - 横屏 / 桌面端：单行超大圆润数字铺满视觉中心
 * - 手机 / 平板竖屏：双行上下大字叠排，不溢出、不遮挡安全区与底部胶囊操作区
 * - 专注运行态自动弱化次要文字与边框，保留极简胶囊进度条
 */
export function StandByClock({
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
  const isPaused = status === 'paused';
  const canWheel = status === 'idle' && !isStopwatch && Boolean(onAdjust);
  const accentColor = isBreak ? 'var(--accent-break)' : 'var(--accent)';
  const clampedRatio = Math.max(0, Math.min(1, progress));

  const rawParts = formattedTime.split(':');
  const hasHours = rawParts.length === 3;
  // 竖屏双行叠排：60 分钟以上显示「小时 / 分钟」双行 + 右下角秒数微标；60 分钟内显示「分钟 / 秒数」双行
  const topPair = hasHours ? rawParts[0].padStart(2, '0') : (rawParts[0] ?? '00');
  const bottomPair = hasHours ? (rawParts[1] ?? '00') : (rawParts[1] ?? '00');
  const trailingSeconds = hasHours ? (rawParts[2] ?? '00') : null;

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
      data-compact={compact ? 'true' : undefined}
      role="timer"
      aria-label={`${phaseLabel} ${formattedTime}`}
      className={cn(
        'standby-stage flex flex-col items-center justify-center px-2 select-none',
        compact ? 'py-1' : 'py-1 sm:py-2',
      )}
    >
      {/* 顶部极简阶段状态：专注运行态退隐降噪，不设外框 */}
      <div
        className={cn(
          'flex items-center gap-2 transition-opacity duration-500',
          compact ? 'mb-1.5' : 'mb-2 sm:mb-3',
          isRunning ? 'opacity-40' : 'opacity-85',
        )}
      >
        <span
          className={cn('h-1.5 w-1.5 rounded-full', isRunning && 'animate-pulse')}
          style={{ backgroundColor: isRunning || isPaused ? accentColor : 'var(--ink-3)' }}
        />
        <span
          className="text-[11px] font-semibold tracking-[0.2em] uppercase"
          style={{ color: isRunning ? 'var(--ink-2)' : 'var(--ink-3)' }}
        >
          {isPaused ? `${phaseLabel} · 已暂停` : phaseLabel}
        </span>
      </div>

      {/* 1. 手机 / 平板竖屏：上下双行超大数字叠排 */}
      <div className="standby-digits standby-stack-portrait" aria-hidden="true">
        <span className="block text-[var(--ink-1)]">{topPair}</span>
        <span className="relative block" style={{ color: isRunning ? accentColor : 'var(--ink-1)' }}>
          <span style={{ opacity: isRunning ? 1 : 0.78 }}>{bottomPair}</span>
          {trailingSeconds !== null && (
            <span className="ml-1.5 align-baseline text-[0.24em] font-bold tracking-[-0.02em] text-[var(--ink-2)] opacity-75">
              :{trailingSeconds}
            </span>
          )}
        </span>
      </div>

      {/* 2. 横屏 / 桌面端：单行超大圆润数字铺满视觉中心 */}
      <div
        className="standby-digits standby-row-landscape text-[var(--ink-1)]"
        data-long={hasHours ? 'true' : undefined}
        aria-hidden="true"
      >
        {rawParts.map((part, idx) => {
          const isLastSegment = idx === rawParts.length - 1;
          const displayPart = idx === 0 && hasHours ? part.padStart(2, '0') : part;
          return (
            <span key={idx} className="inline-flex items-baseline">
              {idx > 0 && (
                <span
                  className={cn(
                    'mx-[0.02em] -translate-y-[0.055em] inline-block transition-opacity duration-300',
                    isRunning && 'colon-blink',
                  )}
                  style={{
                    color: isRunning ? accentColor : 'var(--ink-3)',
                    opacity: isRunning ? 0.9 : 0.55,
                  }}
                >
                  :
                </span>
              )}
              <span
                style={
                  isLastSegment && !hasHours && isRunning
                    ? { color: accentColor }
                    : undefined
                }
              >
                {displayPart}
              </span>
            </span>
          );
        })}
      </div>

      {/* 底部极简胶囊进度指示：无边框卡片，专注态弱化次要文字 */}
      <div
        className={cn(
          'w-full max-w-[210px] sm:max-w-[300px] flex flex-col items-center gap-2 transition-opacity duration-500',
          compact ? 'mt-2.5' : 'mt-3.5 sm:mt-5',
        )}
      >
        <div
          className="relative h-[3.5px] w-full rounded-full overflow-hidden"
          style={{
            backgroundColor: 'var(--hairline-strong)',
            opacity: isRunning ? 0.72 : 0.95,
          }}
        >
          <div
            className="h-full w-full rounded-full origin-left transition-transform duration-300 ease-out"
            style={{
              backgroundColor: accentColor,
              transform: `scaleX(${isStopwatch ? (isRunning ? 1 : 0.18) : clampedRatio})`,
              opacity: isStopwatch && !isRunning ? 0.45 : 1,
            }}
          />
        </div>

        <div
          className={cn(
            'flex items-center justify-center gap-3 text-[11px] tabular-nums text-[var(--ink-3)] transition-opacity duration-500',
            isRunning ? 'opacity-30' : 'opacity-80',
          )}
        >
          {!isStopwatch && cyclesTotal > 1 && (
            <span className="inline-flex items-center gap-1.5" aria-hidden="true">
              {Array.from({ length: cyclesTotal }).map((_, idx) => (
                <span
                  key={idx}
                  className="h-1.5 w-1.5 rounded-full transition-colors"
                  style={{
                    backgroundColor: idx < cycleCount ? accentColor : 'var(--hairline-strong)',
                  }}
                />
              ))}
            </span>
          )}
          {!isRunning && (
            <span>
              {isStopwatch
                ? '心流正计时'
                : finishClockText
                  ? `预计 ${finishClockText} 完成`
                  : '准备就绪'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
