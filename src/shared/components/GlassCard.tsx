import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/utils/cn';

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  strong?: boolean;
  inset?: boolean;
}

/**
 * 哑光实体表面卡片（保留 GlassCard 命名以维持模块兼容性）
 */
export function GlassCard({
  children,
  className,
  strong = false,
  inset = false,
  ...rest
}: GlassCardProps) {
  return (
    <div
      className={cn(
        inset ? 'surface-well' : strong ? 'surface-card' : 'surface-card',
        'rounded-2xl p-5 transition-colors duration-200',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
