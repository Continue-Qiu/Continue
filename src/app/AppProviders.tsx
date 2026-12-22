import { useEffect, type ReactNode } from 'react';
import { THEMES } from '@/domain/constants/presets';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { platform } from '@/platform';
import { ToastHost } from '@/shared/components/ToastHost';

export function AppProviders({ children }: { children: ReactNode }) {
  const theme = useSettingsStore((state) => state.theme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = THEMES.find((item) => item.id === theme);
    if (meta) {
      const tag = document.querySelector('meta[name="theme-color"]');
      tag?.setAttribute('content', meta.themeColor);
    }
    void platform.statusBar.sync(theme);
  }, [theme]);

  return (
    <ErrorBoundary>
      {children}
      <ToastHost />
    </ErrorBoundary>
  );
}
