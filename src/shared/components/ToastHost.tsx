import { X } from 'lucide-react';
import { useToastStore } from '@/shared/store/useToastStore';
import { cn } from '@/shared/utils/cn';

export function ToastHost() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 md:bottom-6 md:left-auto md:right-6 md:translate-x-0 z-[60] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="toast-enter pointer-events-auto surface-card rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-[var(--ink-1)]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full shrink-0',
                toast.tone === 'success' && 'bg-[var(--accent-break)]',
                toast.tone === 'warning' && 'bg-[var(--danger)]',
                toast.tone === 'info' && 'bg-[var(--accent)]',
              )}
            />
            <span className="truncate">{toast.message}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  dismiss(toast.id);
                }}
                className="px-2 py-1 rounded-md text-[11px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer transition-colors"
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="关闭提示"
              className="h-6 w-6 rounded-md inline-flex items-center justify-center text-[var(--ink-3)] hover:text-[var(--ink-1)] cursor-pointer transition-colors"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
