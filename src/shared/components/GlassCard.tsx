import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/utils/cn';

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  strong?: boolean;
  inset?: boolean;
  interactive?: boolean;
}

/**
 * 全局 iOS 液态玻璃卡片（支持实时响应用户自定义的通透度与毛玻璃折射强度）
 */
export function GlassCard({
  children,
  className,
  strong = false,
  inset = false,
  interactive = false,
  ...rest
}: GlassCardProps) {
  return (
    <div
      className={cn(
        inset ? 'surface-well' : strong ? 'surface-card surface-card-strong' : 'surface-card',
        'rounded-[22px] p-5 transition-all duration-250 ease-out',
        interactive && 'hover:-translate-y-0.5 active:scale-[0.985] cursor-pointer',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
