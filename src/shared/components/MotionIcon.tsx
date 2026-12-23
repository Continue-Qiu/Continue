import type { ReactNode } from 'react';
import { cn } from '@/shared/utils/cn';

export type IconMotionVariant =
  | 'pop'
  | 'swing'
  | 'rotate'
  | 'spin-ccw'
  | 'rise'
  | 'wave';

export type LiveAmbientMotion =
  | 'none'
  | 'bob'
  | 'sway'
  | 'flicker'
  | 'pulse'
  | 'cadence';

interface MotionIconProps {
  children: ReactNode;
  variant?: IconMotionVariant;
  burstKey?: number | string;
  liveMotion?: LiveAmbientMotion;
  showHalo?: boolean;
  className?: string;
}

const LIVE_CLASS: Record<LiveAmbientMotion, string> = {
  none: '',
  bob: 'icon-live-bob',
  sway: 'icon-live-sway',
  flicker: 'icon-live-flicker',
  pulse: 'icon-live-pulse',
  cadence: 'icon-live-cadence',
};

/**
 * 轻量稳定的图标容器（不重建 DOM 节点，避免点击导航或按钮时产生重绘闪烁）
 */
export function MotionIcon({
  children,
  liveMotion = 'none',
  className,
}: MotionIconProps) {
  return (
    <span
      className={cn(
        'relative inline-flex items-center justify-center select-none',
        LIVE_CLASS[liveMotion],
        className,
      )}
    >
      <span className="inline-flex items-center justify-center transition-transform duration-150 ease-out group-active:scale-[0.88]">
        {children}
      </span>
    </span>
  );
}
