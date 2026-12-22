import { create } from 'zustand';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning';
  action?: ToastAction;
}

interface ToastState {
  toasts: ToastItem[];
  push: (
    message: string,
    tone?: ToastItem['tone'],
    options?: { action?: ToastAction; durationMs?: number },
  ) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (message, tone = 'info', options) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const duration = options?.durationMs ?? (options?.action ? 4200 : 2600);
    set((state) => ({
      toasts: [...state.toasts.slice(-2), { id, message, tone, action: options?.action }],
    }));
    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((item) => item.id !== id),
      }));
    }, duration);
  },
  dismiss: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((item) => item.id !== id),
    })),
}));
