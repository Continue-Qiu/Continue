import { EMPTY_SOUND_LEVELS } from '@/domain/constants/presets';
import type { SoundChannelId, SoundLevels } from '@/domain/models/soundscape';

interface AudioContextConstructor {
  new (): AudioContext;
}

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & { webkitAudioContext?: AudioContextConstructor };
  return window.AudioContext ?? win.webkitAudioContext ?? null;
}

function createNoiseBuffer(
  ctx: AudioContext,
  type: 'white' | 'pink' | 'brown' | 'crackle' | 'droplet',
  durationSec = 5,
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * durationSec;
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    if (type === 'white') {
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    } else if (type === 'pink') {
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.085;
        b6 = white * 0.115926;
      }
    } else if (type === 'brown') {
      let lastOut = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 2.35;
      }
    } else if (type === 'crackle') {
      for (let i = 0; i < length; i += 1) {
        const r = Math.random();
        if (r > 0.99935) {
          data[i] = (Math.random() * 2 - 1) * 0.95;
        } else if (r > 0.9987) {
          data[i] = (Math.random() * 2 - 1) * 0.28;
        } else {
          data[i] = 0;
        }
      }
    } else {
      // 随机微雨滴粒子
      for (let i = 0; i < length; i += 1) {
        const r = Math.random();
        data[i] = r > 0.9991 ? (Math.random() * 2 - 1) * 0.55 : 0;
      }
    }
  }

  return buffer;
}

/**
 * 10 轨立体声程序化离线声景引擎（Web Audio API）
 * - 使用双声道独立噪声缓冲 + StereoPannerNode 打造空间沉浸感
 * - 远雷 / 海浪非对称潮汐 / 铁轨双拍 / 瓷杯泛音等事件仅在开启且对应轨 > 0 时调度，零多余耗电
 * - 全程无外部音频 URL 依赖，APK 与 PWA 均 100% 离线可用
 */
export class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private channelGains: Partial<Record<SoundChannelId, GainNode>> = {};
  private oceanModGain: GainNode | null = null;
  private thunderEnvGain: GainNode | null = null;
  private trainModGain: GainNode | null = null;
  private schedulerTimers: number[] = [];
  private initialized = false;
  private enabled = false;
  private masterVolume = 0.68;
  private levels: SoundLevels = { ...EMPTY_SOUND_LEVELS };

  private ensureGraph(): boolean {
    if (this.initialized && this.ctx) return true;
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return false;

    const ctx = new Ctor();
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;

    // 柔和总限制压缩，避免多轨叠加削波刺耳
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.03;
    compressor.release.value = 0.25;

    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = masterGain;

    const pinkBuf = createNoiseBuffer(ctx, 'pink', 6);
    const brownBuf = createNoiseBuffer(ctx, 'brown', 7);
    const crackleBuf = createNoiseBuffer(ctx, 'crackle', 6);
    const dropletBuf = createNoiseBuffer(ctx, 'droplet', 5);

    const makeChannelGain = (id: SoundChannelId): GainNode => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(masterGain);
      this.channelGains[id] = g;
      return g;
    };

    // 1. 檐下雨幕（立体声雨幕 + 微雨滴共振）
    const rainOut = makeChannelGain('rain');
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = pinkBuf;
    rainSrc.loop = true;
    const rainHp = ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 460;
    const rainLp = ctx.createBiquadFilter();
    rainLp.type = 'lowpass';
    rainLp.frequency.value = 4600;
    rainSrc.connect(rainHp);
    rainHp.connect(rainLp);
    rainLp.connect(rainOut);
    rainSrc.start();

    const dropSrc = ctx.createBufferSource();
    dropSrc.buffer = dropletBuf;
    dropSrc.loop = true;
    const dropBp = ctx.createBiquadFilter();
    dropBp.type = 'bandpass';
    dropBp.frequency.value = 2100;
    dropBp.Q.value = 1.4;
    const dropGain = ctx.createGain();
    dropGain.gain.value = 0.34;
    dropSrc.connect(dropBp);
    dropBp.connect(dropGain);
    dropGain.connect(rainOut);
    dropSrc.start();

    // 2. 远雷低鸣（超低频隆隆底噪 + 事件驱动远雷包络）
    const thunderOut = makeChannelGain('thunder');
    const thunderEnv = ctx.createGain();
    thunderEnv.gain.value = 0.14;
    const thunderSrc = ctx.createBufferSource();
    thunderSrc.buffer = brownBuf;
    thunderSrc.loop = true;
    const thunderLp = ctx.createBiquadFilter();
    thunderLp.type = 'lowpass';
    thunderLp.frequency.value = 128;
    const thunderSub = ctx.createBiquadFilter();
    thunderSub.type = 'lowshelf';
    thunderSub.frequency.value = 85;
    thunderSub.gain.value = 8;
    thunderSrc.connect(thunderLp);
    thunderLp.connect(thunderSub);
    thunderSub.connect(thunderEnv);
    thunderEnv.connect(thunderOut);
    thunderSrc.start();
    this.thunderEnvGain = thunderEnv;

    // 3. 松林晚风（双路异步扫频风声）
    const forestOut = makeChannelGain('forest');
    const forestSrc = ctx.createBufferSource();
    forestSrc.buffer = pinkBuf;
    forestSrc.loop = true;
    const forestBp = ctx.createBiquadFilter();
    forestBp.type = 'bandpass';
    forestBp.frequency.value = 420;
    forestBp.Q.value = 1.5;
    const forestLfo = ctx.createOscillator();
    forestLfo.type = 'sine';
    forestLfo.frequency.value = 0.07;
    const forestDepth = ctx.createGain();
    forestDepth.gain.value = 240;
    forestLfo.connect(forestDepth);
    forestDepth.connect(forestBp.frequency);
    forestSrc.connect(forestBp);
    forestBp.connect(forestOut);
    forestSrc.start();
    forestLfo.start();

    const leafSrc = ctx.createBufferSource();
    leafSrc.buffer = pinkBuf;
    leafSrc.loop = true;
    const leafHp = ctx.createBiquadFilter();
    leafHp.type = 'highpass';
    leafHp.frequency.value = 1900;
    const leafGain = ctx.createGain();
    leafGain.gain.value = 0.22;
    leafSrc.connect(leafHp);
    leafHp.connect(leafGain);
    leafGain.connect(forestOut);
    leafSrc.start();

    // 4. 海岸潮汐（非对称涨潮/退潮动态包络）
    const oceanOut = makeChannelGain('ocean');
    const oceanMod = ctx.createGain();
    oceanMod.gain.value = 0.36;
    const oceanSrc = ctx.createBufferSource();
    oceanSrc.buffer = brownBuf;
    oceanSrc.loop = true;
    const oceanLp = ctx.createBiquadFilter();
    oceanLp.type = 'lowpass';
    oceanLp.frequency.value = 680;
    oceanSrc.connect(oceanLp);
    oceanLp.connect(oceanMod);
    oceanMod.connect(oceanOut);
    oceanSrc.start();
    this.oceanModGain = oceanMod;

    // 5. 炉火围炉（暖炉低轰鸣 + 立体声木柴噼啪）
    const fireOut = makeChannelGain('fireplace');
    const fireBase = ctx.createBufferSource();
    fireBase.buffer = brownBuf;
    fireBase.loop = true;
    const fireLp = ctx.createBiquadFilter();
    fireLp.type = 'lowpass';
    fireLp.frequency.value = 210;
    const fireBaseGain = ctx.createGain();
    fireBaseGain.gain.value = 0.65;
    fireBase.connect(fireLp);
    fireLp.connect(fireBaseGain);
    fireBaseGain.connect(fireOut);
    fireBase.start();

    const crackleSrc = ctx.createBufferSource();
    crackleSrc.buffer = crackleBuf;
    crackleSrc.loop = true;
    const crackleBp = ctx.createBiquadFilter();
    crackleBp.type = 'bandpass';
    crackleBp.frequency.value = 2650;
    crackleBp.Q.value = 0.78;
    const crackleGain = ctx.createGain();
    crackleGain.gain.value = 0.48;
    crackleSrc.connect(crackleBp);
    crackleBp.connect(crackleGain);
    crackleGain.connect(fireOut);
    crackleSrc.start();

    // 6. 午后咖啡（多共振峰暖底语模拟远距咖啡馆）
    const cafeOut = makeChannelGain('cafe');
    const cafeFormants = [
      { freq: 340, q: 1.2, gain: 0.45 },
      { freq: 760, q: 1.8, gain: 0.34 },
      { freq: 1380, q: 2.2, gain: 0.16 },
    ];
    cafeFormants.forEach((f, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = pinkBuf;
      src.loop = true;
      src.playbackRate.value = 0.94 + idx * 0.05;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f.freq;
      bp.Q.value = f.q;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.13 + idx * 0.09;
      const depth = ctx.createGain();
      depth.gain.value = f.gain * 0.38;
      const g = ctx.createGain();
      g.gain.value = f.gain;
      lfo.connect(depth);
      depth.connect(g.gain);
      src.connect(bp);
      bp.connect(g);
      g.connect(cafeOut);
      src.start();
      lfo.start();
    });

    // 7. 夜间列车（车厢平稳低频风噪 + 规律双拍铁轨节奏）
    const trainOut = makeChannelGain('train');
    const trainMod = ctx.createGain();
    trainMod.gain.value = 0.42;
    const trainSrc = ctx.createBufferSource();
    trainSrc.buffer = brownBuf;
    trainSrc.loop = true;
    const trainLp = ctx.createBiquadFilter();
    trainLp.type = 'lowpass';
    trainLp.frequency.value = 260;
    trainSrc.connect(trainLp);
    trainLp.connect(trainMod);
    trainMod.connect(trainOut);
    trainSrc.start();
    this.trainModGain = trainMod;

    // 8. 山涧溪流（双路立体声流动清澈水声）
    const streamOut = makeChannelGain('stream');
    [
      { freq: 920, pan: -0.45, rate: 0.96, lfoFreq: 0.23 },
      { freq: 1640, pan: 0.45, rate: 1.07, lfoFreq: 0.31 },
    ].forEach((cfg) => {
      const src = ctx.createBufferSource();
      src.buffer = pinkBuf;
      src.loop = true;
      src.playbackRate.value = cfg.rate;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = cfg.freq;
      bp.Q.value = 1.6;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = cfg.lfoFreq;
      const depth = ctx.createGain();
      depth.gain.value = 220;
      lfo.connect(depth);
      depth.connect(bp.frequency);
      const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      src.connect(bp);
      if (panner) {
        panner.pan.value = cfg.pan;
        bp.connect(panner);
        panner.connect(streamOut);
      } else {
        bp.connect(streamOut);
      }
      src.start();
      lfo.start();
    });

    // 9. 深度暖噪（纯净 Brown Noise 遮蔽）
    const brownOut = makeChannelGain('brownNoise');
    const brownSrc = ctx.createBufferSource();
    brownSrc.buffer = brownBuf;
    brownSrc.loop = true;
    const brownLp = ctx.createBiquadFilter();
    brownLp.type = 'lowpass';
    brownLp.frequency.value = 460;
    brownSrc.connect(brownLp);
    brownLp.connect(brownOut);
    brownSrc.start();

    // 10. 心流谐振（10Hz Alpha 双耳频差 + 温润纯五度低谐波垫）
    const binauralOut = makeChannelGain('binaural');
    const merger = ctx.createChannelMerger(2);
    const oscL = ctx.createOscillator();
    oscL.type = 'sine';
    oscL.frequency.value = 196;
    const oscR = ctx.createOscillator();
    oscR.type = 'sine';
    oscR.frequency.value = 206;
    const oscFifth = ctx.createOscillator();
    oscFifth.type = 'sine';
    oscFifth.frequency.value = 294;
    const fifthGain = ctx.createGain();
    fifthGain.gain.value = 0.035;
    const binNorm = ctx.createGain();
    binNorm.gain.value = 0.14;
    oscL.connect(merger, 0, 0);
    oscR.connect(merger, 0, 1);
    merger.connect(binNorm);
    binNorm.connect(binauralOut);
    oscFifth.connect(fifthGain);
    fifthGain.connect(binauralOut);
    oscL.start();
    oscR.start();
    oscFifth.start();

    this.initialized = true;
    return true;
  }

  private clearSchedulers(): void {
    this.schedulerTimers.forEach((id) => window.clearInterval(id));
    this.schedulerTimers = [];
  }

  private startSchedulers(): void {
    this.clearSchedulers();
    if (!this.enabled || !this.ctx || typeof window === 'undefined') return;

    // 非对称海浪潮汐（涨潮 3.4s + 退潮 5.4s）
    const triggerWave = () => {
      if (!this.ctx || !this.oceanModGain || !this.enabled || this.levels.ocean < 0.01) return;
      const now = this.ctx.currentTime;
      const g = this.oceanModGain.gain;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(0.95, now, 1.35);
      g.setTargetAtTime(0.18, now + 3.4, 2.2);
    };
    triggerWave();
    this.schedulerTimers.push(window.setInterval(triggerWave, 9200));

    // 规律双拍铁轨节律（da-dum ... da-dum）
    const triggerTrainBeat = () => {
      if (!this.ctx || !this.trainModGain || !this.enabled || this.levels.train < 0.01) return;
      const now = this.ctx.currentTime;
      const g = this.trainModGain.gain;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(0.98, now, 0.03);
      g.setTargetAtTime(0.36, now + 0.08, 0.06);
      g.setTargetAtTime(0.9, now + 0.22, 0.03);
      g.setTargetAtTime(0.32, now + 0.32, 0.14);
    };
    this.schedulerTimers.push(window.setInterval(triggerTrainBeat, 1450));

    // 柔和远雷起伏（随机低频隆隆声）
    const triggerThunder = () => {
      if (!this.ctx || !this.thunderEnvGain || !this.enabled || this.levels.thunder < 0.01) return;
      if (Math.random() > 0.58) return;
      const now = this.ctx.currentTime;
      const g = this.thunderEnvGain.gain;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(1.05, now + 0.4, 0.85);
      g.setTargetAtTime(0.55, now + 2.4, 0.9);
      g.setTargetAtTime(0.12, now + 5.2, 2.4);
    };
    this.schedulerTimers.push(window.setInterval(triggerThunder, 8500));

    // 午后咖啡馆偶发轻瓷杯泛音
    const triggerClink = () => {
      if (!this.ctx || !this.channelGains.cafe || !this.enabled || this.levels.cafe < 0.01) return;
      if (Math.random() > 0.42) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 1850 + Math.random() * 900;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.025, now + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(env);
      env.connect(this.channelGains.cafe);
      osc.start(now);
      osc.stop(now + 0.25);
    };
    this.schedulerTimers.push(window.setInterval(triggerClink, 6500));
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const targetMaster = this.enabled ? this.masterVolume : 0;
    this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.16);

    (Object.keys(this.levels) as SoundChannelId[]).forEach((channelId) => {
      const gainNode = this.channelGains[channelId];
      if (!gainNode) return;
      const clamped = Math.max(0, Math.min(1, this.levels[channelId]));
      const curved = clamped * clamped;
      gainNode.gain.setTargetAtTime(curved, now, 0.1);
    });
  }

  public async setEnabled(enabled: boolean): Promise<void> {
    this.enabled = enabled;
    if (enabled) {
      if (!this.ensureGraph() || !this.ctx) return;
      if (this.ctx.state === 'suspended') {
        try {
          await this.ctx.resume();
        } catch {
          // 忽略自动播放限制
        }
      }
      this.startSchedulers();
    } else {
      this.clearSchedulers();
    }
    this.applyGains();
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.initialized) this.applyGains();
  }

  public setChannelLevel(channelId: SoundChannelId, volume: number): void {
    this.levels = {
      ...this.levels,
      [channelId]: Math.max(0, Math.min(1, volume)),
    };
    if (this.initialized) this.applyGains();
  }

  public setLevels(levels: SoundLevels): void {
    this.levels = { ...levels };
    if (this.initialized) this.applyGains();
  }
}

export const ambientEngine = new AmbientAudioEngine();
