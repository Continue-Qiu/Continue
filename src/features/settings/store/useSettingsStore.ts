import { create } from 'zustand';
import {
  ACCENT_PRESETS,
  CLOCK_FACES,
  DEFAULT_DOCK_ITEMS,
  DOCK_ITEM_CATALOG,
} from '@/domain/constants/presets';
import type {
  AccentPresetId,
  AmbientBackdropMode,
  AmbientStyleId,
  ClockFaceId,
  DockItemId,
  DurationConfig,
  FocusStageLayout,
  NavPosition,
  SoundProfileId,
  ThemeId,
} from '@/domain/models/focus';
import { readStorage, writeStorage } from '@/infrastructure/storage/localRepository';
import { STORAGE_KEYS } from '@/infrastructure/storage/storageKeys';

export type AccentChoice = 'theme' | AccentPresetId;
export type GlassMaterialPreset = 'crystal' | 'balanced' | 'frosted';

const VALID_DOCK_IDS = new Set<DockItemId>(DOCK_ITEM_CATALOG.map((item) => item.id));
const VALID_ACCENT_CHOICES = new Set<string>(['theme', ...ACCENT_PRESETS.map((item) => item.id)]);

function sanitizeAccentChoice(input: unknown, fallback: AccentChoice): AccentChoice {
  return typeof input === 'string' && VALID_ACCENT_CHOICES.has(input)
    ? (input as AccentChoice)
    : fallback;
}

function sanitizeDockItems(input: unknown): DockItemId[] {
  if (!Array.isArray(input)) return [...DEFAULT_DOCK_ITEMS];
  const seen = new Set<DockItemId>();
  for (const item of input) {
    if (typeof item === 'string' && VALID_DOCK_IDS.has(item as DockItemId)) {
      seen.add(item as DockItemId);
    }
  }
  return Array.from(seen);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export interface PersistedSettings {
  theme: ThemeId;
  clockFace: ClockFaceId;
  ambientBackdrop: AmbientBackdropMode;
  ambientStyle: AmbientStyleId;
  soundProfile: SoundProfileId;
  navPosition: NavPosition;
  focusStageLayout: FocusStageLayout;
  clockScale: number;
  showStatusLine: boolean;
  showQuickAdjust: boolean;
  showFocusDock: boolean;
  dockItems: DockItemId[];
  glassOpacity: number;
  glassBlur: number;
  accentPreset: AccentChoice;
  customDurations: DurationConfig;
  autoStartBreak: boolean;
  autoStartNextFocus: boolean;
  soundChimeEnabled: boolean;
  tactileSoundEnabled: boolean;
  wakeLockEnabled: boolean;
  notificationsEnabled: boolean;
}

export interface SettingsState extends PersistedSettings {
  setTheme: (theme: ThemeId) => void;
  setClockFace: (clockFace: ClockFaceId) => void;
  setAmbientBackdrop: (mode: AmbientBackdropMode) => void;
  setAmbientStyle: (style: AmbientStyleId) => void;
  setSoundProfile: (profile: SoundProfileId) => void;
  setNavPosition: (pos: NavPosition) => void;
  setFocusStageLayout: (layout: FocusStageLayout) => void;
  setClockScale: (scale: number) => void;
  setGlassOpacity: (opacity: number) => void;
  setGlassBlur: (blur: number) => void;
  applyGlassPreset: (preset: GlassMaterialPreset) => void;
  setAccentPreset: (accent: AccentChoice) => void;
  toggleLayoutFlag: (key: 'showStatusLine' | 'showQuickAdjust' | 'showFocusDock') => void;
  toggleDockItem: (id: DockItemId) => void;
  moveDockItem: (id: DockItemId, direction: -1 | 1) => void;
  resetLayoutDefaults: () => void;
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

export const DEFAULT_LAYOUT_SETTINGS = {
  navPosition: 'auto' as NavPosition,
  focusStageLayout: 'minimal' as FocusStageLayout,
  clockScale: 1,
  showStatusLine: true,
  showQuickAdjust: true,
  showFocusDock: true,
  dockItems: [...DEFAULT_DOCK_ITEMS] as DockItemId[],
  glassOpacity: 0.44,
  glassBlur: 32,
  accentPreset: 'theme' as AccentChoice,
};

export const DEFAULT_SETTINGS: PersistedSettings = {
  theme: 'obsidian',
  clockFace: 'chronograph',
  ambientBackdrop: 'immersive',
  ambientStyle: 'silk',
  soundProfile: 'crystal',
  ...DEFAULT_LAYOUT_SETTINGS,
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
    clockScale:
      typeof stored.clockScale === 'number' ? clamp(stored.clockScale, 0.75, 1.25) : DEFAULT_SETTINGS.clockScale,
    glassOpacity:
      typeof stored.glassOpacity === 'number'
        ? clamp(stored.glassOpacity, 0.2, 0.82)
        : DEFAULT_SETTINGS.glassOpacity,
    glassBlur:
      typeof stored.glassBlur === 'number' ? clamp(stored.glassBlur, 12, 48) : DEFAULT_SETTINGS.glassBlur,
    dockItems: stored.dockItems ? sanitizeDockItems(stored.dockItems) : [...DEFAULT_DOCK_ITEMS],
    accentPreset: sanitizeAccentChoice(stored.accentPreset, DEFAULT_SETTINGS.accentPreset),
    customDurations: {
      ...DEFAULT_SETTINGS.customDurations,
      ...(stored.customDurations ?? {}),
    },
  };
}

export function extractPersistedSettings(state: PersistedSettings): PersistedSettings {
  return {
    theme: state.theme,
    clockFace: state.clockFace,
    ambientBackdrop: state.ambientBackdrop,
    ambientStyle: state.ambientStyle,
    soundProfile: state.soundProfile,
    navPosition: state.navPosition,
    focusStageLayout: state.focusStageLayout,
    clockScale: state.clockScale,
    showStatusLine: state.showStatusLine,
    showQuickAdjust: state.showQuickAdjust,
    showFocusDock: state.showFocusDock,
    dockItems: state.dockItems,
    glassOpacity: state.glassOpacity,
    glassBlur: state.glassBlur,
    accentPreset: state.accentPreset,
    customDurations: state.customDurations,
    autoStartBreak: state.autoStartBreak,
    autoStartNextFocus: state.autoStartNextFocus,
    soundChimeEnabled: state.soundChimeEnabled,
    tactileSoundEnabled: state.tactileSoundEnabled,
    wakeLockEnabled: state.wakeLockEnabled,
    notificationsEnabled: state.notificationsEnabled,
  };
}

function persistSettings(state: SettingsState): void {
  writeStorage(STORAGE_KEYS.settings, extractPersistedSettings(state));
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
  setSoundProfile: (soundProfile) => {
    set({ soundProfile });
    persistSettings(get());
  },
  setNavPosition: (navPosition) => {
    set({ navPosition });
    persistSettings(get());
  },
  setFocusStageLayout: (focusStageLayout) => {
    set({ focusStageLayout });
    persistSettings(get());
  },
  setClockScale: (scale) => {
    set({ clockScale: Number(clamp(scale, 0.75, 1.25).toFixed(2)) });
    persistSettings(get());
  },
  setGlassOpacity: (opacity) => {
    set({ glassOpacity: Number(clamp(opacity, 0.2, 0.82).toFixed(2)) });
    persistSettings(get());
  },
  setGlassBlur: (blur) => {
    set({ glassBlur: Math.round(clamp(blur, 12, 48)) });
    persistSettings(get());
  },
  applyGlassPreset: (preset) => {
    if (preset === 'crystal') {
      set({ glassOpacity: 0.28, glassBlur: 26 });
    } else if (preset === 'balanced') {
      set({ glassOpacity: 0.44, glassBlur: 32 });
    } else {
      set({ glassOpacity: 0.66, glassBlur: 40 });
    }
    persistSettings(get());
  },
  setAccentPreset: (accentPreset) => {
    set({ accentPreset });
    persistSettings(get());
  },
  toggleLayoutFlag: (key) => {
    set((state) => ({ [key]: !state[key] } as Pick<SettingsState, typeof key>));
    persistSettings(get());
  },
  toggleDockItem: (id) => {
    set((state) => {
      const exists = state.dockItems.includes(id);
      const next = exists
        ? state.dockItems.filter((item) => item !== id)
        : [...state.dockItems, id];
      return { dockItems: next };
    });
    persistSettings(get());
  },
  moveDockItem: (id, direction) => {
    set((state) => {
      const idx = state.dockItems.indexOf(id);
      if (idx === -1) return {};
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= state.dockItems.length) return {};
      const next = [...state.dockItems];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return { dockItems: next };
    });
    persistSettings(get());
  },
  resetLayoutDefaults: () => {
    set({ ...DEFAULT_LAYOUT_SETTINGS });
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
        focusMinutes: clamp(patch.focusMinutes ?? state.customDurations.focusMinutes, 1, 180),
        shortBreakMinutes: clamp(
          patch.shortBreakMinutes ?? state.customDurations.shortBreakMinutes,
          1,
          60,
        ),
        longBreakMinutes: clamp(
          patch.longBreakMinutes ?? state.customDurations.longBreakMinutes,
          1,
          90,
        ),
        cyclesBeforeLongBreak: clamp(
          patch.cyclesBeforeLongBreak ?? state.customDurations.cyclesBeforeLongBreak,
          1,
          12,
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
      soundProfile:
        payload.soundProfile === 'crystal' ||
        payload.soundProfile === 'mechanical' ||
        payload.soundProfile === 'zen'
          ? payload.soundProfile
          : state.soundProfile,
      navPosition:
        payload.navPosition === 'auto' ||
        payload.navPosition === 'bottom' ||
        payload.navPosition === 'left' ||
        payload.navPosition === 'top'
          ? payload.navPosition
          : state.navPosition,
      focusStageLayout:
        payload.focusStageLayout === 'minimal' || payload.focusStageLayout === 'split'
          ? payload.focusStageLayout
          : state.focusStageLayout,
      clockScale:
        typeof payload.clockScale === 'number'
          ? clamp(payload.clockScale, 0.75, 1.25)
          : state.clockScale,
      showStatusLine:
        typeof payload.showStatusLine === 'boolean' ? payload.showStatusLine : state.showStatusLine,
      showQuickAdjust:
        typeof payload.showQuickAdjust === 'boolean'
          ? payload.showQuickAdjust
          : state.showQuickAdjust,
      showFocusDock:
        typeof payload.showFocusDock === 'boolean' ? payload.showFocusDock : state.showFocusDock,
      dockItems: payload.dockItems ? sanitizeDockItems(payload.dockItems) : state.dockItems,
      glassOpacity:
        typeof payload.glassOpacity === 'number'
          ? clamp(payload.glassOpacity, 0.2, 0.82)
          : state.glassOpacity,
      glassBlur:
        typeof payload.glassBlur === 'number'
          ? Math.round(clamp(payload.glassBlur, 12, 48))
          : state.glassBlur,
      accentPreset: sanitizeAccentChoice(payload.accentPreset, state.accentPreset),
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
    set({ ...DEFAULT_SETTINGS, dockItems: [...DEFAULT_DOCK_ITEMS] });
    persistSettings(get());
  },
}));
