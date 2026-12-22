import { create } from 'zustand';
import {
  DEFAULT_SOUND_LEVELS,
  EMPTY_SOUND_LEVELS,
  SOUND_PRESETS,
} from '@/domain/constants/presets';
import type { SoundChannelId, SoundLevels, SoundPreset } from '@/domain/models/soundscape';
import { ambientEngine } from '@/infrastructure/audio/ambientEngine';
import { readStorage, writeStorage } from '@/infrastructure/storage/localRepository';
import { STORAGE_KEYS } from '@/infrastructure/storage/storageKeys';
import { platform } from '@/platform';

export interface PersistedSoundState {
  masterVolume: number;
  levels: SoundLevels;
  activePresetId: string | null;
  backdropPresetId: string;
}

type SceneTransition = 'idle' | 'audio-out' | 'blur-out' | 'reveal';

interface SoundState extends PersistedSoundState {
  enabled: boolean;
  pendingPresetId: string | null;
  sceneTransition: SceneTransition;
  toggleEnabled: () => Promise<void>;
  setEnabled: (enabled: boolean) => Promise<void>;
  setMasterVolume: (volume: number) => void;
  setChannelLevel: (channelId: SoundChannelId, level: number) => void;
  applyPreset: (presetId: string) => Promise<void>;
  hydrate: (payload: Partial<PersistedSoundState>) => void;
  resetDefaults: () => void;
}

const DEFAULT_SOUND: PersistedSoundState = {
  masterVolume: 0.68,
  levels: { ...DEFAULT_SOUND_LEVELS },
  activePresetId: 'rainy-study',
  backdropPresetId: 'rainy-study',
};

const validPresetId = (id: unknown): id is string =>
  typeof id === 'string' && SOUND_PRESETS.some((preset) => preset.id === id);

const wait = (duration: number) => new Promise<void>((resolve) => setTimeout(resolve, duration));

let transitionRevision = 0;

function mergeLevels(raw?: Partial<Record<string, number>>): SoundLevels {
  const next: SoundLevels = { ...EMPTY_SOUND_LEVELS };
  if (!raw) return { ...DEFAULT_SOUND_LEVELS };
  (Object.keys(EMPTY_SOUND_LEVELS) as SoundChannelId[]).forEach((key) => {
    const val = raw[key];
    next[key] = typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.min(1, val)) : 0;
  });
  return next;
}

function loadInitialSound(): PersistedSoundState {
  const stored = readStorage<Partial<PersistedSoundState>>(STORAGE_KEYS.sound, {});
  const validPreset =
    typeof stored.activePresetId === 'string' &&
    SOUND_PRESETS.some((p) => p.id === stored.activePresetId)
      ? stored.activePresetId
      : DEFAULT_SOUND.activePresetId;

  return {
    masterVolume:
      typeof stored.masterVolume === 'number' ? stored.masterVolume : DEFAULT_SOUND.masterVolume,
    levels: stored.levels ? mergeLevels(stored.levels) : { ...DEFAULT_SOUND_LEVELS },
    activePresetId: stored.activePresetId === null ? null : validPreset,
    backdropPresetId: validPresetId(stored.backdropPresetId)
      ? stored.backdropPresetId
      : validPreset ?? DEFAULT_SOUND.backdropPresetId,
  };
}

function persistSound(state: SoundState): void {
  const payload: PersistedSoundState = {
    masterVolume: state.masterVolume,
    levels: state.levels,
    activePresetId: state.activePresetId,
    backdropPresetId: state.backdropPresetId,
  };
  writeStorage(STORAGE_KEYS.sound, payload);
}

function syncMediaSession(state: SoundState): void {
  const presetName =
    SOUND_PRESETS.find((item) => item.id === state.activePresetId)?.name ?? '自定义声景';
  platform.mediaSession.update({
    playing: state.enabled,
    title: presetName,
    onPlay: () => void state.setEnabled(true),
    onPause: () => void state.setEnabled(false),
  });
}

export function getActiveSoundScene(presetId: string | null): SoundPreset {
  return SOUND_PRESETS.find((item) => item.id === presetId) ?? SOUND_PRESETS[0];
}

const initial = loadInitialSound();
ambientEngine.setMasterVolume(initial.masterVolume);
ambientEngine.setLevels(initial.levels);

export const useSoundStore = create<SoundState>((set, get) => ({
  ...initial,
  enabled: false,
  pendingPresetId: null,
  sceneTransition: 'idle',
  toggleEnabled: async () => {
    if (get().pendingPresetId) {
      await get().setEnabled(false);
      return;
    }
    const next = !get().enabled;
    const currentPreset = SOUND_PRESETS.find((item) => item.id === get().activePresetId);
    // 若当前停留在「纯粹静音」，开启声音时自动切到默认雨夜书房
    if (next && currentPreset?.isSilent) {
      await get().applyPreset('rainy-study');
      return;
    }
    await get().setEnabled(next);
  },
  setEnabled: async (enabled) => {
    ++transitionRevision;
    set({ enabled, pendingPresetId: null, sceneTransition: 'idle' });
    ambientEngine.setMasterVolume(get().masterVolume);
    ambientEngine.setLevels(get().levels);
    const playback = ambientEngine.setEnabled(enabled);
    ambientEngine.setSceneFade(1, 180);
    syncMediaSession(get());
    await playback;
  },
  setMasterVolume: (masterVolume) => {
    set({ masterVolume });
    ambientEngine.setMasterVolume(masterVolume);
    persistSound(get());
  },
  setChannelLevel: (channelId, level) => {
    if (get().pendingPresetId) void get().setEnabled(get().enabled);
    set((state) => ({
      levels: {
        ...state.levels,
        [channelId]: level,
      },
      activePresetId: null,
    }));
    ambientEngine.setChannelLevel(channelId, level);
    persistSound(get());
  },
  applyPreset: async (presetId) => {
    const preset = SOUND_PRESETS.find((item) => item.id === presetId);
    if (!preset || get().pendingPresetId === presetId) return;
    if (get().sceneTransition === 'idle' && get().activePresetId === presetId &&
        get().enabled === !preset.isSilent) return;

    const revision = ++transitionRevision;
    const motionReduced = typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    set({ pendingPresetId: presetId, sceneTransition: 'audio-out' });
    const wasEnabled = get().enabled;
    ambientEngine.setSceneFade(0, wasEnabled ? 250 : 0);
    // Unlock audio within the user gesture, not after the visual transition.
    if (!preset.isSilent) void ambientEngine.setEnabled(true).catch(() => {});
    await wait(wasEnabled ? 250 : 0);
    if (revision !== transitionRevision) return;
    set({ sceneTransition: 'blur-out' });
    await wait(motionReduced ? 0 : 270);
    if (revision !== transitionRevision) return;

    const levels = { ...(preset.isSilent ? EMPTY_SOUND_LEVELS : preset.levels) };
    set({
      levels,
      activePresetId: preset.id,
      backdropPresetId: preset.id,
      enabled: !preset.isSilent,
    });
    ambientEngine.setLevels(levels);
    ambientEngine.setMasterVolume(get().masterVolume);
    if (preset.isSilent) void ambientEngine.setEnabled(false);
    syncMediaSession(get());
    persistSound(get());
    // Let the new per-scene palette render before lifting the blur.
    await wait(motionReduced ? 0 : 55);
    if (revision !== transitionRevision) return;
    set({ sceneTransition: 'reveal' });
    ambientEngine.setSceneFade(1, 620);
    await wait(650);
    if (revision === transitionRevision) set({ pendingPresetId: null, sceneTransition: 'idle' });
  },
  hydrate: (payload) => {
    void get().setEnabled(get().enabled);
    const levels = payload.levels ? mergeLevels(payload.levels) : get().levels;
    const masterVolume = payload.masterVolume ?? get().masterVolume;
    set({
      levels,
      masterVolume,
      activePresetId:
        payload.activePresetId === null || validPresetId(payload.activePresetId)
          ? payload.activePresetId : get().activePresetId,
      backdropPresetId: validPresetId(payload.backdropPresetId)
        ? payload.backdropPresetId
        : validPresetId(payload.activePresetId) ? payload.activePresetId : get().backdropPresetId,
    });
    ambientEngine.setMasterVolume(masterVolume);
    ambientEngine.setLevels(levels);
    persistSound(get());
  },
  resetDefaults: () => {
    void get().setEnabled(false);
    set({ ...DEFAULT_SOUND });
    ambientEngine.setMasterVolume(DEFAULT_SOUND.masterVolume);
    ambientEngine.setLevels(DEFAULT_SOUND.levels);
    void ambientEngine.setEnabled(false);
    persistSound(get());
  },
}));
