import { useEffect, type ReactNode } from 'react';
import { ACCENT_PRESETS, THEMES } from '@/domain/constants/presets';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import { UI_FONTS } from '@/features/settings/preferences';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { platform } from '@/platform';
import { ToastHost } from '@/shared/components/ToastHost';
import '@/features/settings/settingsTypography.css';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const num = Number.parseInt(clean, 16);
  if (Number.isNaN(num)) return `rgba(229, 91, 52, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function AppProviders({ children }: { children: ReactNode }) {
  const theme = useSettingsStore((state) => state.theme);
  const fontFamily = useSettingsStore((state) => state.fontFamily);
  const surfaceStyle = useSettingsStore((state) => state.surfaceStyle);
  const glassOpacity = useSettingsStore((state) => state.glassOpacity);
  const glassBlur = useSettingsStore((state) => state.glassBlur);
  const accentPreset = useSettingsStore((state) => state.accentPreset);
  const clockScale = useSettingsStore((state) => state.clockScale);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-surface', surfaceStyle);
  }, [surfaceStyle]);

  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute('data-ui-font', fontFamily !== 'default');
    root.style.setProperty('--continue-ui-font', UI_FONTS[fontFamily].stack);
  }, [fontFamily]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-surface', surfaceStyle);
  }, [surfaceStyle]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    const meta = THEMES.find((item) => item.id === theme);
    if (meta) {
      const tag = document.querySelector('meta[name="theme-color"]');
      tag?.setAttribute('content', meta.themeColor);
    }
    void platform.statusBar.sync(theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-surface', surfaceStyle);
  }, [surfaceStyle]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--glass-opacity', String(glassOpacity));
    root.style.setProperty('--glass-blur', `${glassBlur}px`);
    root.style.setProperty('--clock-scale', String(clockScale));
  }, [glassOpacity, glassBlur, clockScale]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-surface', surfaceStyle);
  }, [surfaceStyle]);

  useEffect(() => {
    const root = document.documentElement;
    const isLight = theme === 'paper';
    if (accentPreset === 'theme') {
      root.style.removeProperty('--accent');
      root.style.removeProperty('--accent-hover');
      root.style.removeProperty('--accent-soft');
      root.style.removeProperty('--accent-ink');
      root.style.removeProperty('--heat-1');
      root.style.removeProperty('--heat-2');
      root.style.removeProperty('--heat-3');
      root.style.removeProperty('--heat-4');
      return;
    }

    const found = ACCENT_PRESETS.find((item) => item.id === accentPreset);
    if (!found) return;
    const mainHex = isLight ? found.light : found.dark;
    const hoverHex = isLight ? found.lightHover : found.darkHover;

    root.style.setProperty('--accent', mainHex);
    root.style.setProperty('--accent-hover', hoverHex);
    root.style.setProperty('--accent-soft', hexToRgba(mainHex, isLight ? 0.13 : 0.18));
    root.style.setProperty('--accent-ink', isLight ? '#FCFBF8' : found.ink);
    root.style.setProperty('--heat-1', hexToRgba(mainHex, 0.26));
    root.style.setProperty('--heat-2', hexToRgba(mainHex, 0.5));
    root.style.setProperty('--heat-3', hexToRgba(mainHex, 0.75));
    root.style.setProperty('--heat-4', mainHex);
  }, [accentPreset, theme]);

  return (
    <ErrorBoundary>
      {children}
      <ToastHost />
    </ErrorBoundary>
  );
}
