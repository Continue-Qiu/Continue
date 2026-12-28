import { create } from 'zustand';
import {
  adjustIdleDuration,
  createInitialTimer,
  getNextPhaseTransition,
  pauseTimer,
  resetTimer,
  resumeTimer,
  setIdleDurationMinutes,
  skipPhase,
  startTimer,
} from '@/domain/engine/timerEngine';
import { MIN_RECORDABLE_FOCUS_SECONDS } from '@/domain/constants/presets';
import type {
  FocusModeId,
  FocusSession,
  PendingSessionReview,
  TimerPhase,
  TimerSnapshot,
} from '@/domain/models/focus';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { readStorage, writeStorage } from '@/infrastructure/storage/localRepository';
import { STORAGE_KEYS } from '@/infrastructure/storage/storageKeys';
import { createId } from '@/shared/utils/time';

const DEFAULT_TIMER_MODE_VERSION = 2;

interface PersistedFocusMeta {
  snapshot: TimerSnapshot;
  activeTagId: string;
  intention: string;
  sessionStartIso: string | null;
  defaultModeVersion?: number;
}

interface FocusState {
  snapshot: TimerSnapshot;
  activeTagId: string;
  intention: string;
  sessionStartIso: string | null;
  sessions: FocusSession[];
  pendingReview: PendingSessionReview | null;
  zenMode: boolean;
  /** 专注运行态的 HUD 显隐（自动隐藏 + 点击唤醒） */
  hudAwake: boolean;
  /** 空闲态无操作自动边缘吸附 */
  idleSnapped: boolean;
  start: (nowMs?: number) => void;
  pause: (nowMs?: number) => void;
  resume: (nowMs?: number) => void;
  reset: () => void;
  skip: () => void;
  selectMode: (mode: FocusModeId) => void;
  selectPhase: (phase: TimerPhase) => void;
  adjustDuration: (deltaMinutes: number) => void;
  setDurationMinutes: (minutes: number) => void;
  setActiveTag: (tagId: string) => void;
  setIntention: (text: string) => void;
  setZenMode: (zen: boolean) => void;
  toggleZenMode: () => void;
  setHudAwake: (awake: boolean) => void;
  setIdleSnapped: (snapped: boolean) => void;
  syncCustomDurations: () => void;
  completeCurrentPhase: (nowMs?: number) => {
    kind: 'focus' | 'break' | 'tooShort';
    durationSec: number;
  };
  savePendingReview: (rating: number, note: string, startNextPhase: boolean) => void;
  discardPendingReview: () => void;
  replaceSessions: (sessions: FocusSession[]) => void;
  deleteSession: (id: string) => void;
  resetTimerToDefault: () => void;
}

function loadInitialFocusMeta(): PersistedFocusMeta {
  const customDurations = useSettingsStore.getState().customDurations;
  const fallback: PersistedFocusMeta = {
    snapshot: createInitialTimer('flow', customDurations, 'focus', 0),
    activeTagId: 'coding',
    intention: '',
    sessionStartIso: null,
    defaultModeVersion: DEFAULT_TIMER_MODE_VERSION,
  };
  const stored = readStorage<Partial<PersistedFocusMeta> | null>(STORAGE_KEYS.timer, null);
  if (!stored || !stored.snapshot) return fallback;

  // 旧版默认番茄钟在空闲状态下自动一次性迁移为「正向计时」默认模式
  const shouldMigrateLegacyDefault =
    (stored.defaultModeVersion ?? 1) < DEFAULT_TIMER_MODE_VERSION &&
    stored.snapshot.status === 'idle' &&
    stored.snapshot.mode === 'pomodoro' &&
    stored.snapshot.phase === 'focus';

  return {
    snapshot: shouldMigrateLegacyDefault
      ? createInitialTimer('flow', customDurations, 'focus', 0)
      : stored.snapshot,
    activeTagId: stored.activeTagId ?? 'coding',
    intention: typeof stored.intention === 'string' ? stored.intention : '',
    sessionStartIso: shouldMigrateLegacyDefault ? null : (stored.sessionStartIso ?? null),
    defaultModeVersion: DEFAULT_TIMER_MODE_VERSION,
  };
}

function persistFocusMeta(state: FocusState): void {
  const payload: PersistedFocusMeta = {
    snapshot: state.snapshot,
    activeTagId: state.activeTagId,
    intention: state.intention,
    sessionStartIso: state.sessionStartIso,
    defaultModeVersion: DEFAULT_TIMER_MODE_VERSION,
  };
  writeStorage(STORAGE_KEYS.timer, payload);
}

const initialMeta = loadInitialFocusMeta();
const initialSessions = readStorage<FocusSession[]>(STORAGE_KEYS.sessions, []);

export const useFocusStore = create<FocusState>((set, get) => ({
  snapshot: initialMeta.snapshot,
  activeTagId: initialMeta.activeTagId,
  intention: initialMeta.intention,
  sessionStartIso: initialMeta.sessionStartIso,
  sessions: Array.isArray(initialSessions) ? initialSessions : [],
  pendingReview: null,
  zenMode: false,
  hudAwake: true,
  idleSnapped: false,

  start: (nowMs = Date.now()) => {
    const state = get();
    const nextSnapshot = startTimer(state.snapshot, nowMs);
    const sessionStartIso =
      state.snapshot.status === 'idle' ? new Date(nowMs).toISOString() : state.sessionStartIso;
    set({ snapshot: nextSnapshot, sessionStartIso, hudAwake: false, idleSnapped: false });
    persistFocusMeta(get());
  },

  pause: (nowMs = Date.now()) => {
    const nextSnapshot = pauseTimer(get().snapshot, nowMs);
    set({ snapshot: nextSnapshot, hudAwake: true, idleSnapped: false });
    persistFocusMeta(get());
  },

  resume: (nowMs = Date.now()) => {
    const nextSnapshot = resumeTimer(get().snapshot, nowMs);
    set({ snapshot: nextSnapshot, hudAwake: false, idleSnapped: false });
    persistFocusMeta(get());
  },

  reset: () => {
    const customDurations = useSettingsStore.getState().customDurations;
    const nextSnapshot = resetTimer(get().snapshot, customDurations);
    set({ snapshot: nextSnapshot, sessionStartIso: null, hudAwake: true, idleSnapped: false });
    persistFocusMeta(get());
  },

  skip: () => {
    const customDurations = useSettingsStore.getState().customDurations;
    const nextSnapshot = skipPhase(get().snapshot, customDurations);
    set({ snapshot: nextSnapshot, sessionStartIso: null, hudAwake: true, idleSnapped: false });
    persistFocusMeta(get());
  },

  selectMode: (mode) => {
    const customDurations = useSettingsStore.getState().customDurations;
    const nextSnapshot = createInitialTimer(mode, customDurations, 'focus', 0);
    set({ snapshot: nextSnapshot, sessionStartIso: null, hudAwake: true, idleSnapped: false });
    persistFocusMeta(get());
  },

  selectPhase: (phase) => {
    const customDurations = useSettingsStore.getState().customDurations;
    const nextSnapshot = createInitialTimer(
      get().snapshot.mode,
      customDurations,
      phase,
      get().snapshot.completedFocusInCycle,
    );
    set({ snapshot: nextSnapshot, sessionStartIso: null, hudAwake: true, idleSnapped: false });
    persistFocusMeta(get());
  },

  adjustDuration: (deltaMinutes) => {
    const nextSnapshot = adjustIdleDuration(get().snapshot, deltaMinutes);
    set({ snapshot: nextSnapshot });
    persistFocusMeta(get());
  },

  setDurationMinutes: (minutes) => {
    const nextSnapshot = setIdleDurationMinutes(get().snapshot, minutes);
    set({ snapshot: nextSnapshot });
    persistFocusMeta(get());
  },

  setActiveTag: (tagId) => {
    set({ activeTagId: tagId });
    persistFocusMeta(get());
  },

  setIntention: (text) => {
    set({ intention: text.slice(0, 48) });
    persistFocusMeta(get());
  },

  setZenMode: (zenMode) => set({ zenMode, hudAwake: !zenMode, idleSnapped: false }),
  toggleZenMode: () =>
    set((state) => ({ zenMode: !state.zenMode, hudAwake: state.zenMode, idleSnapped: false })),
  setHudAwake: (hudAwake) => set({ hudAwake }),
  setIdleSnapped: (idleSnapped) => set({ idleSnapped }),

  syncCustomDurations: () => {
    const state = get();
    if (state.snapshot.status === 'idle' && state.snapshot.mode === 'custom') {
      const customDurations = useSettingsStore.getState().customDurations;
      set({
        snapshot: createInitialTimer(
          'custom',
          customDurations,
          state.snapshot.phase,
          state.snapshot.completedFocusInCycle,
        ),
      });
      persistFocusMeta(get());
    }
  },

  completeCurrentPhase: (nowMs = Date.now()) => {
    const state = get();
    const { snapshot } = state;
    const { customDurations, autoStartNextFocus } = useSettingsStore.getState();

    if (snapshot.phase !== 'focus') {
      const { nextPhase, nextCompletedFocusInCycle } = getNextPhaseTransition(
        snapshot.mode,
        snapshot.phase,
        snapshot.completedFocusInCycle,
        customDurations,
      );
      let nextSnapshot = createInitialTimer(
        snapshot.mode,
        customDurations,
        nextPhase,
        nextCompletedFocusInCycle,
      );
      if (autoStartNextFocus) {
        nextSnapshot = startTimer(nextSnapshot, nowMs);
      }
      set({
        snapshot: nextSnapshot,
        sessionStartIso: autoStartNextFocus ? new Date(nowMs).toISOString() : null,
        hudAwake: true,
      });
      persistFocusMeta(get());
      return { kind: 'break', durationSec: Math.round(snapshot.durationMs / 1000) };
    }

    const runningDelta =
      snapshot.status === 'running' && snapshot.startedAtMs !== null
        ? Math.max(0, nowMs - snapshot.startedAtMs)
        : 0;
    const rawElapsedMs = snapshot.accumulatedMs + runningDelta;
    const effectiveMs =
      snapshot.durationMs > 0 ? Math.min(snapshot.durationMs, rawElapsedMs) : rawElapsedMs;
    const durationSec = Math.round(effectiveMs / 1000);

    if (durationSec < MIN_RECORDABLE_FOCUS_SECONDS) {
      const resetSnap = createInitialTimer(
        snapshot.mode,
        customDurations,
        'focus',
        snapshot.completedFocusInCycle,
      );
      set({ snapshot: resetSnap, sessionStartIso: null, hudAwake: true });
      persistFocusMeta(get());
      return { kind: 'tooShort', durationSec };
    }

    const { nextPhase, nextCompletedFocusInCycle } = getNextPhaseTransition(
      snapshot.mode,
      'focus',
      snapshot.completedFocusInCycle,
      customDurations,
    );

    const pendingReview: PendingSessionReview = {
      mode: snapshot.mode,
      tagId: state.activeTagId,
      intention: state.intention.trim() || null,
      durationSec,
      startedAt: state.sessionStartIso ?? new Date(nowMs - durationSec * 1000).toISOString(),
      completedAt: new Date(nowMs).toISOString(),
      nextPhase,
      nextCompletedFocusInCycle,
    };

    const nextSnapshot = createInitialTimer(
      snapshot.mode,
      customDurations,
      nextPhase,
      nextCompletedFocusInCycle,
    );

    set({
      snapshot: nextSnapshot,
      sessionStartIso: null,
      pendingReview,
      zenMode: false,
      hudAwake: true,
    });
    persistFocusMeta(get());
    return { kind: 'focus', durationSec };
  },

  savePendingReview: (rating, note, startNextPhase) => {
    const state = get();
    const review = state.pendingReview;
    if (!review) return;

    const newSession: FocusSession = {
      id: createId('sess'),
      mode: review.mode,
      phase: 'focus',
      tagId: review.tagId,
      intention: review.intention,
      durationSec: review.durationSec,
      startedAt: review.startedAt,
      completedAt: review.completedAt,
      rating,
      note: note.trim() || undefined,
    };

    const nextSessions = [newSession, ...state.sessions];
    writeStorage(STORAGE_KEYS.sessions, nextSessions);

    let nextSnapshot = state.snapshot;
    let sessionStartIso: string | null = null;
    if (startNextPhase) {
      const nowMs = Date.now();
      nextSnapshot = startTimer(state.snapshot, nowMs);
      sessionStartIso = new Date(nowMs).toISOString();
    }

    set({
      sessions: nextSessions,
      pendingReview: null,
      snapshot: nextSnapshot,
      sessionStartIso,
      hudAwake: true,
    });
    persistFocusMeta(get());
  },

  discardPendingReview: () => {
    set({ pendingReview: null, hudAwake: true });
  },

  replaceSessions: (sessions) => {
    set({ sessions });
    writeStorage(STORAGE_KEYS.sessions, sessions);
  },

  deleteSession: (id) => {
    const next = get().sessions.filter((item) => item.id !== id);
    set({ sessions: next });
    writeStorage(STORAGE_KEYS.sessions, next);
  },

  resetTimerToDefault: () => {
    const customDurations = useSettingsStore.getState().customDurations;
    set({
      snapshot: createInitialTimer('flow', customDurations, 'focus', 0),
      activeTagId: 'coding',
      intention: '',
      sessionStartIso: null,
      pendingReview: null,
      zenMode: false,
      hudAwake: true,
      idleSnapped: false,
    });
    persistFocusMeta(get());
  },
}));
