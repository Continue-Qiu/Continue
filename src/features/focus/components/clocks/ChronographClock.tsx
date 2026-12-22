import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import type { ClockFaceProps } from '@/features/focus/components/clocks/types';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { cn } from '@/shared/utils/cn';
import { formatClockTime } from '@/shared/utils/time';

const SIZE = 340;
const CENTER = SIZE / 2;
const TICK_COUNT = 60;
const OUTER_R = 148;
const MAJOR_INNER_R = 132;
const MINOR_INNER_R = 139;
const DIAL_R = 122;

export function ChronographClock({
  formattedTime,
  phase,
  phaseLabel,
  status,
  progress,
  remainingMs,
  durationMs,
  isStopwatch,
  cycleCount,
  cyclesTotal,
  compact = false,
  onAdjust,
  onSetMinutes,
}: ClockFaceProps) {
  const dialRef = useRef<HTMLDivElement | null>(null);
  const lastMinuteRef = useRef<number>(Math.round(durationMs / 60_000));
  const [dragging, setDragging] = useState(false);

  const isBreak = phase !== 'focus';
  const isRunning = status === 'running';
  const canDial = status === 'idle' && !isStopwatch && Boolean(onSetMinutes);
  const accentColor = isBreak ? 'var(--accent-break)' : 'var(--accent)';

  const clamped = Math.max(0, Math.min(1, progress));
  const activeTickIndex = Math.round(clamped * TICK_COUNT);
  const currentMinutes = Math.max(1, Math.round(durationMs / 60_000));

  const timeParts = formattedTime.split(':');
  const finishClockText =
    !isStopwatch && remainingMs > 0 ? formatClockTime(Date.now() + remainingMs) : null;

  const updateMinutesFromPointer = (clientX: number, clientY: number) => {
    if (!dialRef.current || !onSetMinutes) return;
    const rect = dialRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let angle = Math.atan2(clientY - cy, clientX - cx) + Math.PI / 2;
    if (angle < 0) angle += Math.PI * 2;
    const rawMinutes = Math.round((angle / (Math.PI * 2)) * 60);
    const nextMinutes = rawMinutes === 0 ? 60 : rawMinutes;
    if (nextMinutes !== lastMinuteRef.current) {
      lastMinuteRef.current = nextMinutes;
      onSetMinutes(nextMinutes);
      triggerTactile('detent');
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!canDial || !dialRef.current) return;
    const rect = dialRef.current.getBoundingClientRect();
    const dist = Math.hypot(
      event.clientX - (rect.left + rect.width / 2),
      event.clientY - (rect.top + rect.height / 2),
    );
    const radius = rect.width / 2;
    if (dist < radius * 0.54 || dist > radius * 1.06) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    lastMinuteRef.current = currentMinutes;
    setDragging(true);
    updateMinutesFromPointer(event.clientX, event.clientY);
  };

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!canDial || !onAdjust) return;
    const step = event.shiftKey ? 5 : 1;
    onAdjust(event.deltaY < 0 ? step : -step);
    triggerTactile('detent');
  };

  const idleMarkerIndex = Math.min(TICK_COUNT, Math.max(0, currentMinutes % 60 || 60));

  return (
    <div
      ref={dialRef}
      onPointerDown={handlePointerDown}
      onPointerMove={(e) => dragging && updateMinutesFromPointer(e.clientX, e.clientY)}
      onPointerUp={() => dragging && setDragging(false)}
      onPointerCancel={() => dragging && setDragging(false)}
      onWheel={handleWheel}
      className={cn(
        'relative flex items-center justify-center aspect-square select-none',
        compact ? 'dial-landscape' : 'dial-fluid',
        canDial ? 'touch-none' : 'touch-pan-y',
        canDial && (dragging ? 'cursor-grabbing' : 'cursor-grab'),
      )}
    >
      <div
        className={cn(
          'absolute inset-0 rounded-full bg-[var(--surface-1)] border transition-colors duration-200',
          dragging ? 'border-[var(--accent)]/60' : 'border-[var(--hairline-strong)]',
        )}
        style={{
          boxShadow: 'inset 0 1px 0 var(--specular), 0 18px 42px rgba(0, 0, 0, 0.24)',
        }}
      />
      <div className="absolute inset-[4.2%] rounded-full surface-well" />

      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="relative z-10 w-full h-full overflow-visible"
        aria-label={`计时 ${formattedTime}`}
      >
        <circle cx={CENTER} cy={CENTER} r={DIAL_R} fill="none" stroke="var(--hairline)" strokeWidth={1} />
        {Array.from({ length: TICK_COUNT }).map((_, i) => {
          const isMajor = i % 5 === 0;
          const rad = (((i / TICK_COUNT) * 360 - 90) * Math.PI) / 180;
          const rInner = isMajor ? MAJOR_INNER_R : MINOR_INNER_R;
          const isPassed =
            status === 'idle' && !isStopwatch
              ? i > 0 && i <= idleMarkerIndex && currentMinutes <= 60
              : i < activeTickIndex;
          const isPointer =
            status === 'idle' && !isStopwatch
              ? i === (idleMarkerIndex === 60 ? 0 : idleMarkerIndex)
              : clamped > 0 && i === activeTickIndex % TICK_COUNT;

          let stroke = isMajor ? 'var(--tick-major)' : 'var(--tick-inactive)';
          let strokeWidth = isMajor ? 2 : 1.25;
          let opacity = 1;
          if (isPointer) {
            stroke = accentColor;
            strokeWidth = 3;
          } else if (isPassed) {
            stroke = status === 'idle' ? 'var(--ink-2)' : accentColor;
            opacity = status === 'idle' ? 0.55 : isMajor ? 1 : 0.72;
            strokeWidth = isMajor ? 2.2 : 1.4;
          }

          return (
            <line
              key={i}
              x1={CENTER + rInner * Math.cos(rad)}
              y1={CENTER + rInner * Math.sin(rad)}
              x2={CENTER + OUTER_R * Math.cos(rad)}
              y2={CENTER + OUTER_R * Math.sin(rad)}
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              opacity={opacity}
              style={{ transition: 'stroke 0.16s ease, opacity 0.16s ease' }}
            />
          );
        })}

        {!(status === 'idle' && !isStopwatch) && clamped > 0.002 && (
          <circle
            cx={CENTER}
            cy={CENTER}
            r={DIAL_R}
            fill="none"
            stroke={accentColor}
            strokeWidth={2}
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * DIAL_R}
            strokeDashoffset={2 * Math.PI * DIAL_R * (1 - clamped)}
            transform={`rotate(-90 ${CENTER} ${CENTER})`}
            style={{
              transition: isRunning
                ? 'stroke-dashoffset 0.25s linear'
                : 'stroke-dashoffset 0.35s ease',
            }}
          />
        )}
      </svg>

      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center px-[14%] text-center pointer-events-none">
        <div className={cn('flex items-center gap-1.5', compact ? 'mb-1.5' : 'mb-2.5')}>
          {isRunning && (
            <span
              className="h-1.5 w-1.5 rounded-full animate-pulse"
              style={{ backgroundColor: accentColor }}
            />
          )}
          <span
            className="text-[10px] sm:text-[11px] font-medium tracking-[0.16em] uppercase"
            style={{ color: isRunning ? accentColor : 'var(--ink-3)' }}
          >
            {dragging ? '调整时长' : phaseLabel}
          </span>
        </div>

        <div
          className={cn(
            'tabular-nums font-light tracking-[-0.04em] leading-none text-[var(--ink-1)] flex items-baseline',
            compact
              ? 'text-[clamp(36px,11dvh,48px)]'
              : 'text-[clamp(42px,min(12vw,8dvh),62px)]',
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

        <div
          className={cn(
            'text-[10px] sm:text-[11px] text-[var(--ink-3)] tabular-nums h-4',
            compact ? 'mt-1.5' : 'mt-3',
          )}
        >
          {isStopwatch
            ? isRunning
              ? '心流正计时进行中'
              : '不设上限 · 手动结算'
            : finishClockText
              ? `预计 ${finishClockText} 结束`
              : '即将结束'}
        </div>

        {!isStopwatch && (
          <div
            className={cn('flex items-center gap-1.5', compact ? 'mt-2' : 'mt-3.5')}
            aria-label={`周期 ${cycleCount}/${cyclesTotal}`}
          >
            {Array.from({ length: cyclesTotal }).map((_, index) => (
              <span
                key={index}
                className="h-1.5 w-1.5 rounded-full transition-colors duration-300"
                style={{
                  backgroundColor: index < cycleCount ? accentColor : 'var(--hairline-strong)',
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
