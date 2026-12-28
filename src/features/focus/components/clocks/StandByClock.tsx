import type { WheelEvent as ReactWheelEvent } from 'react';
import { resolveClockDigitColor } from '@/features/settings/preferences';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import type { ClockFaceProps } from '@/features/focus/components/clocks/types';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { cn } from '@/shared/utils/cn';

/**
 * iOS 待机模式（StandBy）风格超大数字表盘
 * - 复用现有计时状态与更新逻辑，零额外定时器或 RAF
 * - 横屏 / 桌面端：单行超大圆润数字铺满视觉中心
 * - 手机 / 平板竖屏：双行上下大字叠排，不溢出、不遮挡安全区与底部胶囊操作区
 * - 专注运行态自动弱化次要文字与边框，保留极简胶囊进度条
 */
export function StandByClock({
  formattedTime,
  displayMs,
  phase,
  phaseLabel,
  status,
  isStopwatch,
  compact = false,
  onAdjust,
}: ClockFaceProps) {
  const isBreak = phase !== 'focus';
  const isRunning = status === 'running';
  const isMinuteCadence = isRunning && displayMs >= 60_000;
  const canWheel = status === 'idle' && !isStopwatch && Boolean(onAdjust);
  const accentColor = isBreak ? 'var(--accent-break)' : 'var(--accent)';
  const theme = useSettingsStore((state) => state.theme);
  const digitStyle = useSettingsStore((state) => state.clockDigitStyle);
  const digitColorChoice = useSettingsStore((state) => state.clockDigitColor);
  const digitCustomColor = useSettingsStore((state) => state.clockDigitCustomColor);
  const customColor = resolveClockDigitColor(digitColorChoice, digitCustomColor, theme);
  const primaryColor = customColor ?? 'var(--ink-1)';
  const liveColor = customColor ?? accentColor;
  const mutedColor = customColor ?? 'var(--ink-2)';
  const colonColor = customColor ?? (isRunning ? accentColor : 'var(--ink-3)');

  const rawParts = formattedTime.split(':');
  const hasHours = rawParts.length === 3;
  // 竖屏双行叠排：60 分钟以上显示「小时 / 分钟」双行 + 右下角秒数微标；60 分钟内显示「分钟 / 秒数」双行
  const topPair = hasHours ? rawParts[0].padStart(2, '0') : (rawParts[0] ?? '00');
  const bottomPair = hasHours ? (rawParts[1] ?? '00') : (rawParts[1] ?? '00');
  const trailingSeconds = hasHours ? (rawParts[2] ?? '00') : null;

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
      {/* 1. 手机 / 平板竖屏：上下双行绝对居中超大数字（小时模式下秒标居中置底，不破坏主数字对称） */}
      <div
        className="standby-digits standby-stack-portrait"
        data-digit-style={digitStyle}
        style={{ color: primaryColor }}
        aria-hidden="true"
      >
        <span className="block w-full text-center">{topPair}</span>
        <span
          className="block w-full text-center"
          style={{ color: isRunning ? liveColor : primaryColor }}
        >
          <span style={{ opacity: isRunning ? 1 : 0.8 }}>{bottomPair}</span>
        </span>
        {trailingSeconds !== null && (
          <span
            className="block w-full text-center text-[0.22em] font-bold tracking-[0.06em] opacity-70 -mt-[0.12em]"
            style={{ color: mutedColor }}
          >
            :{trailingSeconds}
          </span>
        )}
      </div>

      {/* 2. 横屏 / 桌面端：绝对居中对称排布，任意缩放倍率均不偏右溢出 */}
      <div
        className="standby-digits standby-row-landscape"
        data-digit-style={digitStyle}
        data-long={hasHours ? 'true' : undefined}
        style={{ color: primaryColor }}
        aria-hidden="true"
      >
        {rawParts.map((part, idx) => {
          const isLastSegment = idx === rawParts.length - 1;
          const displayPart = idx === 0 && hasHours ? part.padStart(2, '0') : part;
          return (
            <span key={idx} className="inline-flex items-center justify-center">
              {idx > 0 && (
                <span
                  className={cn(
                    '-translate-y-[0.04em] inline-block mx-[0.09em] transition-opacity duration-300',
                    isMinuteCadence && 'colon-calm-breath',
                  )}
                  style={{
                    color: colonColor,
                    opacity: isRunning ? 0.78 : 0.42,
                  }}
                >
                  :
                </span>
              )}
              <span
                className="tracking-[inherit]"
                style={
                  isLastSegment && !hasHours && isRunning
                    ? { color: liveColor }
                    : undefined
                }
              >
                {displayPart}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
