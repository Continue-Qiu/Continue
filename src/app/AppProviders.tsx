import { useEffect, type ReactNode } from 'react';
import { ACCENT_PRESETS, THEMES } from '@/domain/constants/presets';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { UI_FONTS } from '@/features/settings/preferences';
import {
  extractPersistedSettings,
  useSettingsStore,
} from '@/features/settings/store/useSettingsStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { buildBackupPayload } from '@/infrastructure/storage/localRepository';
import {
  loadSnapshotFromLocalVault,
  scheduleLocalVaultAutoSave,
} from '@/infrastructure/storage/localVault';
import { mergeFocusSessions } from '@/infrastructure/sync/webdavSync';
import { platform } from '@/platform';
import { ToastHost } from '@/shared/components/ToastHost';
import { useToastStore } from '@/shared/store/useToastStore';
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
  const clockDigitScale = useSettingsStore((state) => state.clockDigitScale);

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
    root.style.setProperty('--glass-opacity', String(glassOpacity));
    root.style.setProperty('--glass-blur', `${glassBlur}px`);
    root.style.setProperty('--clock-scale', String(clockScale));
    root.style.setProperty('--clock-digit-scale', String(clockDigitScale));
  }, [glassOpacity, glassBlur, clockScale, clockDigitScale]);

  // 冷启动自动从本机持久化保险库恢复/合并专注数据，并在每次数据变化时自动镜像保存
  useEffect(() => {
    let hydrated = false;
    const buildCurrentPayload = () => {
      const focus = useFocusStore.getState();
      const settings = useSettingsStore.getState();
      const sound = useSoundStore.getState();
      return buildBackupPayload({
        sessions: focus.sessions,
        settings: extractPersistedSettings(settings),
        sound: {
          masterVolume: sound.masterVolume,
          levels: sound.levels,
          activePresetId: sound.activePresetId,
          backdropPresetId: sound.backdropPresetId,
        },
      });
    };

    void loadSnapshotFromLocalVault().then((vaultPayload) => {
      if (vaultPayload) {
        const currentSessions = useFocusStore.getState().sessions;
        const merged = mergeFocusSessions(currentSessions, vaultPayload.sessions);
        const recoveredCount = Math.max(0, merged.length - currentSessions.length);

        if (recoveredCount > 0) {
          useFocusStore.getState().replaceSessions(merged);
          // 若原 localStorage 为空（例如 WebView 被清理或重装），一并恢复偏好与声景
          if (currentSessions.length === 0) {
            if (vaultPayload.settings && typeof vaultPayload.settings === 'object') {
              useSettingsStore
                .getState()
                .hydrate(vaultPayload.settings as Parameters<ReturnType<typeof useSettingsStore.getState>['hydrate']>[0]);
            }
            if (vaultPayload.sound && typeof vaultPayload.sound === 'object') {
              useSoundStore
                .getState()
                .hydrate(vaultPayload.sound as Parameters<ReturnType<typeof useSoundStore.getState>['hydrate']>[0]);
            }
            useFocusStore.getState().syncCustomDurations();
          }
          useToastStore
            .getState()
            .push(`已从本机保险库自动恢复 ${recoveredCount} 条历史专注记录`, 'success');
        }
      }
      hydrated = true;
      // 启动完成后同步落盘一份最新镜像
      scheduleLocalVaultAutoSave(buildCurrentPayload, 800);
    });

    const triggerSave = () => {
      if (!hydrated) return;
      scheduleLocalVaultAutoSave(buildCurrentPayload);
    };

    let prevSessions = useFocusStore.getState().sessions;
    const unsubFocus = useFocusStore.subscribe((state) => {
      if (state.sessions !== prevSessions) {
        prevSessions = state.sessions;
        triggerSave();
      }
    });
    const unsubSettings = useSettingsStore.subscribe(triggerSave);
    const unsubSound = useSoundStore.subscribe(triggerSave);

    return () => {
      unsubFocus();
      unsubSettings();
      unsubSound();
    };
  }, []);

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
