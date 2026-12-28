import { X } from 'lucide-react';
import { useEffect, useId, type KeyboardEventHandler, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { pushBackDismissHandler } from '@/platform/lifecycle';
import { cn } from '@/shared/utils/cn';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
  id?: string;
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>;
}

/**
 * iOS 液态玻璃浮层抽屉（高透空间背景模糊 + 双层折射边缘）
 */
export function Sheet({ open, onClose, title, subtitle, children, className, id, onKeyDown }: SheetProps) {
  const headingId = useId();
  const subtitleId = useId();
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const popBack = pushBackDismissHandler(onClose);
    window.addEventListener('keydown', handleKey);
    return () => {
      popBack();
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      id={id}
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? headingId : undefined}
      aria-describedby={subtitle ? subtitleId : undefined}
    >
      <div
        className="absolute inset-0 bg-black/42 backdrop-blur-[4px] transition-opacity"
        onClick={onClose}
      />
      <div
        className={cn(
          'sheet-enter relative z-10 w-full sm:max-w-[460px] surface-card sheet-surface rounded-t-[28px] sm:rounded-[28px] p-6 safe-bottom-pad max-h-[88dvh] calm-scroll',
          className,
        )}
      >
        <div className="sm:hidden mx-auto w-10 h-1 rounded-full bg-[var(--hairline-strong)] mb-4 -mt-2" />
        {(title || subtitle) && (
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              {title && (
                <h2 id={headingId} className="text-base font-semibold tracking-tight text-[var(--ink-1)]">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p id={subtitleId} className="text-xs text-[var(--ink-2)] mt-1 leading-relaxed">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                triggerTactile('detent');
                onClose();
              }}
              aria-label="关闭"
              className="group h-8 w-8 rounded-full surface-panel inline-flex items-center justify-center text-[var(--ink-2)] hover:text-[var(--ink-1)] cursor-pointer transition-all active:scale-[0.88]"
            >
              <X className="h-4 w-4 transition-transform duration-200 group-hover:rotate-90" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}
