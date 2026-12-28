import {
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import type { ClockFaceProps } from '@/features/focus/components/clocks/types';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { cn } from '@/shared/utils/cn';

const SIZE = 340;
const CX = SIZE / 2;
const CY = SIZE / 2;
const WEDGE_R = 114;

function describeSectorPath(fraction: number, radius: number): string {
  const clamped = Math.max(0, Math.min(1, fraction));
  if (clamped <= 0.001) return '';
  if (clamped >= 0.999) {
    return `M ${CX} ${CY - radius} A ${radius} ${radius} 0 1 1 ${CX - 0.01} ${CY - radius} Z`;
  }
  const endAngle = (clamped * 360 - 90) * (Math.PI / 180);
  const x = CX + radius * Math.cos(endAngle);
  const y = CY + radius * Math.sin(endAngle);
  const largeArc = clamped > 0.5 ? 1 : 0;
  return `M ${CX} ${CY} L ${CX} ${CY - radius} A ${radius} ${radius} 0 ${largeArc} 1 ${x} ${y} Z`;
}

/**
 * 指针时间盘（Time Timer 扇形空间感 + 瑞士模拟指针）
 */
export function BauhausAnalogClock({
  formattedTime,
  displayMs,
  remainingMs,
  durationMs,
  phase,
  status,
  isStopwatch,
  compact = false,
  onAdjust,
  onSetMinutes,
}: ClockFaceProps) {
  const dialRef = useRef<HTMLDivElement | null>(null);
  const lastMinuteRef = useRef<number>(Math.round(durationMs / 60_000));
  const dragOriginRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const digitScale = useSettingsStore((state) => state.clockDigitScale);
  const readoutFontSize = Math.round(22 * Math.max(0.72, Math.min(1.36, digitScale)));

  const isBreak = phase !== 'focus';
  const canDial = status === 'idle' && !isStopwatch && Boolean(onSetMinutes);
  const accentColor = isBreak ? 'var(--accent-break)' : 'var(--accent)';

  const totalMinutes = Math.max(1, Math.round(durationMs / 60_000));
  const displaySec = isStopwatch
    ? Math.floor(displayMs / 1000)
    : Math.max(0, Math.ceil(displayMs / 1000));
  const secInMin = displaySec % 60;

  // 扇形比例：倒计时/空闲以 60 分钟为完整圆盘显示剩余空间感
  const sectorFraction = isStopwatch
    ? ((displayMs / 60_000) % 60) / 60
    : status === 'idle'
      ? Math.min(1, totalMinutes / 60)
      : Math.min(1, remainingMs / 3_600_000);

  const minuteAngle = sectorFraction * 360;
  const secondAngle = (secInMin / 60) * 360;

  const updateMinutesFromPointer = (clientX: number, clientY: number) => {
    if (!dialRef.current || !onSetMinutes) return;
    const rect = dialRef.current.getBoundingClientRect();
    let angle =
      Math.atan2(clientY - (rect.top + rect.height / 2), clientX - (rect.left + rect.width / 2)) +
      Math.PI / 2;
    if (angle < 0) angle += Math.PI * 2;
    const raw = Math.round((angle / (Math.PI * 2)) * 60);
    const nextMinutes = raw === 0 ? 60 : raw;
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
    if (dist < rect.width * 0.18 || dist > rect.width * 0.54) return;
    dragOriginRef.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    lastMinuteRef.current = totalMinutes;
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin || origin.pointerId !== event.pointerId) return;
    if (!dragging) {
      if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) < 8) return;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // ignore
      }
      setDragging(true);
    }
    updateMinutesFromPointer(event.clientX, event.clientY);
  };

  const endDialDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging) {
      event.stopPropagation();
    }
    dragOriginRef.current = null;
    if (dragging) setDragging(false);
  };

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!canDial || !onAdjust) return;
    onAdjust(event.deltaY < 0 ? (event.shiftKey ? 5 : 1) : event.shiftKey ? -5 : -1);
    triggerTactile('detent');
  };

  return (
    <div
      ref={dialRef}
      role="timer"
      aria-label={`计时 ${formattedTime}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDialDrag}
      onPointerCancel={endDialDrag}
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
          'absolute inset-0 rounded-full bg-[var(--surface-1)] border transition-colors',
          dragging ? 'border-[var(--accent)]/60' : 'border-[var(--hairline-strong)]',
        )}
        style={{
          boxShadow: 'inset 0 1px 0 var(--specular), 0 18px 42px rgba(0, 0, 0, 0.24)',
        }}
      />
      <div className="absolute inset-[3.5%] rounded-full surface-well" />

      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="relative z-10 w-full h-full">
        {/* Time Timer 余量扇形时间块 */}
        {sectorFraction > 0.001 && (
          <path
            d={describeSectorPath(sectorFraction, WEDGE_R)}
            fill={accentColor}
            fillOpacity={status === 'idle' ? 0.16 : 0.22}
          />
        )}

        {/* 60 分度与 12 主刻度 */}
        {Array.from({ length: 60 }).map((_, i) => {
          const isQuarter = i % 15 === 0;
          const isHour = i % 5 === 0;
          const rad = ((i * 6 - 90) * Math.PI) / 180;
          const rOut = 146;
          const rIn = isQuarter ? 124 : isHour ? 130 : 139;
          return (
            <line
              key={i}
              x1={CX + rIn * Math.cos(rad)}
              y1={CY + rIn * Math.sin(rad)}
              x2={CX + rOut * Math.cos(rad)}
              y2={CY + rOut * Math.sin(rad)}
              stroke={isQuarter ? 'var(--ink-1)' : isHour ? 'var(--tick-major)' : 'var(--tick-inactive)'}
              strokeWidth={isQuarter ? 2.6 : isHour ? 1.8 : 1}
              strokeLinecap="round"
            />
          );
        })}

        {/* 6 点钟微型等宽读数视窗（仅保留时间数字） */}
        <text
          x={CX}
          y={250}
          textAnchor="middle"
          fill="var(--ink-1)"
          fontSize={readoutFontSize}
          fontWeight="400"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {formattedTime}
        </text>

        {/* 主分针（指向当前剩余分钟） */}
        <line
          x1={CX}
          y1={CY + 14}
          x2={CX}
          y2={CY - 110}
          stroke="var(--ink-1)"
          strokeWidth={4}
          strokeLinecap="round"
          transform={`rotate(${minuteAngle} ${CX} ${CY})`}
          style={{ transition: dragging ? 'none' : 'transform 0.25s ease-out' }}
        />

        {/* 瑞士红/焦橙细秒针 */}
        {status !== 'idle' && (
          <line
            x1={CX}
            y1={CY + 22}
            x2={CX}
            y2={CY - 122}
            stroke={accentColor}
            strokeWidth={1.6}
            strokeLinecap="round"
            transform={`rotate(${secondAngle} ${CX} ${CY})`}
          />
        )}

        {/* 中心金属铆钉 */}
        <circle cx={CX} cy={CY} r={7} fill="var(--ink-1)" />
        <circle cx={CX} cy={CY} r={3} fill={accentColor} />
      </svg>
    </div>
  );
}
