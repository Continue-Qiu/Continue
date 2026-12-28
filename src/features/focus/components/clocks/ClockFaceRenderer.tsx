import type { ClockFaceId } from '@/domain/models/focus';
import { BauhausAnalogClock } from '@/features/focus/components/clocks/BauhausAnalogClock';
import { ChronographClock } from '@/features/focus/components/clocks/ChronographClock';
import { DotMatrixClock } from '@/features/focus/components/clocks/DotMatrixClock';
import { EditorialClock } from '@/features/focus/components/clocks/EditorialClock';
import { FlipClock } from '@/features/focus/components/clocks/FlipClock';
import { StandByClock } from '@/features/focus/components/clocks/StandByClock';
import type { ClockFaceProps } from '@/features/focus/components/clocks/types';
import { VesselClock } from '@/features/focus/components/clocks/VesselClock';

interface ClockFaceRendererProps extends ClockFaceProps {
  clockFace: ClockFaceId;
  showQuickAdjust?: boolean;
}

export function ClockFaceRenderer({
  clockFace,
  ...props
}: ClockFaceRendererProps) {
  return (
    <div className="flex flex-col items-center justify-center w-full">
      <div
        key={clockFace}
        className="clock-swap flex items-center justify-center w-full transition-transform duration-300"
        style={{
          transform: 'scale(var(--clock-scale, 1))',
          transformOrigin: 'center center',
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
    </div>
  );
}
