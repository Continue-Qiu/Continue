import type { SoundProfileId } from '@/domain/models/focus';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { platform } from '@/platform';

export type TactileKind =
  | 'detent'
  | 'press'
  | 'toggle'
  | 'complete'
  | 'reset'
  | 'dropletStart'
  | 'dropletPause';

let audioCtx: AudioContext | null = null;
let clickNoiseBuf: AudioBuffer | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & { webkitAudioContext?: typeof AudioContext };
  const Ctor = window.AudioContext ?? win.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new Ctor();
    clickNoiseBuf = null;
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getImpulseBuffer(ctx: AudioContext): AudioBuffer {
  if (clickNoiseBuf && clickNoiseBuf.sampleRate === ctx.sampleRate) {
    return clickNoiseBuf;
  }
  const len = Math.floor(ctx.sampleRate * 0.03);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const decay = Math.exp(-i / (ctx.sampleRate * 0.0035));
    data[i] = (Math.random() * 2 - 1) * decay;
  }
  clickNoiseBuf = buf;
  return buf;
}

function connectStereo(ctx: AudioContext, node: AudioNode, pan = 0): void {
  if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(panner);
    panner.connect(ctx.destination);
  } else {
    node.connect(ctx.destination);
  }
}

/**
 * 风格一：液态琉璃（iOS Liquid Crystal）— 晶莹水滴谐波与柔润低频回弹
 */
function playCrystal(ctx: AudioContext, kind: TactileKind, now: number): void {
  if (kind === 'detent') {
    // 水晶微滴轻跃（向上微扫频 + 泛音闪烁）
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const env = ctx.createGain();
    const overEnv = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1120, now);
    osc.frequency.exponentialRampToValueAtTime(1580, now + 0.024);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(2680, now);
    overtone.frequency.exponentialRampToValueAtTime(2150, now + 0.018);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.048, now + 0.0025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);

    overEnv.gain.setValueAtTime(0.0001, now);
    overEnv.gain.linearRampToValueAtTime(0.016, now + 0.0018);
    overEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);

    osc.connect(env);
    overtone.connect(overEnv);
    connectStereo(ctx, env, (Math.random() - 0.5) * 0.24);
    connectStereo(ctx, overEnv, (Math.random() - 0.5) * 0.3);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.042);
    overtone.stop(now + 0.026);
    return;
  }

  if (kind === 'press' || kind === 'toggle') {
    // 温润液态玻璃按压回弹（柔性低频腔体 + 琉璃边缘泛音）
    const body = ctx.createOscillator();
    const rim = ctx.createOscillator();
    const bodyEnv = ctx.createGain();
    const rimEnv = ctx.createGain();

    const baseF = kind === 'toggle' ? 380 : 285;
    body.type = 'sine';
    body.frequency.setValueAtTime(baseF, now);
    body.frequency.exponentialRampToValueAtTime(baseF * 0.48, now + 0.052);

    rim.type = 'sine';
    rim.frequency.setValueAtTime(kind === 'toggle' ? 1480 : 1240, now + 0.003);
    rim.frequency.exponentialRampToValueAtTime(kind === 'toggle' ? 1760 : 980, now + 0.042);

    bodyEnv.gain.setValueAtTime(0.0001, now);
    bodyEnv.gain.linearRampToValueAtTime(0.082, now + 0.0035);
    bodyEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.064);

    rimEnv.gain.setValueAtTime(0.0001, now + 0.002);
    rimEnv.gain.linearRampToValueAtTime(0.024, now + 0.006);
    rimEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

    body.connect(bodyEnv);
    rim.connect(rimEnv);
    connectStereo(ctx, bodyEnv, 0);
    connectStereo(ctx, rimEnv, 0.12);

    body.start(now);
    rim.start(now + 0.002);
    body.stop(now + 0.07);
    rim.stop(now + 0.055);
    return;
  }

  if (kind === 'reset') {
    // 琉璃水波归零消融
    const notes = [
      { f1: 680, f2: 420, delay: 0, gain: 0.045, dur: 0.08, pan: -0.15 },
      { f1: 420, f2: 220, delay: 0.032, gain: 0.04, dur: 0.11, pan: 0.15 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.f1, now + n.delay);
      osc.frequency.exponentialRampToValueAtTime(n.f2, now + n.delay + n.dur);
      env.gain.setValueAtTime(0.0001, now + n.delay);
      env.gain.linearRampToValueAtTime(n.gain, now + n.delay + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.dur);
      osc.connect(env);
      connectStereo(ctx, env, n.pan);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.dur + 0.015);
    }
    return;
  }

  // complete：清透大七和弦水晶琶音
  const chord = [
    { freq: 587.33, delay: 0, gain: 0.052, dur: 0.24, pan: -0.25 },
    { freq: 739.99, delay: 0.048, gain: 0.048, dur: 0.28, pan: 0.05 },
    { freq: 880, delay: 0.096, gain: 0.045, dur: 0.34, pan: 0.25 },
    { freq: 1108.73, delay: 0.148, gain: 0.038, dur: 0.44, pan: 0 },
  ];
  for (const n of chord) {
    const osc = ctx.createOscillator();
    const shimmer = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    shimmer.type = 'sine';
    osc.frequency.setValueAtTime(n.freq, now + n.delay);
    shimmer.frequency.setValueAtTime(n.freq * 2, now + n.delay);

    const shGain = ctx.createGain();
    shGain.gain.value = 0.22;

    env.gain.setValueAtTime(0.0001, now + n.delay);
    env.gain.linearRampToValueAtTime(n.gain, now + n.delay + 0.007);
    env.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.dur);

    osc.connect(env);
    shimmer.connect(shGain);
    shGain.connect(env);
    connectStereo(ctx, env, n.pan);

    osc.start(now + n.delay);
    shimmer.start(now + n.delay);
    osc.stop(now + n.delay + n.dur + 0.02);
    shimmer.stop(now + n.delay + n.dur + 0.02);
  }
}

/**
 * 风格二：精密机械（Horology）— 钛金属擒纵瞬态脉冲 + 阻尼机械腔体
 */
function playMechanical(ctx: AudioContext, kind: TactileKind, now: number): void {
  const fireClickTransient = (freq: number, q: number, gainVal: number, delay = 0) => {
    const src = ctx.createBufferSource();
    src.buffer = getImpulseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq, now + delay);
    bp.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, now + delay);
    g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.024);
    src.connect(bp);
    bp.connect(g);
    connectStereo(ctx, g, 0);
    src.start(now + delay);
  };

  if (kind === 'detent') {
    fireClickTransient(2450, 3.2, 0.18);
    const body = ctx.createOscillator();
    const env = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(1420, now);
    body.frequency.exponentialRampToValueAtTime(520, now + 0.015);
    env.gain.setValueAtTime(0.036, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
    body.connect(env);
    connectStereo(ctx, env);
    body.start(now);
    body.stop(now + 0.022);
    return;
  }

  if (kind === 'press' || kind === 'toggle') {
    // 双段微动机械开关（触底 + 簧片回弹）
    fireClickTransient(1850, 2.2, 0.22, 0);
    fireClickTransient(2650, 2.8, 0.11, 0.022);
    const thock = ctx.createOscillator();
    const env = ctx.createGain();
    thock.type = 'sine';
    thock.frequency.setValueAtTime(220, now);
    thock.frequency.exponentialRampToValueAtTime(104, now + 0.042);
    env.gain.setValueAtTime(0.075, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
    thock.connect(env);
    connectStereo(ctx, env);
    thock.start(now);
    thock.stop(now + 0.055);
    return;
  }

  if (kind === 'reset') {
    fireClickTransient(1400, 2.0, 0.16, 0);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.085);
    env.gain.setValueAtTime(0.05, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    osc.connect(env);
    connectStereo(ctx, env);
    osc.start(now);
    osc.stop(now + 0.1);
    return;
  }

  // complete：双音机械报时簧铃
  fireClickTransient(3100, 4.0, 0.12, 0);
  const bells = [
    { freq: 659.25, delay: 0, gain: 0.052, dur: 0.28 },
    { freq: 987.77, delay: 0.07, gain: 0.046, dur: 0.38 },
  ];
  for (const b of bells) {
    const osc = ctx.createOscillator();
    const tine = ctx.createOscillator();
    const env = ctx.createGain();
    const tineEnv = ctx.createGain();
    osc.type = 'sine';
    tine.type = 'sine';
    osc.frequency.setValueAtTime(b.freq, now + b.delay);
    tine.frequency.setValueAtTime(b.freq * 4.02, now + b.delay);
    env.gain.setValueAtTime(0.0001, now + b.delay);
    env.gain.linearRampToValueAtTime(b.gain, now + b.delay + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, now + b.delay + b.dur);
    tineEnv.gain.setValueAtTime(b.gain * 0.25, now + b.delay);
    tineEnv.gain.exponentialRampToValueAtTime(0.0001, now + b.delay + 0.06);
    osc.connect(env);
    tine.connect(tineEnv);
    connectStereo(ctx, env);
    connectStereo(ctx, tineEnv);
    osc.start(now + b.delay);
    tine.start(now + b.delay);
    osc.stop(now + b.delay + b.dur + 0.02);
    tine.stop(now + b.delay + 0.07);
  }
}

/**
 * 风格三：木鱼颂钵（Zen Bowl）— 温润紫檀木模态共鸣 `[1, 2.42]` 与铜钵余韵
 */
function playZen(ctx: AudioContext, kind: TactileKind, now: number): void {
  const strikeWood = (baseFreq: number, gainVal: number, dur: number, delay = 0, pan = 0) => {
    const f1 = ctx.createOscillator();
    const f2 = ctx.createOscillator();
    const env1 = ctx.createGain();
    const env2 = ctx.createGain();
    f1.type = 'sine';
    f2.type = 'sine';
    f1.frequency.setValueAtTime(baseFreq * 1.06, now + delay);
    f1.frequency.exponentialRampToValueAtTime(baseFreq, now + delay + 0.014);
    f2.frequency.setValueAtTime(baseFreq * 2.42, now + delay);

    env1.gain.setValueAtTime(0.0001, now + delay);
    env1.gain.linearRampToValueAtTime(gainVal, now + delay + 0.003);
    env1.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);

    env2.gain.setValueAtTime(0.0001, now + delay);
    env2.gain.linearRampToValueAtTime(gainVal * 0.34, now + delay + 0.002);
    env2.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur * 0.38);

    f1.connect(env1);
    f2.connect(env2);
    connectStereo(ctx, env1, pan);
    connectStereo(ctx, env2, pan);
    f1.start(now + delay);
    f2.start(now + delay);
    f1.stop(now + delay + dur + 0.02);
    f2.stop(now + delay + dur * 0.4 + 0.02);
  };

  if (kind === 'detent') {
    strikeWood(720, 0.045, 0.045, 0, (Math.random() - 0.5) * 0.2);
    return;
  }
  if (kind === 'press' || kind === 'toggle') {
    strikeWood(kind === 'toggle' ? 480 : 390, 0.075, 0.085);
    return;
  }
  if (kind === 'reset') {
    strikeWood(440, 0.05, 0.08, 0, -0.15);
    strikeWood(330, 0.045, 0.11, 0.045, 0.15);
    return;
  }

  // complete：轻叩颂钵自然双频拍音
  const partials = [
    { freq: 432, gain: 0.052, dur: 0.85 },
    { freq: 434.2, gain: 0.042, dur: 0.85 },
    { freq: 432 * 2.71, gain: 0.02, dur: 0.48 },
  ];
  for (const p of partials) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(p.freq, now);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(p.gain, now + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);
    osc.connect(env);
    connectStereo(ctx, env);
    osc.start(now);
    osc.stop(now + p.dur + 0.04);
  }
}

/**
 * 湖面水滴声学合成（基于真实水泡 Minnaert 共振上滑正弦波 + 柔润泛音）
 */
function playWaterDroplet(ctx: AudioContext, isStart: boolean, now: number): void {
  // 1. 主水泡共振（水滴落水瞬间的特征性快速上扬正弦）
  const bubble = ctx.createOscillator();
  const bubbleEnv = ctx.createGain();
  bubble.type = 'sine';
  if (isStart) {
    bubble.frequency.setValueAtTime(380, now);
    bubble.frequency.exponentialRampToValueAtTime(1060, now + 0.052);
  } else {
    bubble.frequency.setValueAtTime(520, now);
    bubble.frequency.exponentialRampToValueAtTime(840, now + 0.044);
  }

  bubbleEnv.gain.setValueAtTime(0.0001, now);
  bubbleEnv.gain.linearRampToValueAtTime(isStart ? 0.075 : 0.052, now + 0.005);
  bubbleEnv.gain.exponentialRampToValueAtTime(0.0001, now + (isStart ? 0.095 : 0.075));

  bubble.connect(bubbleEnv);
  connectStereo(ctx, bubbleEnv, 0);
  bubble.start(now);
  bubble.stop(now + 0.11);

  // 2. 清澈二次微泛音（模拟水面涟漪余韵）
  const shimmer = ctx.createOscillator();
  const shimmerEnv = ctx.createGain();
  shimmer.type = 'sine';
  const startDelay = 0.024;
  shimmer.frequency.setValueAtTime(isStart ? 1320 : 960, now + startDelay);
  shimmer.frequency.exponentialRampToValueAtTime(isStart ? 1680 : 780, now + startDelay + 0.068);

  shimmerEnv.gain.setValueAtTime(0.0001, now + startDelay);
  shimmerEnv.gain.linearRampToValueAtTime(isStart ? 0.022 : 0.015, now + startDelay + 0.008);
  shimmerEnv.gain.exponentialRampToValueAtTime(0.0001, now + startDelay + 0.085);

  shimmer.connect(shimmerEnv);
  connectStereo(ctx, shimmerEnv, isStart ? 0.1 : -0.1);
  shimmer.start(now + startDelay);
  shimmer.stop(now + startDelay + 0.1);
}

export function playTactileSound(kind: TactileKind, profileOverride?: SoundProfileId): void {
  const ctx = getCtx();
  if (!ctx) return;

  const profile = profileOverride ?? useSettingsStore.getState().soundProfile ?? 'crystal';
  const now = ctx.currentTime;

  if (kind === 'dropletStart' || kind === 'dropletPause') {
    playWaterDroplet(ctx, kind === 'dropletStart', now);
    return;
  }

  if (profile === 'mechanical') {
    playMechanical(ctx, kind, now);
  } else if (profile === 'zen') {
    playZen(ctx, kind, now);
  } else {
    playCrystal(ctx, kind, now);
  }
}

export function triggerTactile(kind: TactileKind): void {
  const hapticStyle =
    kind === 'complete'
      ? 'success'
      : kind === 'press' || kind === 'dropletStart'
        ? 'medium'
        : 'light';
  platform.haptics.trigger(hapticStyle);
  if (useSettingsStore.getState().tactileSoundEnabled) {
    playTactileSound(kind);
  }
}
