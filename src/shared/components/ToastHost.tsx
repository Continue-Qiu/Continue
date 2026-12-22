import { X } from 'lucide-react';
import { useToastStore } from '@/shared/store/useToastStore';
import { cn } from '@/shared/utils/cn';

/**
 * iOS 灵动岛风格液态玻璃悬浮通知胶囊
 */
export function ToastHost() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 md:bottom-7 md:left-auto md:right-7 md:translate-x-0 z-[60] flex flex-col items-center md:items-end gap-2 w-[calc(100%-2rem)] max-w-sm pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="toast-enter pointer-events-auto ios-glass-nav rounded-full pl-4 pr-2.5 py-2 flex items-center justify-between gap-3 text-xs text-[var(--ink-1)] max-w-full"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={cn(
                'h-2 w-2 rounded-full shrink-0 shadow-[0_0_8px_currentColor]',
                toast.tone === 'success' && 'bg-[var(--accent-break)] text-[var(--accent-break)]',
                toast.tone === 'warning' && 'bg-[var(--danger)] text-[var(--danger)]',
                toast.tone === 'info' && 'bg-[var(--accent)] text-[var(--accent)]',
              )}
            />
            <span className="truncate font-medium">{toast.message}</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  dismiss(toast.id);
                }}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer transition-all active:scale-90"
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="关闭提示"
              className="h-6 w-6 rounded-full inline-flex items-center justify-center text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:bg-white/10 cursor-pointer transition-all active:scale-90"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
