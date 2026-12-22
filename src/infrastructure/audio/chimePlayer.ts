import type { SoundProfileId } from '@/domain/models/focus';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';

export type ChimeKind = 'start' | 'focusComplete' | 'breakComplete';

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

interface PartialTone {
  freq: number;
  gain: number;
  delay: number;
  duration: number;
  pan?: number;
}

function renderPartials(ctx: AudioContext, tones: PartialTone[]): void {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.value = 0.92;

  // 柔和立体声空间回声（无需外部脉冲文件，赋予钟磬空气尾韵）
  const delayL = ctx.createDelay(0.5);
  const delayR = ctx.createDelay(0.5);
  delayL.delayTime.value = 0.17;
  delayR.delayTime.value = 0.23;
  const echoFilter = ctx.createBiquadFilter();
  echoFilter.type = 'lowpass';
  echoFilter.frequency.value = 2200;
  const echoGain = ctx.createGain();
  echoGain.gain.value = 0.2;
  const merger = ctx.createChannelMerger(2);

  master.connect(ctx.destination);
  master.connect(echoFilter);
  echoFilter.connect(delayL);
  echoFilter.connect(delayR);
  delayL.connect(merger, 0, 0);
  delayR.connect(merger, 0, 1);
  merger.connect(echoGain);
  echoGain.connect(ctx.destination);

  let maxEnd = 0;

  for (const note of tones) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(note.freq, now + note.delay);

    env.gain.setValueAtTime(0.0001, now + note.delay);
    env.gain.linearRampToValueAtTime(note.gain, now + note.delay + 0.024);
    env.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.duration);

    osc.connect(env);
    if (note.pan && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = note.pan;
      env.connect(panner);
      panner.connect(master);
    } else {
      env.connect(master);
    }

    osc.start(now + note.delay);
    const stopAt = now + note.delay + note.duration + 0.06;
    osc.stop(stopAt);
    if (stopAt > maxEnd) maxEnd = stopAt;
  }

  window.setTimeout(
    () => {
      try {
        master.disconnect();
        echoGain.disconnect();
      } catch {
        // ignore
      }
    },
    Math.ceil((maxEnd - now + 0.8) * 1000),
  );
}

/**
 * 三套可选声学主题阶段提示音（液态琉璃 / 精密机械 / 木鱼颂钵）
 */
export function playChime(kind: ChimeKind, profileOverride?: SoundProfileId): void {
  const ctx = ensureContext();
  if (!ctx) return;

  const profile = profileOverride ?? useSettingsStore.getState().soundProfile ?? 'crystal';

  if (profile === 'zen') {
    // 藏式铜钵：基频双微差拍频 [1, 1.0045] + 非整倍泛音 [2.71, 4.93]
    const root = kind === 'start' ? 288 : kind === 'focusComplete' ? 396 : 342;
    const dur = kind === 'focusComplete' ? 3.2 : 2.1;
    const tones: PartialTone[] = [
      { freq: root, gain: 0.095, delay: 0, duration: dur, pan: -0.15 },
      { freq: root * 1.0045, gain: 0.08, delay: 0.005, duration: dur, pan: 0.15 },
      { freq: root * 2.71, gain: 0.036, delay: 0, duration: dur * 0.62, pan: 0.25 },
      { freq: root * 4.93, gain: 0.014, delay: 0, duration: dur * 0.34, pan: -0.25 },
    ];
    if (kind === 'focusComplete') {
      tones.push(
        { freq: root * 1.5, gain: 0.065, delay: 0.42, duration: 2.8, pan: 0.2 },
        { freq: root * 1.504, gain: 0.055, delay: 0.425, duration: 2.8, pan: -0.2 },
      );
    }
    renderPartials(ctx, tones);
    return;
  }

  if (profile === 'mechanical') {
    // 钟琴簧片（Celesta / Rhodes Tine）：基频 + 4.02 倍瞬态泛音 + 八度温润共鸣
    const seq =
      kind === 'start'
        ? [
            { f: 440, d: 0, dur: 1.1, pan: -0.2 },
            { f: 659.25, d: 0.09, dur: 1.35, pan: 0.2 },
          ]
        : kind === 'focusComplete'
          ? [
              { f: 523.25, d: 0, dur: 1.8, pan: -0.28 },
              { f: 659.25, d: 0.12, dur: 1.9, pan: 0 },
              { f: 783.99, d: 0.24, dur: 2.1, pan: 0.28 },
              { f: 1046.5, d: 0.38, dur: 2.4, pan: 0 },
            ]
          : [
              { f: 493.88, d: 0, dur: 1.4, pan: -0.18 },
              { f: 587.33, d: 0.14, dur: 1.6, pan: 0.18 },
            ];
    const tones: PartialTone[] = [];
    for (const s of seq) {
      tones.push(
        { freq: s.f, gain: 0.082, delay: s.d, duration: s.dur, pan: s.pan },
        { freq: s.f * 2, gain: 0.022, delay: s.d, duration: s.dur * 0.55, pan: -s.pan },
        { freq: s.f * 4.02, gain: 0.026, delay: s.d, duration: 0.09, pan: s.pan },
      );
    }
    renderPartials(ctx, tones);
    return;
  }

  // crystal（液态琉璃）：水晶玻璃钵 + 八度晶莹泛音 + 柔和立体声微失谐
  const crystalSeq =
    kind === 'start'
      ? [
          { f: 440, d: 0, g: 0.075, dur: 1.2, pan: -0.22 },
          { f: 660, d: 0.075, g: 0.058, dur: 1.45, pan: 0.22 },
        ]
      : kind === 'focusComplete'
        ? [
            { f: 528, d: 0, g: 0.09, dur: 2.4, pan: -0.3 },
            { f: 660, d: 0.14, g: 0.068, dur: 2.3, pan: 0.12 },
            { f: 792, d: 0.29, g: 0.06, dur: 2.5, pan: 0.3 },
            { f: 990, d: 0.45, g: 0.046, dur: 2.7, pan: -0.08 },
          ]
        : [
            { f: 468, d: 0, g: 0.075, dur: 1.5, pan: -0.2 },
            { f: 585, d: 0.15, g: 0.062, dur: 1.75, pan: 0.2 },
          ];

  const tones: PartialTone[] = [];
  for (const s of crystalSeq) {
    tones.push(
      { freq: s.f, gain: s.g, delay: s.d, duration: s.dur, pan: s.pan },
      { freq: s.f + 1.4, gain: s.g * 0.42, delay: s.d + 0.008, duration: s.dur, pan: -s.pan },
      { freq: s.f * 2, gain: s.g * 0.24, delay: s.d + 0.004, duration: s.dur * 0.65, pan: s.pan * 0.5 },
    );
  }
  renderPartials(ctx, tones);
}
