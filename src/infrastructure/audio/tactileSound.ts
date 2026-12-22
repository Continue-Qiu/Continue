import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { platform } from '@/platform';

export type TactileKind = 'detent' | 'press' | 'complete' | 'reset';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & { webkitAudioContext?: typeof AudioContext };
  const Ctor = window.AudioContext ?? win.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * 极克制的物理微声学反馈（参考 Braun 棘轮旋钮与机械轻触开关）。
 * 纯 Web Audio API 实时合成，零外部资源依赖。
 */
export function playTactileSound(kind: TactileKind): void {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;

  if (kind === 'detent') {
    // 精密表盘拨动棘轮微响
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.018);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.042, now + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.026);
    return;
  }

  if (kind === 'press') {
    // 实体按键轻按反馈
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.045);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.075, now + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
    return;
  }

  if (kind === 'reset') {
    // 轻柔归位提示
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(185, now + 0.08);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.048, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
    return;
  }

  // complete：任务勾选清脆双音
  const notes = [
    { freq: 523.25, delay: 0, gain: 0.055, dur: 0.16 },
    { freq: 783.99, delay: 0.065, gain: 0.045, dur: 0.24 },
  ];
  for (const n of notes) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(n.freq, now + n.delay);
    env.gain.setValueAtTime(0.0001, now + n.delay);
    env.gain.linearRampToValueAtTime(n.gain, now + n.delay + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.dur);
    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(now + n.delay);
    osc.stop(now + n.delay + n.dur + 0.02);
  }
}

export function triggerTactile(kind: TactileKind): void {
  const hapticStyle = kind === 'complete' ? 'success' : kind === 'press' ? 'medium' : 'light';
  platform.haptics.trigger(hapticStyle);
  if (useSettingsStore.getState().tactileSoundEnabled) {
    playTactileSound(kind);
  }
}
