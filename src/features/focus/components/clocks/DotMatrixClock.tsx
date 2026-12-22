import type { WheelEvent as ReactWheelEvent } from 'react';
import { DOT_MATRIX_GLYPHS } from '@/features/focus/components/clocks/dotMatrixFont';
import type { ClockFaceProps } from '@/features/focus/components/clocks/types';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { cn } from '@/shared/utils/cn';
import { formatClockTime } from '@/shared/utils/time';

const ROWS = 7;
const STEP = 9;
const DOT_R = 3.2;
const CHAR_GAP = 1;
const BAR_SEGMENTS = 24;

/**
 * 5×7 点阵仪表钟（Teenage Engineering / Nothing 硬件风格）
 */
export function DotMatrixClock({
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
  const finishClockText =
    !isStopwatch && remainingMs > 0 ? formatClockTime(Date.now() + remainingMs) : null;

  // 计算整串字符点阵坐标
  const chars = formattedTime.split('');
  let cursorCol = 0;
  const dots: Array<{ key: string; col: number; row: number; lit: boolean; isColon: boolean }> = [];

  chars.forEach((ch, cIdx) => {
    const glyph = DOT_MATRIX_GLYPHS[ch] ?? DOT_MATRIX_GLYPHS['0'];
    const cols = glyph[0].length;
    const isColon = ch === ':';
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        dots.push({
          key: `${cIdx}-${r}-${c}`,
          col: cursorCol + c,
          row: r,
          lit: glyph[r][c] === '1',
          isColon,
        });
      }
    }
    cursorCol += cols + (cIdx < chars.length - 1 ? CHAR_GAP : 0);
  });

  const vbWidth = cursorCol * STEP;
  const vbHeight = ROWS * STEP;
  const filledBars = Math.round(Math.max(0, Math.min(1, progress)) * BAR_SEGMENTS);

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!canWheel || !onAdjust) return;
    onAdjust(event.deltaY < 0 ? (event.shiftKey ? 5 : 1) : event.shiftKey ? -5 : -1);
    triggerTactile('detent');
  };

  return (
    <div
      onWheel={handleWheel}
      className={cn(
        'flex flex-col items-center justify-center w-full select-none',
        compact ? 'max-w-[340px]' : 'max-w-[420px] min-h-[260px] sm:min-h-[312px]',
      )}
    >
      {/* 硬件仪表凹陷视窗 */}
      <div
        className={cn(
          'w-full rounded-2xl surface-card border border-[var(--hairline-strong)]',
          compact ? 'p-3.5' : 'p-5 sm:p-6',
        )}
      >
        {/* 顶栏仪表铭牌 */}
        <div className="flex items-center justify-between text-[10px] font-mono tracking-[0.14em] uppercase text-[var(--ink-3)] mb-3.5">
          <span className="inline-flex items-center gap-1.5" style={{ color: isRunning ? accentColor : 'var(--ink-3)' }}>
            <span
              className={cn('h-1.5 w-1.5 rounded-full', isRunning && 'animate-pulse')}
              style={{ backgroundColor: isRunning ? accentColor : 'var(--hairline-strong)' }}
            />
            {phaseLabel}
          </span>
          <span>MATRIX · 5×7</span>
        </div>

        {/* 点阵显示屏 */}
        <div className={cn('rounded-xl surface-well', compact ? 'px-4 py-4' : 'px-5 py-6 sm:px-6 sm:py-7')}>
          <svg
            viewBox={`0 0 ${vbWidth} ${vbHeight}`}
            className="w-full h-auto block"
            role="img"
            aria-label={`计时 ${formattedTime}`}
          >
            {dots.map((dot) => {
              const cx = dot.col * STEP + STEP / 2;
              const cy = dot.row * STEP + STEP / 2;
              const fill = dot.lit
                ? dot.isColon
                  ? accentColor
                  : 'var(--ink-1)'
                : 'var(--tick-inactive)';
              return (
                <circle
                  key={dot.key}
                  cx={cx}
                  cy={cy}
                  r={dot.lit ? DOT_R : DOT_R * 0.65}
                  fill={fill}
                  opacity={dot.lit ? 1 : 0.32}
                  className={dot.lit && dot.isColon && isRunning ? 'colon-blink' : undefined}
                />
              );
            })}
          </svg>
        </div>

        {/* 24 格分段进度电平条 */}
        <div className="grid gap-[3px] mt-4" style={{ gridTemplateColumns: `repeat(${BAR_SEGMENTS}, minmax(0, 1fr))` }}>
          {Array.from({ length: BAR_SEGMENTS }).map((_, idx) => (
            <span
              key={idx}
              className="h-1.5 rounded-[1px] transition-colors duration-200"
              style={{
                backgroundColor: idx < filledBars ? accentColor : 'var(--surface-3)',
              }}
            />
          ))}
        </div>

        {/* 底部读数栏 */}
        <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-3)] mt-3 tabular-nums">
          <span>
            {isStopwatch
              ? 'FLOW'
              : finishClockText
                ? `END ${finishClockText}`
                : 'END --:--'}
          </span>
          {!isStopwatch && (
            <span>
              CYCLE {Math.min(cycleCount + 1, cyclesTotal)}/{cyclesTotal}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
