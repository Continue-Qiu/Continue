import { create } from 'zustand';
import { DEFAULT_SOUND_LEVELS, SOUND_PRESETS } from '@/domain/constants/presets';
import type { SoundChannelId, SoundLevels } from '@/domain/models/soundscape';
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
  masterVolume: 0.65,
  levels: { ...DEFAULT_SOUND_LEVELS },
  activePresetId: 'night-code',
};

function loadInitialSound(): PersistedSoundState {
  const stored = readStorage<Partial<PersistedSoundState>>(STORAGE_KEYS.sound, {});
  return {
    masterVolume:
      typeof stored.masterVolume === 'number' ? stored.masterVolume : DEFAULT_SOUND.masterVolume,
    levels: {
      ...DEFAULT_SOUND_LEVELS,
      ...(stored.levels ?? {}),
    },
    activePresetId:
      stored.activePresetId !== undefined ? stored.activePresetId : DEFAULT_SOUND.activePresetId,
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

const initial = loadInitialSound();
ambientEngine.setMasterVolume(initial.masterVolume);
ambientEngine.setLevels(initial.levels);

function syncMediaSession(state: SoundState): void {
  const presetName =
    SOUND_PRESETS.find((item) => item.id === state.activePresetId)?.name ?? '自定义声景';
  if (state.enabled) {
    platform.mediaSession.update({
      playing: true,
      title: presetName,
      onPlay: () => void state.setEnabled(true),
      onPause: () => void state.setEnabled(false),
    });
  } else {
    platform.mediaSession.update({
      playing: false,
      title: presetName,
      onPlay: () => void state.setEnabled(true),
      onPause: () => void state.setEnabled(false),
    });
  }
}

export const useSoundStore = create<SoundState>((set, get) => ({
  ...initial,
  enabled: false,
  toggleEnabled: async () => {
    const next = !get().enabled;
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
    const levels = {
      ...DEFAULT_SOUND_LEVELS,
      ...(payload.levels ?? get().levels),
    };
    const masterVolume = payload.masterVolume ?? get().masterVolume;
    set({
      levels,
      masterVolume,
      activePresetId: payload.activePresetId ?? null,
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
