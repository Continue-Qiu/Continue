import { Minus, Plus } from 'lucide-react';
import { CLOCK_FACES } from '@/domain/constants/presets';
import type { ClockFaceId } from '@/domain/models/focus';
import { BauhausAnalogClock } from '@/features/focus/components/clocks/BauhausAnalogClock';
import { ChronographClock } from '@/features/focus/components/clocks/ChronographClock';
import { DotMatrixClock } from '@/features/focus/components/clocks/DotMatrixClock';
import { EditorialClock } from '@/features/focus/components/clocks/EditorialClock';
import { FlipClock } from '@/features/focus/components/clocks/FlipClock';
import type { ClockFaceProps } from '@/features/focus/components/clocks/types';
import { VesselClock } from '@/features/focus/components/clocks/VesselClock';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { cn } from '@/shared/utils/cn';

interface ClockFaceRendererProps extends ClockFaceProps {
  clockFace: ClockFaceId;
}

export function ClockFaceRenderer({ clockFace, ...props }: ClockFaceRendererProps) {
  const { status, isStopwatch, compact = false, onAdjust } = props;
  const meta = CLOCK_FACES.find((item) => item.id === clockFace) ?? CLOCK_FACES[0];
  const canAdjust = status === 'idle' && !isStopwatch && Boolean(onAdjust);
  const isRunning = status === 'running';

  return (
    <div className="flex flex-col items-center w-full">
      <div key={clockFace} className="clock-swap flex items-center justify-center w-full">
        {clockFace === 'chronograph' && <ChronographClock {...props} />}
        {clockFace === 'flip' && <FlipClock {...props} />}
        {clockFace === 'bauhaus' && <BauhausAnalogClock {...props} />}
        {clockFace === 'editorial' && <EditorialClock {...props} />}
        {clockFace === 'dotmatrix' && <DotMatrixClock {...props} />}
        {clockFace === 'vessel' && <VesselClock {...props} />}
      </div>

      {/* 统一的空闲态微调 bar */}
      <div className={cn('flex items-center justify-center gap-3', compact ? 'h-7 mt-2' : 'h-8 mt-3')}>
        {canAdjust && onAdjust ? (
          <>
            <button
              type="button"
              onClick={() => {
                onAdjust(-5);
                triggerTactile('detent');
              }}
              aria-label="减少 5 分钟"
              className="h-8 px-2.5 rounded-md surface-panel inline-flex items-center gap-1 text-[11px] text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:border-[var(--hairline-strong)] cursor-pointer transition-colors"
            >
              <Minus className="h-3 w-3" />
              5m
            </button>
            {!compact && (
              <span className="text-[11px] text-[var(--ink-3)] hidden sm:inline">
                {meta.supportsDialDrag ? '拖动表盘或滚轮调时' : '滚轮或按钮调时'}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                onAdjust(5);
                triggerTactile('detent');
              }}
              aria-label="增加 5 分钟"
              className="h-8 px-2.5 rounded-md surface-panel inline-flex items-center gap-1 text-[11px] text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:border-[var(--hairline-strong)] cursor-pointer transition-colors"
            >
              <Plus className="h-3 w-3" />
              5m
            </button>
          </>
        ) : (
          <span className="text-[11px] text-[var(--ink-3)] opacity-75">
            {isRunning ? '保持专注' : status === 'paused' ? '已暂停' : ''}
          </span>
        )}
      </div>
    </div>
  );
}
