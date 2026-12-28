import type { WheelEvent as ReactWheelEvent } from 'react';
import { DOT_MATRIX_GLYPHS } from '@/features/focus/components/clocks/dotMatrixFont';
import type { ClockFaceProps } from '@/features/focus/components/clocks/types';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { cn } from '@/shared/utils/cn';

const ROWS = 7;
const STEP = 9;
const DOT_R = 3.2;
const CHAR_GAP = 1;

/**
 * 5×7 点阵仪表钟（Teenage Engineering / Nothing 硬件风格，仅保留时间显示）
 */
export function DotMatrixClock({
  formattedTime,
  phase,
  status,
  isStopwatch,
  compact = false,
  onAdjust,
}: ClockFaceProps) {
  const isBreak = phase !== 'focus';
  const canWheel = status === 'idle' && !isStopwatch && Boolean(onAdjust);
  const accentColor = isBreak ? 'var(--accent-break)' : 'var(--accent)';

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

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!canWheel || !onAdjust) return;
    onAdjust(event.deltaY < 0 ? (event.shiftKey ? 5 : 1) : event.shiftKey ? -5 : -1);
    triggerTactile('detent');
  };

  return (
    <div
      onWheel={handleWheel}
      style={{
        transform: 'scale(clamp(0.75, var(--clock-digit-scale, 1), 1.2))',
        transformOrigin: 'center center',
        transition: 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={cn(
        'mx-auto flex flex-col items-center justify-center w-full select-none',
        compact ? 'max-w-[340px]' : 'max-w-[420px] min-h-[240px] sm:min-h-[296px]',
      )}
    >
      <div
        className={cn(
          'w-full rounded-2xl surface-card border border-[var(--hairline-strong)]',
          compact ? 'p-3.5' : 'p-5 sm:p-6',
        )}
      >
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
                />
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}
