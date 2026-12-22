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
}

interface SoundState extends PersistedSoundState {
  enabled: boolean;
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
};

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
  };
}

function persistSound(state: SoundState): void {
  const payload: PersistedSoundState = {
    masterVolume: state.masterVolume,
    levels: state.levels,
    activePresetId: state.activePresetId,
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
  toggleEnabled: async () => {
    const next = !get().enabled;
    const currentPreset = SOUND_PRESETS.find((item) => item.id === get().activePresetId);
    // 若当前停留在「纯粹静音」，开启声音时自动切到默认雨夜书房
    if (next && currentPreset?.isSilent) {
      await get().applyPreset('rainy-study');
      return;
    }
    set({ enabled: next });
    ambientEngine.setMasterVolume(get().masterVolume);
    ambientEngine.setLevels(get().levels);
    await ambientEngine.setEnabled(next);
    syncMediaSession(get());
  },
  setEnabled: async (enabled) => {
    set({ enabled });
    ambientEngine.setMasterVolume(get().masterVolume);
    ambientEngine.setLevels(get().levels);
    await ambientEngine.setEnabled(enabled);
    syncMediaSession(get());
  },
  setMasterVolume: (masterVolume) => {
    set({ masterVolume });
    ambientEngine.setMasterVolume(masterVolume);
    persistSound(get());
  },
  setChannelLevel: (channelId, level) => {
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
    if (!preset) return;
    if (preset.isSilent) {
      set({
        levels: { ...EMPTY_SOUND_LEVELS },
        activePresetId: preset.id,
        enabled: false,
      });
      ambientEngine.setLevels(EMPTY_SOUND_LEVELS);
      await ambientEngine.setEnabled(false);
      syncMediaSession(get());
      persistSound(get());
      return;
    }
    set({
      levels: { ...preset.levels },
      activePresetId: preset.id,
      enabled: true,
    });
    ambientEngine.setLevels(preset.levels);
    ambientEngine.setMasterVolume(get().masterVolume);
    await ambientEngine.setEnabled(true);
    syncMediaSession(get());
    persistSound(get());
  },
  hydrate: (payload) => {
    const levels = payload.levels ? mergeLevels(payload.levels) : get().levels;
    const masterVolume = payload.masterVolume ?? get().masterVolume;
    set({
      levels,
      masterVolume,
      activePresetId:
        payload.activePresetId !== undefined ? payload.activePresetId : get().activePresetId,
    });
    ambientEngine.setMasterVolume(masterVolume);
    ambientEngine.setLevels(levels);
    persistSound(get());
  },
  resetDefaults: () => {
    set({ ...DEFAULT_SOUND, enabled: false });
    ambientEngine.setMasterVolume(DEFAULT_SOUND.masterVolume);
    ambientEngine.setLevels(DEFAULT_SOUND.levels);
    void ambientEngine.setEnabled(false);
    persistSound(get());
  },
}));
