import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { ambientEngine } from '@/infrastructure/audio/ambientEngine';

vi.mock('@/infrastructure/audio/ambientEngine', () => ({
  ambientEngine: {
    setEnabled: vi.fn(async () => {}),
    setMasterVolume: vi.fn(),
    setSceneFade: vi.fn(),
    setChannelLevel: vi.fn(),
    setLevels: vi.fn(),
  },
}));

describe('immersive scene transitions', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useSoundStore.getState().resetDefaults();
    vi.clearAllMocks();
  });

  afterEach(async () => {
    await vi.runAllTimersAsync();
    vi.useRealTimers();
  });

  it('fades audio out before blurring, then reveals the new scene with audio', async () => {
    const store = useSoundStore.getState();
    await store.setEnabled(true);
    const switching = store.applyPreset('deep-tide');
    expect(useSoundStore.getState().sceneTransition).toBe('audio-out');
    expect(ambientEngine.setSceneFade).toHaveBeenLastCalledWith(0, 250);
    await vi.advanceTimersByTimeAsync(250);
    expect(useSoundStore.getState().sceneTransition).toBe('blur-out');
    expect(useSoundStore.getState().backdropPresetId).toBe('rainy-study');
    await vi.advanceTimersByTimeAsync(270);
    expect(useSoundStore.getState().backdropPresetId).toBe('deep-tide');
    await vi.advanceTimersByTimeAsync(55);
    expect(useSoundStore.getState().sceneTransition).toBe('reveal');
    expect(ambientEngine.setSceneFade).toHaveBeenLastCalledWith(1, 620);
    await vi.runAllTimersAsync();
    await switching;
    store.setChannelLevel('ocean', 0.3);
    expect(useSoundStore.getState().activePresetId).toBe(null);
    expect(useSoundStore.getState().backdropPresetId).toBe('deep-tide');
  });

  it('honors the latest scene and prevents canceled audio from restarting', async () => {
    const store = useSoundStore.getState();
    const first = store.applyPreset('deep-tide');
    const second = store.applyPreset('pure-silence');
    await vi.runAllTimersAsync();
    await Promise.all([first, second]);
    expect(useSoundStore.getState().backdropPresetId).toBe('pure-silence');
    expect(useSoundStore.getState().enabled).toBe(false);

    const canceled = store.applyPreset('pine-mist');
    await store.toggleEnabled();
    await vi.runAllTimersAsync();
    await canceled;
    expect(useSoundStore.getState().pendingPresetId).toBe(null);
    expect(useSoundStore.getState().enabled).toBe(false);
    expect(useSoundStore.getState().backdropPresetId).toBe('pure-silence');
    expect(ambientEngine.setEnabled).toHaveBeenLastCalledWith(false);
  });
});
