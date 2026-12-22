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

/**
 * 生成双声道独立去相关噪声缓冲（左/右声道完全独立采样，打造真实宽广声场，告别单声道发闷感）
 */
function createNoiseBuffer(
  ctx: AudioContext,
  type: 'white' | 'pink' | 'brown' | 'sizzle',
  durationSec = 6,
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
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
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.086;
        b6 = white * 0.115926;
      }
    } else if (type === 'brown') {
      let lastOut = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 2.4;
      }
    } else {
      // 炭火细密火星底嘶声
      for (let i = 0; i < length; i += 1) {
        const r = Math.random();
        data[i] = r > 0.9978 ? (Math.random() * 2 - 1) * 0.42 : 0;
      }
    }
  }

  return buffer;
}

/**
 * 程序化生成真立体声天鹅绒衰减空间卷积脉冲响应（ConvolverNode Impulse Response）
 * 为雨滴、远雷、木柴噼啪、山溪气泡、咖啡瓷响赋予自然的三维房间/林间空气空间感。
 */
function createSpatialReverbImpulse(ctx: AudioContext, durationSec = 2.2, decay = 2.9): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * durationSec);
  const preDelay = Math.floor(rate * 0.014);
  const impulse = ctx.createBuffer(2, length, rate);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = preDelay; i < length; i += 1) {
      const progress = (i - preDelay) / (length - preDelay);
      const env = Math.pow(1 - progress, decay);
      // 随时间高频逐渐被空气吸收，尾音更温暖自然
      const white = Math.random() * 2 - 1;
      const damp = 0.24 + 0.55 * progress;
      lp = lp * damp + white * (1 - damp);
      data[i] = lp * env * 0.48;
    }
  }
  return impulse;
}

/**
 * 10 轨高保真物理建模立体声离线声景引擎（Web Audio API）
 * - 真立体声去相关缓冲 + ConvolverNode 空间混响总线 + StereoPanner 三维声像定位
 * - 物理建模瞬态事件：Minnaert 水滴/气泡上扬谐振、海浪碎浪白沫扫频、木柴树脂爆裂、多模态瓷杯轻碰、双转向架铁轨共鸣
 * - 零外部音频文件依赖，PWA 与 Android APK 100% 离线即开即响
 */
export class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sceneGain: GainNode | null = null;
  private sceneFade = 1;
  private whiteBuf: AudioBuffer | null = null;
  private channelGains: Partial<Record<SoundChannelId, GainNode>> = {};
  private oceanSwellGain: GainNode | null = null;
  private oceanFoamGain: GainNode | null = null;
  private oceanFoamFilter: BiquadFilterNode | null = null;
  private thunderEnvGain: GainNode | null = null;
  private trainModGain: GainNode | null = null;
  private schedulerTimers: number[] = [];
  private initialized = false;
  private enabled = false;
  private masterVolume = 0.68;
  private levels: SoundLevels = { ...EMPTY_SOUND_LEVELS };

  private panNode(ctx: AudioContext, pan: number): StereoPannerNode | null {
    if (typeof ctx.createStereoPanner !== 'function') return null;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    return p;
  }

  private ensureGraph(): boolean {
    if (this.initialized && this.ctx) return true;
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return false;

    const ctx = new Ctor();
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;

    // 母带级柔和暖调均衡与动态总线压缩
    const warmthShelf = ctx.createBiquadFilter();
    warmthShelf.type = 'lowshelf';
    warmthShelf.frequency.value = 160;
    warmthShelf.gain.value = 1.8;

    const airCut = ctx.createBiquadFilter();
    airCut.type = 'lowpass';
    airCut.frequency.value = 11500;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -15;
    compressor.knee.value = 20;
    compressor.ratio.value = 2.8;
    compressor.attack.value = 0.025;
    compressor.release.value = 0.28;

    masterGain.connect(warmthShelf);
    warmthShelf.connect(airCut);
    airCut.connect(compressor);
    const sceneGain = ctx.createGain();
    sceneGain.gain.value = this.sceneFade;
    compressor.connect(sceneGain);
    sceneGain.connect(ctx.destination);

    // 立体声空间卷积混响发送总线
    const reverbBus = ctx.createGain();
    reverbBus.gain.value = 1;
    const convolver = ctx.createConvolver();
    convolver.buffer = createSpatialReverbImpulse(ctx, 2.2, 2.9);
    const reverbWet = ctx.createGain();
    reverbWet.gain.value = 0.34;
    reverbBus.connect(convolver);
    convolver.connect(reverbWet);
    reverbWet.connect(masterGain);

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.sceneGain = sceneGain;

    const whiteBuf = createNoiseBuffer(ctx, 'white', 4);
    const pinkBufA = createNoiseBuffer(ctx, 'pink', 6.5);
    const pinkBufB = createNoiseBuffer(ctx, 'pink', 7.3);
    const brownBufA = createNoiseBuffer(ctx, 'brown', 7.8);
    const brownBufB = createNoiseBuffer(ctx, 'brown', 8.4);
    const sizzleBuf = createNoiseBuffer(ctx, 'sizzle', 5.5);
    this.whiteBuf = whiteBuf;

    const makeChannelGain = (id: SoundChannelId, reverbSendAmount = 0): GainNode => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(masterGain);
      if (reverbSendAmount > 0) {
        const send = ctx.createGain();
        send.gain.value = reverbSendAmount;
        g.connect(send);
        send.connect(reverbBus);
      }
      this.channelGains[id] = g;
      return g;
    };

    // 1. 檐下雨幕（左右独立去相关雨幕 + 屋檐温暖低中频共鸣 + 实时 Minnaert 水滴微响）
    const rainOut = makeChannelGain('rain', 0.24);
    [
      { buf: pinkBufA, pan: -0.5, hp: 520, lp: 5200, rate: 0.98, gain: 0.56 },
      { buf: pinkBufB, pan: 0.5, hp: 600, lp: 4800, rate: 1.03, gain: 0.56 },
    ].forEach((layer) => {
      const src = ctx.createBufferSource();
      src.buffer = layer.buf;
      src.loop = true;
      src.playbackRate.value = layer.rate;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = layer.hp;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = layer.lp;
      const lg = ctx.createGain();
      lg.gain.value = layer.gain;
      const pan = this.panNode(ctx, layer.pan);
      src.connect(hp);
      hp.connect(lp);
      lp.connect(lg);
      if (pan) {
        lg.connect(pan);
        pan.connect(rainOut);
      } else {
        lg.connect(rainOut);
      }
      src.start();
    });
    // 窗檐温润中低频雨体厚度
    const rainBody = ctx.createBufferSource();
    rainBody.buffer = brownBufA;
    rainBody.loop = true;
    const rainBodyBp = ctx.createBiquadFilter();
    rainBodyBp.type = 'bandpass';
    rainBodyBp.frequency.value = 340;
    rainBodyBp.Q.value = 0.85;
    const rainBodyGain = ctx.createGain();
    rainBodyGain.gain.value = 0.32;
    rainBody.connect(rainBodyBp);
    rainBodyBp.connect(rainBodyGain);
    rainBodyGain.connect(rainOut);
    rainBody.start();

    // 2. 远雷低鸣（超低频大气压轰鸣 + 远空滚雷混响事件）
    const thunderOut = makeChannelGain('thunder', 0.45);
    const thunderEnv = ctx.createGain();
    thunderEnv.gain.value = 0.14;
    const thunderSrc = ctx.createBufferSource();
    thunderSrc.buffer = brownBufB;
    thunderSrc.loop = true;
    const thunderLp = ctx.createBiquadFilter();
    thunderLp.type = 'lowpass';
    thunderLp.frequency.value = 118;
    const thunderSub = ctx.createBiquadFilter();
    thunderSub.type = 'lowshelf';
    thunderSub.frequency.value = 78;
    thunderSub.gain.value = 8.5;
    thunderSrc.connect(thunderLp);
    thunderLp.connect(thunderSub);
    thunderSub.connect(thunderEnv);
    thunderEnv.connect(thunderOut);
    thunderSrc.start();
    this.thunderEnvGain = thunderEnv;

    // 3. 松林晚风（双声道独立异频风浪扫频 + 丝滑松针高频沙沙声）
    const forestOut = makeChannelGain('forest', 0.28);
    [
      { buf: pinkBufA, pan: -0.58, baseF: 380, lfoF: 0.053, depth: 210 },
      { buf: pinkBufB, pan: 0.58, baseF: 470, lfoF: 0.074, depth: 250 },
    ].forEach((gust) => {
      const src = ctx.createBufferSource();
      src.buffer = gust.buf;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = gust.baseF;
      bp.Q.value = 1.65;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = gust.lfoF;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = gust.depth;
      lfo.connect(lfoGain);
      lfoGain.connect(bp.frequency);
      const g = ctx.createGain();
      g.gain.value = 0.62;
      const pan = this.panNode(ctx, gust.pan);
      src.connect(bp);
      bp.connect(g);
      if (pan) {
        g.connect(pan);
        pan.connect(forestOut);
      } else {
        g.connect(forestOut);
      }
      src.start();
      lfo.start();
    });

    const needleSrc = ctx.createBufferSource();
    needleSrc.buffer = pinkBufB;
    needleSrc.loop = true;
    const needleHp = ctx.createBiquadFilter();
    needleHp.type = 'highpass';
    needleHp.frequency.value = 2150;
    const needleLp = ctx.createBiquadFilter();
    needleLp.type = 'lowpass';
    needleLp.frequency.value = 6800;
    const needleGain = ctx.createGain();
    needleGain.gain.value = 0.18;
    needleSrc.connect(needleHp);
    needleHp.connect(needleLp);
    needleLp.connect(needleGain);
    needleGain.connect(forestOut);
    needleSrc.start();

    // 4. 海岸潮汐（深海低频涌浪 + 碎浪白沫动态扫频双层物理潮汐）
    const oceanOut = makeChannelGain('ocean', 0.3);
    const oceanSwell = ctx.createGain();
    oceanSwell.gain.value = 0.38;
    const swellSrc = ctx.createBufferSource();
    swellSrc.buffer = brownBufA;
    swellSrc.loop = true;
    const swellLp = ctx.createBiquadFilter();
    swellLp.type = 'lowpass';
    swellLp.frequency.value = 280;
    swellSrc.connect(swellLp);
    swellLp.connect(oceanSwell);
    oceanSwell.connect(oceanOut);
    swellSrc.start();
    this.oceanSwellGain = oceanSwell;

    const foamSrc = ctx.createBufferSource();
    foamSrc.buffer = pinkBufA;
    foamSrc.loop = true;
    const foamBp = ctx.createBiquadFilter();
    foamBp.type = 'bandpass';
    foamBp.frequency.value = 950;
    foamBp.Q.value = 0.75;
    const foamGain = ctx.createGain();
    foamGain.gain.value = 0.08;
    foamSrc.connect(foamBp);
    foamBp.connect(foamGain);
    foamGain.connect(oceanOut);
    foamSrc.start();
    this.oceanFoamFilter = foamBp;
    this.oceanFoamGain = foamGain;

    // 5. 炉火围炉（温暖壁炉膛压低鸣 + 炭火微嘶 + 物理木柴松脂爆裂瞬态）
    const fireOut = makeChannelGain('fireplace', 0.22);
    const fireBase = ctx.createBufferSource();
    fireBase.buffer = brownBufB;
    fireBase.loop = true;
    const fireLp = ctx.createBiquadFilter();
    fireLp.type = 'lowpass';
    fireLp.frequency.value = 195;
    const fireBaseGain = ctx.createGain();
    fireBaseGain.gain.value = 0.62;
    fireBase.connect(fireLp);
    fireLp.connect(fireBaseGain);
    fireBaseGain.connect(fireOut);
    fireBase.start();

    const sizzleSrc = ctx.createBufferSource();
    sizzleSrc.buffer = sizzleBuf;
    sizzleSrc.loop = true;
    const sizzleBp = ctx.createBiquadFilter();
    sizzleBp.type = 'bandpass';
    sizzleBp.frequency.value = 2900;
    sizzleBp.Q.value = 0.9;
    const sizzleGain = ctx.createGain();
    sizzleGain.gain.value = 0.34;
    sizzleSrc.connect(sizzleBp);
    sizzleBp.connect(sizzleGain);
    sizzleGain.connect(fireOut);
    sizzleSrc.start();

    // 6. 午后咖啡（立体声四共振峰空间暖人声底 + 真实非谐波多模态瓷杯轻响）
    const cafeOut = makeChannelGain('cafe', 0.38);
    const cafeFormants = [
      { buf: pinkBufA, freq: 290, q: 1.1, gain: 0.36, pan: -0.42, lfo: 0.11 },
      { buf: pinkBufB, freq: 540, q: 1.5, gain: 0.3, pan: 0.38, lfo: 0.17 },
      { buf: pinkBufA, freq: 980, q: 1.9, gain: 0.18, pan: -0.2, lfo: 0.23 },
      { buf: pinkBufB, freq: 1560, q: 2.3, gain: 0.1, pan: 0.26, lfo: 0.14 },
    ];
    cafeFormants.forEach((f, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = f.buf;
      src.loop = true;
      src.playbackRate.value = 0.93 + idx * 0.045;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f.freq;
      bp.Q.value = f.q;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = f.lfo;
      const depth = ctx.createGain();
      depth.gain.value = f.gain * 0.42;
      const g = ctx.createGain();
      g.gain.value = f.gain;
      lfo.connect(depth);
      depth.connect(g.gain);
      const pan = this.panNode(ctx, f.pan);
      src.connect(bp);
      bp.connect(g);
      if (pan) {
        g.connect(pan);
        pan.connect(cafeOut);
      } else {
        g.connect(cafeOut);
      }
      src.start();
      lfo.start();
    });

    // 7. 夜间列车（车厢温暖风噪气垫 + 双转向架钢轨接缝低频撞击与金属共鸣）
    const trainOut = makeChannelGain('train', 0.18);
    const trainMod = ctx.createGain();
    trainMod.gain.value = 0.44;
    const trainSrc = ctx.createBufferSource();
    trainSrc.buffer = brownBufA;
    trainSrc.loop = true;
    const trainLp = ctx.createBiquadFilter();
    trainLp.type = 'lowpass';
    trainLp.frequency.value = 250;
    trainSrc.connect(trainLp);
    trainLp.connect(trainMod);
    trainMod.connect(trainOut);
    trainSrc.start();
    this.trainModGain = trainMod;

    // 8. 山涧溪流（三频段立体声潺潺流水 + 随机 Minnaert 清泉气泡泛音）
    const streamOut = makeChannelGain('stream', 0.34);
    [
      { buf: pinkBufA, freq: 680, pan: -0.52, rate: 0.95, lfoFreq: 0.21, gain: 0.48 },
      { buf: pinkBufB, freq: 1280, pan: 0.08, rate: 1.02, lfoFreq: 0.29, gain: 0.42 },
      { buf: pinkBufA, freq: 2150, pan: 0.52, rate: 1.08, lfoFreq: 0.37, gain: 0.28 },
    ].forEach((cfg) => {
      const src = ctx.createBufferSource();
      src.buffer = cfg.buf;
      src.loop = true;
      src.playbackRate.value = cfg.rate;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = cfg.freq;
      bp.Q.value = 1.65;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = cfg.lfoFreq;
      const depth = ctx.createGain();
      depth.gain.value = cfg.freq * 0.2;
      lfo.connect(depth);
      depth.connect(bp.frequency);
      const g = ctx.createGain();
      g.gain.value = cfg.gain;
      const pan = this.panNode(ctx, cfg.pan);
      src.connect(bp);
      bp.connect(g);
      if (pan) {
        g.connect(pan);
        pan.connect(streamOut);
      } else {
        g.connect(streamOut);
      }
      src.start();
      lfo.start();
    });

    // 9. 深度暖噪（真立体声双缓冲天鹅绒棕噪，长时间佩戴耳机零相位疲劳）
    const brownOut = makeChannelGain('brownNoise', 0);
    [
      { buf: brownBufA, pan: -0.35 },
      { buf: brownBufB, pan: 0.35 },
    ].forEach((b) => {
      const src = ctx.createBufferSource();
      src.buffer = b.buf;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 480;
      const g = ctx.createGain();
      g.gain.value = 0.65;
      const pan = this.panNode(ctx, b.pan);
      src.connect(lp);
      lp.connect(g);
      if (pan) {
        g.connect(pan);
        pan.connect(brownOut);
      } else {
        g.connect(brownOut);
      }
      src.start();
    });

    // 10. 心流谐振（200Hz/210Hz 精准 10Hz Alpha 双耳波 + 慢呼吸纯五度/八度泛音垫）
    const binauralOut = makeChannelGain('binaural', 0.2);
    const merger = ctx.createChannelMerger(2);
    const oscL = ctx.createOscillator();
    oscL.type = 'sine';
    oscL.frequency.value = 200;
    const oscR = ctx.createOscillator();
    oscR.type = 'sine';
    oscR.frequency.value = 210;
    const oscFifth = ctx.createOscillator();
    oscFifth.type = 'sine';
    oscFifth.frequency.value = 300;
    const fifthGain = ctx.createGain();
    fifthGain.gain.value = 0.032;
    const breathLfo = ctx.createOscillator();
    breathLfo.type = 'sine';
    breathLfo.frequency.value = 0.065;
    const breathDepth = ctx.createGain();
    breathDepth.gain.value = 0.014;
    breathLfo.connect(breathDepth);
    breathDepth.connect(fifthGain.gain);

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
    breathLfo.start();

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

    // 1) 檐下雨幕 & 山涧溪流：Minnaert 水滴/气泡上扬谐振（真实水滴气泡腔的频率上扬特征）
    const triggerDroplets = () => {
      if (!this.ctx || !this.enabled) return;
      const rainLv = this.levels.rain;
      const streamLv = this.levels.stream;
      if (rainLv < 0.02 && streamLv < 0.02) return;

      const isStream = streamLv > rainLv && Math.random() < 0.65;
      const targetOut = isStream ? this.channelGains.stream : this.channelGains.rain;
      if (!targetOut || Math.random() > (isStream ? 0.72 : 0.62)) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const baseF = isStream ? 640 + Math.random() * 880 : 920 + Math.random() * 1150;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseF, now);
      osc.frequency.exponentialRampToValueAtTime(baseF * 1.38, now + 0.036);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(isStream ? 0.026 : 0.018, now + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

      const pan = this.panNode(this.ctx, (Math.random() - 0.5) * 1.5);
      osc.connect(env);
      if (pan) {
        env.connect(pan);
        pan.connect(targetOut);
      } else {
        env.connect(targetOut);
      }
      osc.start(now);
      osc.stop(now + 0.065);
    };
    this.schedulerTimers.push(window.setInterval(triggerDroplets, 380));

    // 2) 物理木柴松脂爆裂（短促木质带通脉冲 + 低频炉腔微噗声）
    const triggerWoodSnap = () => {
      if (
        !this.ctx ||
        !this.whiteBuf ||
        !this.channelGains.fireplace ||
        !this.enabled ||
        this.levels.fireplace < 0.02
      ) {
        return;
      }
      if (Math.random() > 0.56) return;
      const now = this.ctx.currentTime;
      const snapCount = Math.random() > 0.72 ? 2 : 1;
      for (let k = 0; k < snapCount; k++) {
        const dt = k * (0.04 + Math.random() * 0.07);
        const src = this.ctx.createBufferSource();
        src.buffer = this.whiteBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1700 + Math.random() * 1900, now + dt);
        bp.Q.value = 2.4;
        const env = this.ctx.createGain();
        const peak = 0.16 + Math.random() * 0.18;
        env.gain.setValueAtTime(peak, now + dt);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dt + 0.026);

        const pan = this.panNode(this.ctx, (Math.random() - 0.5) * 0.75);
        src.connect(bp);
        bp.connect(env);
        if (pan) {
          env.connect(pan);
          pan.connect(this.channelGains.fireplace);
        } else {
          env.connect(this.channelGains.fireplace);
        }
        src.start(now + dt, Math.random() * 2, 0.04);
      }
    };
    this.schedulerTimers.push(window.setInterval(triggerWoodSnap, 720));

    // 3) 非对称双层海岸潮汐（涨潮涌浪 + 浪尖碎浪白沫绽放 + 漫长退潮）
    const triggerWave = () => {
      if (
        !this.ctx ||
        !this.oceanSwellGain ||
        !this.oceanFoamGain ||
        !this.oceanFoamFilter ||
        !this.enabled ||
        this.levels.ocean < 0.01
      ) {
        return;
      }
      const now = this.ctx.currentTime;
      const swell = this.oceanSwellGain.gain;
      const foam = this.oceanFoamGain.gain;
      const foamF = this.oceanFoamFilter.frequency;

      swell.cancelScheduledValues(now);
      swell.setTargetAtTime(0.95, now, 1.3);
      swell.setTargetAtTime(0.2, now + 3.5, 2.3);

      foam.cancelScheduledValues(now);
      foam.setTargetAtTime(0.42, now + 0.9, 0.85);
      foam.setTargetAtTime(0.04, now + 3.3, 1.9);

      foamF.cancelScheduledValues(now);
      foamF.setTargetAtTime(1950, now + 0.8, 0.9);
      foamF.setTargetAtTime(620, now + 3.4, 2.0);
    };
    triggerWave();
    this.schedulerTimers.push(window.setInterval(triggerWave, 9400));

    // 4) 夜间列车真实双转向架过轨节律（低频轮对撞击 + 阻尼钢轨微鸣）
    const triggerTrainBeat = () => {
      if (
        !this.ctx ||
        !this.trainModGain ||
        !this.channelGains.train ||
        !this.enabled ||
        this.levels.train < 0.01
      ) {
        return;
      }
      const now = this.ctx.currentTime;
      const g = this.trainModGain.gain;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(0.96, now, 0.025);
      g.setTargetAtTime(0.38, now + 0.075, 0.055);
      g.setTargetAtTime(0.88, now + 0.23, 0.025);
      g.setTargetAtTime(0.34, now + 0.32, 0.14);

      for (const offset of [0, 0.23]) {
        const thump = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        thump.type = 'triangle';
        thump.frequency.setValueAtTime(96, now + offset);
        thump.frequency.exponentialRampToValueAtTime(46, now + offset + 0.065);
        env.gain.setValueAtTime(0.09, now + offset);
        env.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.075);
        thump.connect(env);
        env.connect(this.channelGains.train);
        thump.start(now + offset);
        thump.stop(now + offset + 0.085);
      }
    };
    this.schedulerTimers.push(window.setInterval(triggerTrainBeat, 1520));

    // 5) 远雷滚雷（多峰低频远空传播包络）
    const triggerThunder = () => {
      if (!this.ctx || !this.thunderEnvGain || !this.enabled || this.levels.thunder < 0.01) return;
      if (Math.random() > 0.58) return;
      const now = this.ctx.currentTime;
      const g = this.thunderEnvGain.gain;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(1.12, now + 0.25, 0.65);
      g.setTargetAtTime(0.48, now + 1.8, 0.6);
      g.setTargetAtTime(0.82, now + 2.7, 0.75);
      g.setTargetAtTime(0.12, now + 5.4, 2.5);
    };
    this.schedulerTimers.push(window.setInterval(triggerThunder, 8600));

    // 6) 午后咖啡馆三泛音非谐波白瓷杯碟轻碰（送入空间混响）
    const triggerClink = () => {
      if (!this.ctx || !this.channelGains.cafe || !this.enabled || this.levels.cafe < 0.01) return;
      if (Math.random() > 0.44) return;
      const now = this.ctx.currentTime;
      const root = 1580 + Math.random() * 680;
      const panVal = (Math.random() - 0.5) * 1.1;
      const modes = [
        { ratio: 1, gain: 0.018, dur: 0.24 },
        { ratio: 2.34, gain: 0.011, dur: 0.14 },
        { ratio: 3.91, gain: 0.006, dur: 0.07 },
      ];
      for (const m of modes) {
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(root * m.ratio, now);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(m.gain, now + 0.003);
        env.gain.exponentialRampToValueAtTime(0.0001, now + m.dur);
        const pan = this.panNode(this.ctx, panVal);
        osc.connect(env);
        if (pan) {
          env.connect(pan);
          pan.connect(this.channelGains.cafe);
        } else {
          env.connect(this.channelGains.cafe);
        }
        osc.start(now);
        osc.stop(now + m.dur + 0.02);
      }
    };
    this.schedulerTimers.push(window.setInterval(triggerClink, 6200));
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
      if (this.enabled) this.startSchedulers();
    } else {
      this.clearSchedulers();
    }
    this.applyGains();
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.initialized) this.applyGains();
  }

  public setSceneFade(volume: number, durationMs = 0): void {
    this.sceneFade = Math.max(0, Math.min(1, volume));
    if (!this.ctx || !this.sceneGain) return;
    const now = this.ctx.currentTime;
    const gain = this.sceneGain.gain;
    if (typeof gain.cancelAndHoldAtTime === 'function') {
      gain.cancelAndHoldAtTime(now);
    } else {
      const current = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(current, now);
    }
    if (durationMs > 0) gain.linearRampToValueAtTime(this.sceneFade, now + durationMs / 1000);
    else gain.setValueAtTime(this.sceneFade, now);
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
