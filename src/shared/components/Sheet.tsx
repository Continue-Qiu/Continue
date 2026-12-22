import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { cn } from '@/shared/utils/cn';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
}

export function Sheet({ open, onClose, title, subtitle, children, className }: SheetProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="absolute inset-0 bg-black/52 transition-opacity"
        onClick={onClose}
      />
      <div
        className={cn(
          'sheet-enter relative z-10 w-full sm:max-w-[440px] surface-card sheet-surface rounded-t-2xl sm:rounded-2xl p-6 safe-bottom-pad max-h-[88dvh] calm-scroll',
          className,
        )}
      >
        <div className="sm:hidden mx-auto w-9 h-1 rounded-full bg-[var(--hairline-strong)] mb-4 -mt-2" />
        {(title || subtitle) && (
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              {title && (
                <h2 className="text-base font-semibold tracking-tight text-[var(--ink-1)]">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-xs text-[var(--ink-2)] mt-1 leading-relaxed">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭"
              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[var(--ink-3)] hover:text-[var(--ink-1)] hover:bg-[var(--surface-2)] cursor-pointer transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
