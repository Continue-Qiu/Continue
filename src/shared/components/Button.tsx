import { useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { cn } from '@/shared/utils/cn';

type ButtonVariant = 'primary' | 'secondary' | 'subtle' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

/**
 * iOS 液态玻璃触感按钮（内置按压弹性压缩与释放回弹动效）
 */
export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  type = 'button',
  onClick,
  ...rest
}: ButtonProps) {
  const [reboundKey, setReboundKey] = useState(0);

  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-[var(--accent)] text-[var(--accent-ink)] font-medium border border-black/10 hover:bg-[var(--accent-hover)]',
    secondary:
      'surface-panel text-[var(--ink-1)] hover:brightness-105',
    subtle:
      'surface-card text-[var(--ink-2)] hover:text-[var(--ink-1)]',
    ghost:
      'bg-transparent text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:bg-white/8',
    danger:
      'bg-[var(--danger-soft)] text-[var(--danger)] border border-[var(--danger)]/30 hover:brightness-110',
  };

  const sizeClasses: Record<ButtonSize, string> = {
    sm: 'h-8 px-3.5 text-xs rounded-full',
    md: 'min-h-[42px] px-5 text-sm rounded-2xl',
    lg: 'min-h-[48px] px-7 text-sm rounded-full',
    icon: 'h-11 w-11 rounded-full p-0',
  };

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    setReboundKey((n) => n + 1);
    onClick?.(event);
  };

  return (
    <button
      type={type}
      onClick={handleClick}
      data-rebound={reboundKey > 0 ? 'true' : undefined}
      key={reboundKey > 0 ? undefined : undefined}
      className={cn(
        'group relative inline-flex items-center justify-center gap-2 cursor-pointer select-none transition-all duration-200 ease-out active:scale-[0.93] disabled:opacity-40 disabled:pointer-events-none',
        reboundKey > 0 && 'btn-rebound',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
