type ChimeKind = 'start' | 'focusComplete' | 'breakComplete';

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & { webkitAudioContext?: typeof AudioContext };
  const Ctor = window.AudioContext ?? win.webkitAudioContext;
  if (!Ctor) return null;
  return new Ctor();
}

let sharedCtx: AudioContext | null = null;

function ensureContext(): AudioContext | null {
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = getAudioCtx();
  }
  if (!sharedCtx) return null;
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

/**
 * 温润钵盂/泛音提示音（纯 Web Audio API 合成，零外部音频依赖）
 */
export function playChime(kind: ChimeKind): void {
  const ctx = ensureContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes =
    kind === 'start'
      ? [
          { freq: 396, gain: 0.08, delay: 0, duration: 0.9 },
          { freq: 594, gain: 0.04, delay: 0.08, duration: 1.0 },
        ]
      : kind === 'focusComplete'
        ? [
            { freq: 528, gain: 0.11, delay: 0, duration: 2.2 },
            { freq: 660, gain: 0.06, delay: 0.16, duration: 2.0 },
            { freq: 792, gain: 0.05, delay: 0.34, duration: 2.4 },
          ]
        : [
            { freq: 440, gain: 0.08, delay: 0, duration: 1.4 },
            { freq: 554.37, gain: 0.06, delay: 0.18, duration: 1.6 },
          ];

  for (const note of notes) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(note.freq, now + note.delay);

    env.gain.setValueAtTime(0.0001, now + note.delay);
    env.gain.exponentialRampToValueAtTime(note.gain, now + note.delay + 0.04);
    env.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.duration);

    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(now + note.delay);
    osc.stop(now + note.delay + note.duration + 0.05);
  }
}
