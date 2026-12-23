import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { CLOCK_FACES } from '@/domain/constants/presets';
import type { ClockFaceId } from '@/domain/models/focus';
import { BauhausAnalogClock } from '@/features/focus/components/clocks/BauhausAnalogClock';
import { ChronographClock } from '@/features/focus/components/clocks/ChronographClock';
import { DotMatrixClock } from '@/features/focus/components/clocks/DotMatrixClock';
import { EditorialClock } from '@/features/focus/components/clocks/EditorialClock';
import { FlipClock } from '@/features/focus/components/clocks/FlipClock';
import { StandByClock } from '@/features/focus/components/clocks/StandByClock';
import type { ClockFaceProps } from '@/features/focus/components/clocks/types';
import { VesselClock } from '@/features/focus/components/clocks/VesselClock';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { MotionIcon } from '@/shared/components/MotionIcon';
import { cn } from '@/shared/utils/cn';

interface ClockFaceRendererProps extends ClockFaceProps {
  clockFace: ClockFaceId;
  showQuickAdjust?: boolean;
}

export function ClockFaceRenderer({
  clockFace,
  showQuickAdjust = true,
  ...props
}: ClockFaceRendererProps) {
  const { status, isStopwatch, compact = false, onAdjust } = props;
  const [minusBurst, setMinusBurst] = useState(0);
  const [plusBurst, setPlusBurst] = useState(0);

  const meta = CLOCK_FACES.find((item) => item.id === clockFace) ?? CLOCK_FACES[0];
  const canAdjust = status === 'idle' && !isStopwatch && Boolean(onAdjust);
  const isRunning = status === 'running';

  return (
    <div className="flex flex-col items-center w-full">
      <div
        key={clockFace}
        className="clock-swap flex items-center justify-center w-full transition-transform duration-300"
        style={{
          transform: 'scale(var(--clock-scale, 1))',
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {clockFace === 'chronograph' && <ChronographClock {...props} />}
        {clockFace === 'flip' && <FlipClock {...props} />}
        {clockFace === 'bauhaus' && <BauhausAnalogClock {...props} />}
        {clockFace === 'editorial' && <EditorialClock {...props} />}
        {clockFace === 'dotmatrix' && <DotMatrixClock {...props} />}
        {clockFace === 'vessel' && <VesselClock {...props} />}
        {clockFace === 'standby' && <StandByClock {...props} />}
      </div>

      {/* 统一的空闲态液态玻璃微调胶囊（StandBy 专注运行态自动收起底部文案保持纯净） */}
      {showQuickAdjust && !(clockFace === 'standby' && !canAdjust) && (
        <div
          className={cn(
            'flex items-center justify-center gap-3',
            compact ? 'h-7 mt-2' : 'h-8 mt-3.5',
          )}
        >
          {canAdjust && onAdjust ? (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMinusBurst((n) => n + 1);
                  onAdjust(-5);
                  triggerTactile('detent');
                }}
                aria-label="减少 5 分钟"
                className="group h-8 px-3 rounded-full surface-panel inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ink-2)] hover:text-[var(--ink-1)] cursor-pointer transition-all active:scale-[0.9]"
              >
                <MotionIcon burstKey={minusBurst} variant="pop">
                  <Minus className="h-3 w-3" />
                </MotionIcon>
                5m
              </button>
              {!compact && (
                <span className="text-[11px] text-[var(--ink-3)] hidden sm:inline">
                  {meta.supportsDialDrag ? '拖动表盘或滚轮调时' : '滚轮或按钮调时'}
                </span>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPlusBurst((n) => n + 1);
                  onAdjust(5);
                  triggerTactile('detent');
                }}
                aria-label="增加 5 分钟"
                className="group h-8 px-3 rounded-full surface-panel inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ink-2)] hover:text-[var(--ink-1)] cursor-pointer transition-all active:scale-[0.9]"
              >
                <MotionIcon burstKey={plusBurst} variant="pop">
                  <Plus className="h-3 w-3" />
                </MotionIcon>
                5m
              </button>
            </>
          ) : (
            <span className="text-[11px] text-[var(--ink-3)] opacity-75">
              {isRunning ? '保持专注' : status === 'paused' ? '已暂停' : ''}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
