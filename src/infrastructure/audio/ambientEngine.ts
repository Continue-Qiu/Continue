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
  type: 'white' | 'pink' | 'brown' | 'crackle',
  durationSec = 4,
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * durationSec;
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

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
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }
  } else if (type === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 2.2;
    }
  } else {
    // 炉火偶发噼啪脉冲
    for (let i = 0; i < length; i += 1) {
      const chance = Math.random();
      if (chance > 0.9993) {
        data[i] = (Math.random() * 2 - 1) * 0.9;
      } else if (chance > 0.9985) {
        data[i] = (Math.random() * 2 - 1) * 0.25;
      } else {
        data[i] = 0;
      }
    }
  }

  return buffer;
}

/**
 * 100% 离线程序化 Web Audio API 声景混音引擎
 * 零外部音频资源依赖，天然适合 PWA 离线与原生 App 轻量打包。
 */
export class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private channelGains: Partial<Record<SoundChannelId, GainNode>> = {};
  private initialized = false;
  private enabled = false;
  private masterVolume = 0.65;
  private levels: SoundLevels = {
    rain: 0.45,
    wind: 0,
    ocean: 0,
    brownNoise: 0.3,
    fireplace: 0,
    binaural: 0.12,
  };

  private ensureGraph(): boolean {
    if (this.initialized && this.ctx) {
      return true;
    }
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return false;

    const ctx = new Ctor();
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = masterGain;

    const pinkBuffer = createNoiseBuffer(ctx, 'pink', 5);
    const brownBuffer = createNoiseBuffer(ctx, 'brown', 6);
    const crackleBuffer = createNoiseBuffer(ctx, 'crackle', 5);

    // 1. 雨夜细语：Pink Noise + 高通/低通带通塑形
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    const rainSource = ctx.createBufferSource();
    rainSource.buffer = pinkBuffer;
    rainSource.loop = true;
    const rainHp = ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 520;
    const rainLp = ctx.createBiquadFilter();
    rainLp.type = 'lowpass';
    rainLp.frequency.value = 4200;
    rainSource.connect(rainHp);
    rainHp.connect(rainLp);
    rainLp.connect(rainGain);
    rainGain.connect(masterGain);
    rainSource.start();
    this.channelGains.rain = rainGain;

    // 2. 深林微风：Pink Noise + 慢速正弦 LFO 扫描低通共振频率
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    const windSource = ctx.createBufferSource();
    windSource.buffer = pinkBuffer;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 380;
    windFilter.Q.value = 1.6;
    const windLfo = ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.08;
    const windLfoDepth = ctx.createGain();
    windLfoDepth.gain.value = 210;
    windLfo.connect(windLfoDepth);
    windLfoDepth.connect(windFilter.frequency);
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    windSource.start();
    windLfo.start();
    this.channelGains.wind = windGain;

    // 3. 海岸潮汐：Brown Noise + 0.11Hz 海浪呼吸调制
    const oceanGain = ctx.createGain();
    oceanGain.gain.value = 0;
    const oceanMod = ctx.createGain();
    oceanMod.gain.value = 0.55;
    const oceanSource = ctx.createBufferSource();
    oceanSource.buffer = brownBuffer;
    oceanSource.loop = true;
    const oceanLp = ctx.createBiquadFilter();
    oceanLp.type = 'lowpass';
    oceanLp.frequency.value = 620;
    const oceanLfo = ctx.createOscillator();
    oceanLfo.type = 'sine';
    oceanLfo.frequency.value = 0.11;
    const oceanLfoDepth = ctx.createGain();
    oceanLfoDepth.gain.value = 0.38;
    oceanLfo.connect(oceanLfoDepth);
    oceanLfoDepth.connect(oceanMod.gain);
    oceanSource.connect(oceanLp);
    oceanLp.connect(oceanMod);
    oceanMod.connect(oceanGain);
    oceanGain.connect(masterGain);
    oceanSource.start();
    oceanLfo.start();
    this.channelGains.ocean = oceanGain;

    // 4. 暖调白噪：深层 Brown Noise 平滑屏蔽环境人声
    const brownGain = ctx.createGain();
    brownGain.gain.value = 0;
    const brownSource = ctx.createBufferSource();
    brownSource.buffer = brownBuffer;
    brownSource.loop = true;
    const brownLp = ctx.createBiquadFilter();
    brownLp.type = 'lowpass';
    brownLp.frequency.value = 480;
    brownSource.connect(brownLp);
    brownLp.connect(brownGain);
    brownGain.connect(masterGain);
    brownSource.start();
    this.channelGains.brownNoise = brownGain;

    // 5. 炉火轻响：低频暖底噪 + 随机脉冲粒子
    const fireGain = ctx.createGain();
    fireGain.gain.value = 0;
    const fireBase = ctx.createBufferSource();
    fireBase.buffer = brownBuffer;
    fireBase.loop = true;
    const fireBaseLp = ctx.createBiquadFilter();
    fireBaseLp.type = 'lowpass';
    fireBaseLp.frequency.value = 210;
    const fireBaseLevel = ctx.createGain();
    fireBaseLevel.gain.value = 0.55;
    fireBase.connect(fireBaseLp);
    fireBaseLp.connect(fireBaseLevel);
    fireBaseLevel.connect(fireGain);

    const crackleSource = ctx.createBufferSource();
    crackleSource.buffer = crackleBuffer;
    crackleSource.loop = true;
    const crackleBp = ctx.createBiquadFilter();
    crackleBp.type = 'bandpass';
    crackleBp.frequency.value = 2600;
    crackleBp.Q.value = 0.8;
    const crackleLevel = ctx.createGain();
    crackleLevel.gain.value = 0.42;
    crackleSource.connect(crackleBp);
    crackleBp.connect(crackleLevel);
    crackleLevel.connect(fireGain);
    fireGain.connect(masterGain);
    fireBase.start();
    crackleSource.start();
    this.channelGains.fireplace = fireGain;

    // 6. Alpha 双耳节拍：左 200Hz / 右 210Hz（10Hz 轻柔差频）
    const binauralGain = ctx.createGain();
    binauralGain.gain.value = 0;
    const merger = ctx.createChannelMerger(2);
    const oscLeft = ctx.createOscillator();
    oscLeft.type = 'sine';
    oscLeft.frequency.value = 200;
    const oscRight = ctx.createOscillator();
    oscRight.type = 'sine';
    oscRight.frequency.value = 210;
    const binNorm = ctx.createGain();
    binNorm.gain.value = 0.14;
    oscLeft.connect(merger, 0, 0);
    oscRight.connect(merger, 0, 1);
    merger.connect(binNorm);
    binNorm.connect(binauralGain);
    binauralGain.connect(masterGain);
    oscLeft.start();
    oscRight.start();
    this.channelGains.binaural = binauralGain;

    this.initialized = true;
    return true;
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const targetMaster = this.enabled ? this.masterVolume : 0;
    this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.12);

    (Object.keys(this.levels) as SoundChannelId[]).forEach((channelId) => {
      const gainNode = this.channelGains[channelId];
      if (!gainNode) return;
      const clamped = Math.max(0, Math.min(1, this.levels[channelId]));
      // 平方曲线让低音量段调节更细腻
      const curved = clamped * clamped;
      gainNode.gain.setTargetAtTime(curved, now, 0.08);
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
          // 忽略自动播放策略拒绝
        }
      }
    }
    this.applyGains();
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.initialized) {
      this.applyGains();
    }
  }

  public setChannelLevel(channelId: SoundChannelId, volume: number): void {
    this.levels = {
      ...this.levels,
      [channelId]: Math.max(0, Math.min(1, volume)),
    };
    if (this.initialized) {
      this.applyGains();
    }
  }

  public setLevels(levels: SoundLevels): void {
    this.levels = { ...levels };
    if (this.initialized) {
      this.applyGains();
    }
  }
}

export const ambientEngine = new AmbientAudioEngine();
