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
  AmbientSourceId,
  AmbientStyleId,
  ClockFaceId,
  DockItemId,
  DurationConfig,
  FocusGuardrailMode,
  FocusStageLayout,
  NavPosition,
  SoundProfileId,
  SurfaceStyleId,
  ThemeId,
} from '@/domain/models/focus';
import {
  CLOCK_DIGIT_CUSTOM_COLOR_DEFAULT,
  CLOCK_DIGIT_SCALE_DEFAULT,
  sanitizeAmbientSpeed,
  sanitizeClockDigitColor,
  sanitizeClockDigitScale,
  sanitizeClockDigitStyle,
  sanitizeClockHexColor,
  sanitizeFontFamily,
  sanitizeGuardrailMode,
  type ClockDigitColorId,
  type ClockDigitStyleId,
  type ExperiencePresetId,
  type FontFamilyId,
} from '@/features/settings/preferences';
import { readStorage, writeStorage } from '@/infrastructure/storage/localRepository';
import { STORAGE_KEYS } from '@/infrastructure/storage/storageKeys';

export type AccentChoice = 'theme' | AccentPresetId;
export type GlassMaterialPreset = 'crystal' | 'balanced' | 'frosted';

interface ExperienceLayout {
  surfaceStyle: SurfaceStyleId;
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
}

const VALID_DOCK_IDS = new Set<DockItemId>(DOCK_ITEM_CATALOG.map((item) => item.id));
const VALID_CLOCK_IDS = new Set<ClockFaceId>(CLOCK_FACES.map((item) => item.id));
const VALID_ACCENT_CHOICES = new Set<string>(['theme', ...ACCENT_PRESETS.map((item) => item.id)]);

function sanitizeAmbientStyle(_input: unknown, _fallback: AmbientStyleId): AmbientStyleId {
  return 'glow';
}

function sanitizeAmbientSource(input: unknown, fallback: AmbientSourceId): AmbientSourceId {
  return input === 'flow' || input === 'video' ? input : fallback;
}

function sanitizeClockFace(input: unknown, fallback: ClockFaceId): ClockFaceId {
  return typeof input === 'string' && VALID_CLOCK_IDS.has(input as ClockFaceId)
    ? (input as ClockFaceId)
    : fallback;
}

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

export interface PersistedSettings extends ExperienceLayout {
  theme: ThemeId;
  clockFace: ClockFaceId;
  ambientBackdrop: AmbientBackdropMode;
  ambientStyle: AmbientStyleId;
  ambientSource: AmbientSourceId;
  ambientSpeed: number;
  soundProfile: SoundProfileId;
  fontFamily: FontFamilyId;
  clockDigitScale: number;
  clockDigitStyle: ClockDigitStyleId;
  clockDigitColor: ClockDigitColorId;
  clockDigitCustomColor: string;
  /** 外观默认值的迁移版本：确保旧版默认表盘能一次性升级为待机巨幕。 */
  appearanceDefaultsVersion: number;
  experiencePreset: ExperiencePresetId;
  customExperienceLayout: ExperienceLayout | null;
  customDurations: DurationConfig;
  autoStartBreak: boolean;
  autoStartNextFocus: boolean;
  soundChimeEnabled: boolean;
  tactileSoundEnabled: boolean;
  wakeLockEnabled: boolean;
  notificationsEnabled: boolean;
  guardrailMode: FocusGuardrailMode;
}

export interface SettingsState extends PersistedSettings {
  setTheme: (theme: ThemeId) => void;
  setFontFamily: (font: FontFamilyId) => void;
  applyExperiencePreset: (preset: ExperiencePresetId) => void;
  setClockFace: (clockFace: ClockFaceId) => void;
  setAmbientBackdrop: (mode: AmbientBackdropMode) => void;
  setAmbientStyle: (style: AmbientStyleId) => void;
  setAmbientSource: (source: AmbientSourceId) => void;
  setAmbientSpeed: (speed: number) => void;
  setGuardrailMode: (mode: FocusGuardrailMode) => void;
  setClockDigitScale: (scale: number) => void;
  setClockDigitStyle: (style: ClockDigitStyleId) => void;
  setClockDigitColor: (color: ClockDigitColorId) => void;
  setClockDigitCustomColor: (hex: string) => void;
  setSoundProfile: (profile: SoundProfileId) => void;
  setSurfaceStyle: (style: SurfaceStyleId) => void;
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

export const DEFAULT_LAYOUT_SETTINGS: ExperienceLayout = {
  surfaceStyle: 'default',
  navPosition: 'auto',
  focusStageLayout: 'minimal',
  clockScale: 1,
  showStatusLine: true,
  showQuickAdjust: true,
  showFocusDock: true,
  dockItems: [...DEFAULT_DOCK_ITEMS],
  glassOpacity: 0.44,
  glassBlur: 32,
  accentPreset: 'theme',
};

const MINIMAL_LAYOUT_SETTINGS: ExperienceLayout = {
  ...DEFAULT_LAYOUT_SETTINGS,
  showStatusLine: false,
  showQuickAdjust: false,
  showFocusDock: false,
};

const STANDBY_LAYOUT_SETTINGS: ExperienceLayout = {
  ...DEFAULT_LAYOUT_SETTINGS,
  showStatusLine: true,
  showQuickAdjust: false,
  showFocusDock: true,
};

function sanitizeLayout(input: Partial<ExperienceLayout>, fallback: ExperienceLayout): ExperienceLayout {
  const validNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
  return {
    surfaceStyle: input.surfaceStyle === 'default' || input.surfaceStyle === 'glass'
      ? input.surfaceStyle : fallback.surfaceStyle,
    navPosition: input.navPosition === 'auto' || input.navPosition === 'bottom' ||
      input.navPosition === 'left' || input.navPosition === 'top' ? input.navPosition : fallback.navPosition,
    focusStageLayout: input.focusStageLayout === 'minimal' || input.focusStageLayout === 'split'
      ? input.focusStageLayout : fallback.focusStageLayout,
    clockScale: validNumber(input.clockScale) ? clamp(input.clockScale, 0.75, 1.25) : fallback.clockScale,
    showStatusLine: typeof input.showStatusLine === 'boolean' ? input.showStatusLine : fallback.showStatusLine,
    showQuickAdjust: typeof input.showQuickAdjust === 'boolean' ? input.showQuickAdjust : fallback.showQuickAdjust,
    showFocusDock: typeof input.showFocusDock === 'boolean' ? input.showFocusDock : fallback.showFocusDock,
    dockItems: Array.isArray(input.dockItems) ? sanitizeDockItems(input.dockItems) : [...fallback.dockItems],
    glassOpacity: validNumber(input.glassOpacity) ? clamp(input.glassOpacity, 0.2, 0.82) : fallback.glassOpacity,
    glassBlur: validNumber(input.glassBlur) ? Math.round(clamp(input.glassBlur, 12, 48)) : fallback.glassBlur,
    accentPreset: sanitizeAccentChoice(input.accentPreset, fallback.accentPreset),
  };
}

function layoutMatches(layout: ExperienceLayout, preset: ExperienceLayout): boolean {
  return (Object.keys(DEFAULT_LAYOUT_SETTINGS) as (keyof ExperienceLayout)[]).every((key) =>
    key === 'dockItems'
      ? layout.dockItems.length === preset.dockItems.length &&
        layout.dockItems.every((id, index) => id === preset.dockItems[index])
      : layout[key] === preset[key],
  );
}

function readExperience(input: Partial<PersistedSettings>, fallback: PersistedSettings) {
  const layout = sanitizeLayout(input, fallback);
  const explicitPreset =
    input.experiencePreset === 'custom' ||
    input.experiencePreset === 'minimal' ||
    input.experiencePreset === 'standby' ||
    input.experiencePreset === 'default'
      ? input.experiencePreset
      : undefined;
  const keepCustom = explicitPreset === 'custom' ||
    (!explicitPreset && fallback.experiencePreset === 'custom' && layoutMatches(layout, fallback));
  const effectiveClock = sanitizeClockFace(input.clockFace, fallback.clockFace);
  const isStandbyMatch =
    layoutMatches(layout, STANDBY_LAYOUT_SETTINGS) &&
    effectiveClock === 'standby';
  const experiencePreset: ExperiencePresetId = keepCustom
    ? 'custom'
    : (explicitPreset === 'standby' && layoutMatches(layout, STANDBY_LAYOUT_SETTINGS)) || isStandbyMatch
      ? 'standby'
      : layoutMatches(layout, DEFAULT_LAYOUT_SETTINGS) ? 'default'
        : layoutMatches(layout, MINIMAL_LAYOUT_SETTINGS) ? 'minimal' : 'custom';
  const saved = input.customExperienceLayout === undefined ? fallback.customExperienceLayout : input.customExperienceLayout;
  return {
    ...layout,
    experiencePreset,
    customExperienceLayout: experiencePreset === 'custom' ? layout
      : saved && typeof saved === 'object' && !Array.isArray(saved)
        ? sanitizeLayout(saved, DEFAULT_LAYOUT_SETTINGS) : null,
  };
}

export const DEFAULT_SETTINGS: PersistedSettings = {
  theme: 'obsidian',
  clockFace: 'standby',
  ambientBackdrop: 'immersive',
  ambientStyle: 'glow',
  ambientSource: 'flow',
  ambientSpeed: 1,
  soundProfile: 'crystal',
  fontFamily: 'default',
  clockDigitScale: CLOCK_DIGIT_SCALE_DEFAULT,
  clockDigitStyle: 'rounded',
  clockDigitColor: 'theme',
  clockDigitCustomColor: CLOCK_DIGIT_CUSTOM_COLOR_DEFAULT,
  appearanceDefaultsVersion: 2,
  experiencePreset: 'default',
  customExperienceLayout: null,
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
  guardrailMode: 'off',
};

function loadInitialSettings(): PersistedSettings {
  const stored = readStorage<Partial<PersistedSettings> | null>(STORAGE_KEYS.settings, {}) ?? {};
  const legacyDefaultClock =
    stored.appearanceDefaultsVersion === undefined &&
    stored.clockFace === 'chronograph' &&
    (stored.experiencePreset === undefined || stored.experiencePreset === 'default');
  const clockFace = legacyDefaultClock
    ? DEFAULT_SETTINGS.clockFace
    : sanitizeClockFace(stored.clockFace, DEFAULT_SETTINGS.clockFace);
  const normalized = { ...stored, clockFace };
  return {
    ...DEFAULT_SETTINGS,
    ...normalized,
    clockFace,
    ambientStyle: sanitizeAmbientStyle(stored.ambientStyle, DEFAULT_SETTINGS.ambientStyle),
    ambientSource: sanitizeAmbientSource(stored.ambientSource, DEFAULT_SETTINGS.ambientSource),
    ambientSpeed: sanitizeAmbientSpeed(stored.ambientSpeed, DEFAULT_SETTINGS.ambientSpeed),
    guardrailMode: sanitizeGuardrailMode(stored.guardrailMode, DEFAULT_SETTINGS.guardrailMode),
    ...readExperience(normalized, DEFAULT_SETTINGS),
    fontFamily: sanitizeFontFamily(stored.fontFamily, DEFAULT_SETTINGS.fontFamily),
    clockDigitScale: sanitizeClockDigitScale(stored.clockDigitScale, DEFAULT_SETTINGS.clockDigitScale),
    clockDigitStyle: sanitizeClockDigitStyle(stored.clockDigitStyle, DEFAULT_SETTINGS.clockDigitStyle),
    clockDigitColor: sanitizeClockDigitColor(stored.clockDigitColor, DEFAULT_SETTINGS.clockDigitColor),
    clockDigitCustomColor: sanitizeClockHexColor(
      stored.clockDigitCustomColor,
      DEFAULT_SETTINGS.clockDigitCustomColor,
    ),
    appearanceDefaultsVersion: DEFAULT_SETTINGS.appearanceDefaultsVersion,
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
    ambientSource: state.ambientSource,
    ambientSpeed: state.ambientSpeed,
    soundProfile: state.soundProfile,
    fontFamily: state.fontFamily,
    clockDigitScale: state.clockDigitScale,
    clockDigitStyle: state.clockDigitStyle,
    clockDigitColor: state.clockDigitColor,
    clockDigitCustomColor: state.clockDigitCustomColor,
    appearanceDefaultsVersion: state.appearanceDefaultsVersion,
    experiencePreset: state.experiencePreset,
    customExperienceLayout: state.customExperienceLayout,
    surfaceStyle: state.surfaceStyle,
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
    guardrailMode: state.guardrailMode,
  };
}

function persistSettings(state: SettingsState): void {
  writeStorage(STORAGE_KEYS.settings, extractPersistedSettings(state));
}

const initial = loadInitialSettings();

function customizeLayout(state: SettingsState, patch: Partial<ExperienceLayout>) {
  const layout = sanitizeLayout(patch, state);
  if (layoutMatches(layout, state)) return {};
  return { ...layout, experiencePreset: 'custom' as const, customExperienceLayout: layout };
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...initial,
  setTheme: (theme) => {
    set({ theme });
    persistSettings(get());
  },
  setFontFamily: (fontFamily) => {
    set({ fontFamily: sanitizeFontFamily(fontFamily, get().fontFamily) });
    persistSettings(get());
  },
  setClockDigitScale: (clockDigitScale) => {
    set((state) => ({
      clockDigitScale: sanitizeClockDigitScale(clockDigitScale, state.clockDigitScale),
    }));
    persistSettings(get());
  },
  setClockDigitStyle: (clockDigitStyle) => {
    set({ clockDigitStyle: sanitizeClockDigitStyle(clockDigitStyle, get().clockDigitStyle) });
    persistSettings(get());
  },
  setClockDigitColor: (clockDigitColor) => {
    set({ clockDigitColor: sanitizeClockDigitColor(clockDigitColor, get().clockDigitColor) });
    persistSettings(get());
  },
  setClockDigitCustomColor: (hex) => {
    set((state) => ({
      clockDigitColor: 'custom',
      clockDigitCustomColor: sanitizeClockHexColor(hex, state.clockDigitCustomColor),
    }));
    persistSettings(get());
  },
  applyExperiencePreset: (experiencePreset) => {
    set((state) => {
      if (state.experiencePreset === experiencePreset) return {};
      const layout =
        experiencePreset === 'default'
          ? DEFAULT_LAYOUT_SETTINGS
          : experiencePreset === 'minimal'
            ? MINIMAL_LAYOUT_SETTINGS
            : experiencePreset === 'standby'
              ? STANDBY_LAYOUT_SETTINGS
              : state.customExperienceLayout ?? state;
      const copy = sanitizeLayout(layout, DEFAULT_LAYOUT_SETTINGS);
      const leavingStandby = state.experiencePreset === 'standby' && experiencePreset !== 'standby';
      const standbyPatch: Partial<PersistedSettings> =
        experiencePreset === 'standby'
          ? {
              clockFace: 'standby',
              ambientStyle: 'glow',
              ambientSource: 'flow',
              ambientBackdrop: state.ambientBackdrop === 'off' ? 'immersive' : state.ambientBackdrop,
            }
          : leavingStandby && experiencePreset === 'default'
            ? {
                clockFace: state.clockFace === 'standby' ? DEFAULT_SETTINGS.clockFace : state.clockFace,
                ambientStyle: DEFAULT_SETTINGS.ambientStyle,
              }
            : {};
      return {
        ...copy,
        ...standbyPatch,
        experiencePreset,
        customExperienceLayout: experiencePreset === 'custom' ? copy : state.customExperienceLayout,
      };
    });
    persistSettings(get());
  },
  setClockFace: (clockFace) => {
    set((state) => ({
      clockFace,
      ...(state.experiencePreset === 'standby' && clockFace !== 'standby'
        ? { experiencePreset: 'custom' as const }
        : {}),
    }));
    persistSettings(get());
  },
  setAmbientBackdrop: (ambientBackdrop) => {
    set({ ambientBackdrop });
    persistSettings(get());
  },
  setAmbientStyle: () => {
    set({ ambientStyle: 'glow' });
    persistSettings(get());
  },
  setAmbientSource: (ambientSource) => {
    set({ ambientSource: sanitizeAmbientSource(ambientSource, get().ambientSource) });
    persistSettings(get());
  },
  setAmbientSpeed: (ambientSpeed) => {
    set((state) => ({ ambientSpeed: sanitizeAmbientSpeed(ambientSpeed, state.ambientSpeed) }));
    persistSettings(get());
  },
  setGuardrailMode: (guardrailMode) => {
    set((state) => ({
      guardrailMode: sanitizeGuardrailMode(guardrailMode, state.guardrailMode),
    }));
    persistSettings(get());
  },
  setSoundProfile: (soundProfile) => {
    set({ soundProfile });
    persistSettings(get());
  },
  setSurfaceStyle: (surfaceStyle) => {
    set((state) => customizeLayout(state, { surfaceStyle }));
    persistSettings(get());
  },
  setNavPosition: (navPosition) => {
    set((state) => customizeLayout(state, { navPosition }));
    persistSettings(get());
  },
  setFocusStageLayout: (focusStageLayout) => {
    set((state) => customizeLayout(state, { focusStageLayout }));
    persistSettings(get());
  },
  setClockScale: (scale) => {
    set((state) => customizeLayout(state, { clockScale: Number(clamp(scale, 0.75, 1.25).toFixed(2)) }));
    persistSettings(get());
  },
  setGlassOpacity: (opacity) => {
    set((state) => customizeLayout(state, { glassOpacity: Number(clamp(opacity, 0.2, 0.82).toFixed(2)) }));
    persistSettings(get());
  },
  setGlassBlur: (blur) => {
    set((state) => customizeLayout(state, { glassBlur: blur }));
    persistSettings(get());
  },
  applyGlassPreset: (preset) => {
    const layout = preset === 'crystal' ? { glassOpacity: 0.28, glassBlur: 26 }
      : preset === 'balanced' ? { glassOpacity: 0.44, glassBlur: 32 }
        : { glassOpacity: 0.66, glassBlur: 40 };
    set((state) => customizeLayout(state, layout));
    persistSettings(get());
  },
  setAccentPreset: (accentPreset) => {
    set((state) => customizeLayout(state, { accentPreset }));
    persistSettings(get());
  },
  toggleLayoutFlag: (key) => {
    set((state) => customizeLayout(state, { [key]: !state[key] }));
    persistSettings(get());
  },
  toggleDockItem: (id) => {
    set((state) => {
      const exists = state.dockItems.includes(id);
      const next = exists
        ? state.dockItems.filter((item) => item !== id)
        : [...state.dockItems, id];
      return customizeLayout(state, { dockItems: next });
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
      return customizeLayout(state, { dockItems: next });
    });
    persistSettings(get());
  },
  resetLayoutDefaults: () => {
    set({ ...DEFAULT_LAYOUT_SETTINGS, dockItems: [...DEFAULT_DOCK_ITEMS], experiencePreset: 'default' });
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
      clockFace: sanitizeClockFace(payload.clockFace, state.clockFace),
      ambientBackdrop: payload.ambientBackdrop ?? state.ambientBackdrop,
      ambientStyle: sanitizeAmbientStyle(payload.ambientStyle, state.ambientStyle),
      ambientSource: sanitizeAmbientSource(payload.ambientSource, state.ambientSource),
      ambientSpeed: sanitizeAmbientSpeed(payload.ambientSpeed, state.ambientSpeed),
      soundProfile:
        payload.soundProfile === 'crystal' ||
        payload.soundProfile === 'mechanical' ||
        payload.soundProfile === 'zen'
          ? payload.soundProfile
          : state.soundProfile,
      ...readExperience(payload, state),
      fontFamily: sanitizeFontFamily(payload.fontFamily, state.fontFamily),
      clockDigitScale: sanitizeClockDigitScale(payload.clockDigitScale, state.clockDigitScale),
      clockDigitStyle: sanitizeClockDigitStyle(payload.clockDigitStyle, state.clockDigitStyle),
      clockDigitColor: sanitizeClockDigitColor(payload.clockDigitColor, state.clockDigitColor),
      clockDigitCustomColor: sanitizeClockHexColor(
        payload.clockDigitCustomColor,
        state.clockDigitCustomColor,
      ),
      appearanceDefaultsVersion: DEFAULT_SETTINGS.appearanceDefaultsVersion,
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
      guardrailMode: sanitizeGuardrailMode(payload.guardrailMode, state.guardrailMode),
    }));
    persistSettings(get());
  },
  resetDefaults: () => {
    set({ ...DEFAULT_SETTINGS, dockItems: [...DEFAULT_DOCK_ITEMS] });
    persistSettings(get());
  },
}));
