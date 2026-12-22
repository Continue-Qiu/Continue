import { create } from 'zustand';
import { CLOCK_FACES } from '@/domain/constants/presets';
import type {
  AmbientBackdropMode,
  AmbientStyleId,
  ClockFaceId,
  DurationConfig,
  ThemeId,
} from '@/domain/models/focus';
import { readStorage, writeStorage } from '@/infrastructure/storage/localRepository';
import { STORAGE_KEYS } from '@/infrastructure/storage/storageKeys';

export interface SettingsState {
  theme: ThemeId;
  clockFace: ClockFaceId;
  ambientBackdrop: AmbientBackdropMode;
  ambientStyle: AmbientStyleId;
  customDurations: DurationConfig;
  autoStartBreak: boolean;
  autoStartNextFocus: boolean;
  soundChimeEnabled: boolean;
  tactileSoundEnabled: boolean;
  wakeLockEnabled: boolean;
  notificationsEnabled: boolean;
  setTheme: (theme: ThemeId) => void;
  setClockFace: (clockFace: ClockFaceId) => void;
  setAmbientBackdrop: (mode: AmbientBackdropMode) => void;
  setAmbientStyle: (style: AmbientStyleId) => void;
  cycleClockFace: () => ClockFaceId;
  updateCustomDurations: (patch: Partial<DurationConfig>) => void;
  toggleSetting: (
    key:
      | 'autoStartBreak'
      | 'autoStartNextFocus'
      | 'soundChimeEnabled'
      | 'tactileSoundEnabled'
      | 'wakeLockEnabled'
      | 'notificationsEnabled',
  ) => void;
  hydrate: (payload: Partial<PersistedSettings>) => void;
  resetDefaults: () => void;
}

export interface PersistedSettings {
  theme: ThemeId;
  clockFace: ClockFaceId;
  ambientBackdrop: AmbientBackdropMode;
  ambientStyle: AmbientStyleId;
  customDurations: DurationConfig;
  autoStartBreak: boolean;
  autoStartNextFocus: boolean;
  soundChimeEnabled: boolean;
  tactileSoundEnabled: boolean;
  wakeLockEnabled: boolean;
  notificationsEnabled: boolean;
}

export const DEFAULT_SETTINGS: PersistedSettings = {
  theme: 'obsidian',
  clockFace: 'chronograph',
  ambientBackdrop: 'immersive',
  ambientStyle: 'silk',
  customDurations: {
    focusMinutes: 35,
    shortBreakMinutes: 7,
    longBreakMinutes: 18,
    cyclesBeforeLongBreak: 4,
  },
  autoStartBreak: false,
  autoStartNextFocus: false,
  soundChimeEnabled: true,
  tactileSoundEnabled: true,
  wakeLockEnabled: true,
  notificationsEnabled: true,
};

function loadInitialSettings(): PersistedSettings {
  const stored = readStorage<Partial<PersistedSettings>>(STORAGE_KEYS.settings, {});
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    customDurations: {
      ...DEFAULT_SETTINGS.customDurations,
      ...(stored.customDurations ?? {}),
    },
  };
}

function persistSettings(state: SettingsState): void {
  const data: PersistedSettings = {
    theme: state.theme,
    clockFace: state.clockFace,
    ambientBackdrop: state.ambientBackdrop,
    ambientStyle: state.ambientStyle,
    customDurations: state.customDurations,
    autoStartBreak: state.autoStartBreak,
    autoStartNextFocus: state.autoStartNextFocus,
    soundChimeEnabled: state.soundChimeEnabled,
    tactileSoundEnabled: state.tactileSoundEnabled,
    wakeLockEnabled: state.wakeLockEnabled,
    notificationsEnabled: state.notificationsEnabled,
  };
  writeStorage(STORAGE_KEYS.settings, data);
}

const initial = loadInitialSettings();

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...initial,
  setTheme: (theme) => {
    set({ theme });
    persistSettings(get());
  },
  setClockFace: (clockFace) => {
    set({ clockFace });
    persistSettings(get());
  },
  setAmbientBackdrop: (ambientBackdrop) => {
    set({ ambientBackdrop });
    persistSettings(get());
  },
  setAmbientStyle: (ambientStyle) => {
    set({ ambientStyle });
    persistSettings(get());
  },
  cycleClockFace: () => {
    const current = get().clockFace;
    const idx = CLOCK_FACES.findIndex((item) => item.id === current);
    const next = CLOCK_FACES[(idx + 1) % CLOCK_FACES.length].id;
    set({ clockFace: next });
    persistSettings(get());
    return next;
  },
  updateCustomDurations: (patch) => {
    set((state) => ({
      customDurations: {
        focusMinutes: Math.max(1, Math.min(180, patch.focusMinutes ?? state.customDurations.focusMinutes)),
        shortBreakMinutes: Math.max(
          1,
          Math.min(60, patch.shortBreakMinutes ?? state.customDurations.shortBreakMinutes),
        ),
        longBreakMinutes: Math.max(
          1,
          Math.min(90, patch.longBreakMinutes ?? state.customDurations.longBreakMinutes),
        ),
        cyclesBeforeLongBreak: Math.max(
          1,
          Math.min(12, patch.cyclesBeforeLongBreak ?? state.customDurations.cyclesBeforeLongBreak),
        ),
      },
    }));
    persistSettings(get());
  },
  toggleSetting: (key) => {
    set((state) => ({ [key]: !state[key] } as Pick<SettingsState, typeof key>));
    persistSettings(get());
  },
  hydrate: (payload) => {
    set((state) => ({
      theme: payload.theme ?? state.theme,
      clockFace: payload.clockFace ?? state.clockFace,
      ambientBackdrop: payload.ambientBackdrop ?? state.ambientBackdrop,
      ambientStyle:
        payload.ambientStyle === 'silk' || payload.ambientStyle === 'glow'
          ? payload.ambientStyle
          : state.ambientStyle,
      customDurations: {
        ...state.customDurations,
        ...(payload.customDurations ?? {}),
      },
      autoStartBreak: payload.autoStartBreak ?? state.autoStartBreak,
      autoStartNextFocus: payload.autoStartNextFocus ?? state.autoStartNextFocus,
      soundChimeEnabled: payload.soundChimeEnabled ?? state.soundChimeEnabled,
      tactileSoundEnabled: payload.tactileSoundEnabled ?? state.tactileSoundEnabled,
      wakeLockEnabled: payload.wakeLockEnabled ?? state.wakeLockEnabled,
      notificationsEnabled: payload.notificationsEnabled ?? state.notificationsEnabled,
    }));
    persistSettings(get());
  },
  resetDefaults: () => {
    set(DEFAULT_SETTINGS);
    persistSettings(get());
  },
}));
