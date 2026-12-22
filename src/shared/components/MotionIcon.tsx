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
  /** 每次数值/键值变化时触发一次物理弹簧回弹与玻璃光环扩散 */
  burstKey?: number | string;
  /** 激活态持续轻柔呼吸动效（用于声景轨道播放态等） */
  liveMotion?: LiveAmbientMotion;
  showHalo?: boolean;
  className?: string;
}

const VARIANT_CLASS: Record<IconMotionVariant, string> = {
  pop: 'icon-burst-pop',
  swing: 'icon-burst-swing',
  rotate: 'icon-burst-rotate',
  'spin-ccw': 'icon-burst-spin-ccw',
  rise: 'icon-burst-rise',
  wave: 'icon-burst-wave',
};

const LIVE_CLASS: Record<LiveAmbientMotion, string> = {
  none: '',
  bob: 'icon-live-bob',
  sway: 'icon-live-sway',
  flicker: 'icon-live-flicker',
  pulse: 'icon-live-pulse',
  cadence: 'icon-live-cadence',
};

/**
 * 具备物理按压下陷、欠阻尼弹簧回弹（Overshoot Rebound）与液态玻璃光环涟漪的图标容器
 */
export function MotionIcon({
  children,
  variant = 'pop',
  burstKey,
  liveMotion = 'none',
  showHalo = false,
  className,
}: MotionIconProps) {
  const shouldBurst = burstKey !== undefined && burstKey !== 0 && burstKey !== '';

  return (
    <span
      className={cn(
        'relative inline-flex items-center justify-center select-none',
        LIVE_CLASS[liveMotion],
        className,
      )}
    >
      {showHalo && shouldBurst && (
        <span
          key={`halo-${burstKey}`}
          aria-hidden="true"
          className="icon-halo-ring pointer-events-none absolute inset-0 rounded-full"
        />
      )}
      <span
        key={shouldBurst ? `icon-${burstKey}` : 'icon-idle'}
        className={cn(
          'inline-flex items-center justify-center transition-transform duration-150 ease-out group-active:scale-[0.82]',
          shouldBurst && VARIANT_CLASS[variant],
        )}
      >
        {children}
      </span>
    </span>
  );
}
