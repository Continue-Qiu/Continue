import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/utils/cn';

type ButtonVariant = 'primary' | 'secondary' | 'subtle' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-[var(--accent)] text-[var(--accent-ink)] font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_2px_8px_rgba(0,0,0,0.28)] hover:bg-[var(--accent-hover)] active:translate-y-[1px] active:scale-[0.985]',
    secondary:
      'bg-[var(--surface-2)] text-[var(--ink-1)] border border-[var(--hairline-strong)] shadow-[inset_0_1px_0_var(--specular)] hover:bg-[var(--surface-3)] active:translate-y-[1px] active:scale-[0.985]',
    subtle:
      'bg-[var(--surface-1)] text-[var(--ink-2)] border border-[var(--hairline)] hover:text-[var(--ink-1)] hover:border-[var(--hairline-strong)] active:translate-y-[1px]',
    ghost:
      'bg-transparent text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:bg-[var(--surface-2)] active:scale-[0.98]',
    danger:
      'bg-[var(--danger-soft)] text-[var(--danger)] border border-[var(--danger)]/25 hover:brightness-110 active:translate-y-[1px]',
  };

  const sizeClasses: Record<ButtonSize, string> = {
    sm: 'h-8 px-3 text-xs rounded-lg',
    md: 'min-h-[42px] px-4.5 text-sm rounded-xl',
    lg: 'min-h-[48px] px-7 text-sm rounded-full',
    icon: 'h-11 w-11 rounded-full p-0',
  };

  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 cursor-pointer select-none transition-all duration-150 ease-out disabled:opacity-40 disabled:pointer-events-none',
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
