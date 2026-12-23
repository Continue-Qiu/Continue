import { useEffect, useLayoutEffect, useRef } from 'react';
import type { AmbientBackdropMode, ThemeId, TimerPhase } from '@/domain/models/focus';
import type { SoundTempo } from '@/domain/models/soundscape';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import {
  hashSilkSeed,
  resolveSilkStops,
  type Rgb,
} from '@/features/soundscape/constants/silkPalettes';
import {
  getActiveSoundScene,
  useSoundStore,
} from '@/features/soundscape/store/useSoundStore';

const GLOW_TEMPO_DURATION: Record<SoundTempo, [string, string, string]> = {
  slow: ['34s', '42s', '29s'],
  tide: ['26s', '32s', '22s'],
  glide: ['22s', '28s', '19s'],
  flicker: ['18s', '24s', '15s'],
};

/**
 * 全屏丝绒流体速率：比声景小卡放缓约 3.5 倍，静谧深沉、不抢视线
 */
const AMBIENT_TEMPO_SPEED: Record<SoundTempo, number> = {
  flicker: 0.34,
  glide: 0.3,
  tide: 0.26,
  slow: 0.22,
};

const THEME_BASE: Record<ThemeId, Rgb> = {
  obsidian: [17, 17, 16],
  forest: [14, 19, 17],
  paper: [244, 241, 234],
};

const BREAK_TINT_DARK: Rgb = [32, 76, 60];
const BREAK_TINT_LIGHT: Rgb = [194, 222, 208];

const GRID_W = 84;
const GRID_H = 56;
const PIXEL_COUNT = GRID_W * GRID_H;
const FRAME_INTERVAL_MS = 46;

const DITHER = new Float32Array(PIXEL_COUNT);
for (let i = 0; i < PIXEL_COUNT; i++) {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  DITHER[i] = (s - Math.floor(s) - 0.5) * 2.0;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function mixRgb(a: Rgb, b: Rgb, t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

interface MattePalette {
  valley: [number, number, number];
  primary: [number, number, number];
  secondary: [number, number, number];
  lift: [number, number, number];
  angle: number;
}

function computeMatteTarget(
  presetId: string,
  theme: ThemeId,
  mode: Exclude<AmbientBackdropMode, 'off'>,
  phase: TimerPhase,
  timerRunning: boolean,
): MattePalette {
  const scene = getActiveSoundScene(presetId);
  const isLight = theme === 'paper';
  const raw = resolveSilkStops(scene, isLight);
  const base = THEME_BASE[theme];

  const baseStrength = mode === 'subtle' ? (isLight ? 0.42 : 0.45) : isLight ? 0.72 : 0.76;
  const runAtten = timerRunning ? 1.0 : 0.94;
  const strength = baseStrength * runAtten;

  const valley = mixRgb(base, raw.valley, isLight ? strength * 0.76 : 0.8);
  const primary = mixRgb(base, raw.primary, strength);
  let secondary = mixRgb(base, raw.secondary, strength);

  if (phase !== 'focus') {
    secondary = mixRgb(secondary, isLight ? BREAK_TINT_LIGHT : BREAK_TINT_DARK, 0.35);
  }

  const lift = mixRgb(primary, raw.crest, timerRunning ? (isLight ? 0.44 : 0.42) : isLight ? 0.3 : 0.26);

  return {
    valley,
    primary,
    secondary,
    lift,
    angle: raw.angle,
  };
}

function lerp3(cur: [number, number, number], dst: [number, number, number], alpha: number) {
  cur[0] += (dst[0] - cur[0]) * alpha;
  cur[1] += (dst[1] - cur[1]) * alpha;
  cur[2] += (dst[2] - cur[2]) * alpha;
}

function renderMatteSilkFrame(
  data: Uint8ClampedArray,
  ruLut: Float32Array,
  rvLut: Float32Array,
  pal: MattePalette,
  seeds: readonly [number, number, number],
  t: number,
) {
  const [vr, vg, vb] = pal.valley;
  const [pr, pg, pb] = pal.primary;
  const [sr, sg, sb] = pal.secondary;
  const [lr, lg, lb] = pal.lift;
  const [p1, p2, p3] = seeds;

  const t1 = t * 0.64 + p1;
  const t2 = -t * 0.48 + p2;
  const t3 = -t * 0.54 + p2;
  const t4 = t * 0.42 + p3;
  const t5 = t * 0.33 + p3;
  const t6 = -t * 0.37 + p1;
  const t7 = -t * 0.28;
  const t8 = t * 0.24;

  for (let i = 0; i < PIXEL_COUNT; i++) {
    const ru = ruLut[i];
    const rv = rvLut[i];

    const qx = Math.sin(ru * 2.35 + t1) + 0.7 * Math.cos(rv * 2.05 + t2);
    const qy = Math.cos(ru * 1.95 + t3) + 0.7 * Math.sin(rv * 2.45 + t4);

    const wx = Math.sin(ru * 2.1 + 1.42 * qx + t5);
    const wy = Math.cos(rv * 2.25 + 1.42 * qy + t6);

    let hueMix = 0.5 + 0.5 * Math.sin(1.25 * qx + 1.1 * wy - ru * 1.6 + t7);
    hueMix = hueMix * hueMix * (3 - 2 * hueMix);

    let waveA = 0.5 + 0.5 * Math.sin(ru * 1.75 + rv * 1.25 + 1.32 * qx + 0.82 * wy + t7);
    const waveB = 0.5 + 0.5 * Math.cos(ru * 1.45 - rv * 1.9 + 1.32 * qy + 0.82 * wx + t8);
    waveA = waveA * waveA * (3 - 2 * waveA);

    let fold = 0.5 + 0.5 * Math.sin(1.48 * qx - 1.36 * qy + 0.98 * wx + 0.52 * wy);
    fold = fold * fold * (3 - 2 * fold);

    const softVelvetShadow = (1 - fold) * (1 - fold) * 0.44;
    const body = (0.24 + 0.76 * (0.56 * waveA + 0.44 * waveB)) * (1 - softVelvetShadow);

    const hr = pr + (sr - pr) * hueMix;
    const hg = pg + (sg - pg) * hueMix;
    const hb = pb + (sb - pb) * hueMix;

    let r = vr + (hr - vr) * body;
    let g = vg + (hg - vg) * body;
    let b = vb + (hb - vb) * body;

    const liftAmt = fold * fold * (0.35 + 0.65 * waveB) * 0.28;
    r += (lr - r) * liftAmt;
    g += (lg - g) * liftAmt;
    b += (lb - b) * liftAmt;

    const d = DITHER[i];
    const idx = i << 2;
    data[idx] = clampByte(r + d);
    data[idx + 1] = clampByte(g + d);
    data[idx + 2] = clampByte(b + d);
    data[idx + 3] = 255;
  }
}

/**
 * 风格一：哑光丝绒流体（二阶域扭曲慢速消光丝绸褶皱）
 */
function SilkBackdrop({
  mode,
  theme,
  activePresetId,
  timerRunning,
  phase,
}: {
  mode: Exclude<AmbientBackdropMode, 'off'>;
  theme: ThemeId;
  activePresetId: string;
  timerRunning: boolean;
  phase: TimerPhase;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scene = getActiveSoundScene(activePresetId);
  const baseSpeed = AMBIENT_TEMPO_SPEED[scene.palette.tempo];
  const speed = timerRunning ? baseSpeed * 0.72 : baseSpeed;
  const seeds = hashSilkSeed(activePresetId);
  const targetPalette = computeMatteTarget(activePresetId, theme, mode, phase, timerRunning);

  const runtimeRef = useRef<{
    target: MattePalette;
    current: MattePalette | null;
    seeds: readonly [number, number, number];
    speed: number;
    phaseTime: number;
    lastNowSec: number | null;
    imageData: ImageData | null;
    ru: Float32Array;
    rv: Float32Array;
    lutAngle: number;
  }>({
    target: targetPalette,
    current: {
      valley: [...targetPalette.valley],
      primary: [...targetPalette.primary],
      secondary: [...targetPalette.secondary],
      lift: [...targetPalette.lift],
      angle: targetPalette.angle,
    },
    seeds,
    speed,
    phaseTime: 1.8,
    lastNowSec: null,
    imageData: null,
    ru: new Float32Array(PIXEL_COUNT),
    rv: new Float32Array(PIXEL_COUNT),
    lutAngle: Number.NaN,
  });

  runtimeRef.current.target = targetPalette;
  runtimeRef.current.seeds = seeds;
  runtimeRef.current.speed = speed;

  const paintStep = (nowSec: number, snapImmediate = false) => {
    const canvas = canvasRef.current;
    const rt = runtimeRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    if (!rt.current || snapImmediate) {
      rt.current = {
        valley: [...rt.target.valley],
        primary: [...rt.target.primary],
        secondary: [...rt.target.secondary],
        lift: [...rt.target.lift],
        angle: rt.target.angle,
      };
    } else {
      const blend = 0.08;
      lerp3(rt.current.valley, rt.target.valley, blend);
      lerp3(rt.current.primary, rt.target.primary, blend);
      lerp3(rt.current.secondary, rt.target.secondary, blend);
      lerp3(rt.current.lift, rt.target.lift, blend);
      rt.current.angle += (rt.target.angle - rt.current.angle) * 0.05;
    }

    if (rt.lastNowSec !== null) {
      const dt = Math.min(0.2, Math.max(0, nowSec - rt.lastNowSec));
      rt.phaseTime += dt * rt.speed;
    }
    rt.lastNowSec = nowSec;

    if (!rt.imageData) {
      rt.imageData = ctx.createImageData(GRID_W, GRID_H);
    }

    if (Math.abs(rt.lutAngle - rt.current.angle) > 0.004 || Number.isNaN(rt.lutAngle)) {
      rt.lutAngle = rt.current.angle;
      const cosT = Math.cos(rt.lutAngle);
      const sinT = Math.sin(rt.lutAngle);
      let k = 0;
      for (let y = 0; y < GRID_H; y++) {
        const ny = (y / (GRID_H - 1) - 0.5) * 0.92;
        for (let x = 0; x < GRID_W; x++) {
          const nx = (x / (GRID_W - 1) - 0.5) * 1.18;
          rt.ru[k] = nx * cosT - ny * sinT;
          rt.rv[k] = nx * sinT + ny * cosT;
          k++;
        }
      }
    }

    renderMatteSilkFrame(rt.imageData.data, rt.ru, rt.rv, rt.current, rt.seeds, rt.phaseTime);
    ctx.putImageData(rt.imageData, 0, 0);
  };

  useLayoutEffect(() => {
    paintStep(performance.now() * 0.001, false);
  }, [mode, theme]);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      paintStep(performance.now() * 0.001, true);
      return;
    }

    let raf: number | null = null;
    let lastMs = 0;
    const loop = (nowMs: number) => {
      raf = window.requestAnimationFrame(loop);
      if (document.hidden) return;
      if (nowMs - lastMs < FRAME_INTERVAL_MS) return;
      lastMs = nowMs;
      paintStep(nowMs * 0.001, false);
    };
    raf = window.requestAnimationFrame(loop);
    return () => {
      if (raf !== null) window.cancelAnimationFrame(raf);
    };
  }, [mode]);

  const isLight = theme === 'paper';

  return (
    <div className="ambient-stage" aria-hidden="true">
      <canvas ref={canvasRef} width={GRID_W} height={GRID_H} className="ambient-silk-canvas" />
      <div
        className="ambient-vignette"
        style={{
          opacity: timerRunning ? (isLight ? 0.34 : 0.52) : isLight ? 0.16 : 0.3,
        }}
      />
    </div>
  );
}

/**
 * 风格二：经典柔雾光晕（3 层有机漂移径向模糊光场）
 */
function GlowBackdrop({
  mode,
  theme,
  activePresetId,
  timerRunning,
  phase,
}: {
  mode: Exclude<AmbientBackdropMode, 'off'>;
  theme: ThemeId;
  activePresetId: string;
  timerRunning: boolean;
  phase: TimerPhase;
}) {
  const scene = getActiveSoundScene(activePresetId);
  const isLight = theme === 'paper';
  const [c1, c2, c3] = isLight ? scene.palette.light : scene.palette.dark;
  const [d1, d2, d3] = GLOW_TEMPO_DURATION[scene.palette.tempo];

  const baseOpacity =
    mode === 'subtle' ? (isLight ? 0.45 : 0.42) : isLight ? 0.85 : 0.78;
  const focusBoost = phase !== 'focus' ? 0.08 : 0;

  return (
    <div
      className="ambient-stage ambient-stage-glow"
      aria-hidden="true"
      style={{ opacity: Math.min(1, baseOpacity + focusBoost) }}
    >
      <div
        className="ambient-blob ambient-drift-a"
        style={{
          background: `radial-gradient(circle, ${c1} 0%, transparent 68%)`,
          animationDuration: timerRunning ? `calc(${d1} * 1.25)` : d1,
        }}
      />
      <div
        className="ambient-blob ambient-drift-b"
        style={{
          background: `radial-gradient(circle, ${c2} 0%, transparent 70%)`,
          animationDuration: timerRunning ? `calc(${d2} * 1.25)` : d2,
        }}
      />
      <div
        className="ambient-blob ambient-drift-c"
        style={{
          background: `radial-gradient(circle, ${c3} 0%, transparent 68%)`,
          animationDuration: timerRunning ? `calc(${d3} * 1.2)` : d3,
        }}
      />
      <div
        className="ambient-blob ambient-drift-break"
        style={{
          background: `radial-gradient(circle, var(--accent-break) 0%, transparent 66%)`,
          opacity: phase !== 'focus' ? (isLight ? 0.22 : 0.18) : 0,
        }}
      />
      <div
        className="ambient-vignette"
        style={{
          opacity: timerRunning ? (isLight ? 0.26 : 0.44) : isLight ? 0.08 : 0.2,
        }}
      />
    </div>
  );
}

/**
 * 风格三：纯色同系慢流（纯 CSS GPU 合成，仅使用 transform 与 opacity，零逐帧像素计算）
 */
function MonoFlowBackdrop({
  mode,
  theme,
  timerRunning,
}: {
  mode: Exclude<AmbientBackdropMode, 'off'>;
  theme: ThemeId;
  activePresetId: string;
  timerRunning: boolean;
  phase: TimerPhase;
}) {
  const isLight = theme === 'paper';

  return (
    <div
      className="ambient-stage ambient-stage-mono"
      data-intensity={mode}
      data-running={timerRunning ? 'true' : 'false'}
      aria-hidden="true"
    >
      <div className="ambient-mono-field" />
      <div
        className="ambient-vignette"
        style={{
          opacity: timerRunning ? (isLight ? 0.22 : 0.38) : isLight ? 0.1 : 0.22,
        }}
      />
    </div>
  );
}

export function AmbientCanvas() {
  const mode = useSettingsStore((state) => state.ambientBackdrop);
  const style = useSettingsStore((state) => state.ambientStyle);
  const theme = useSettingsStore((state) => state.theme);
  const activePresetId = useSoundStore((state) => state.backdropPresetId);
  const sceneTransition = useSoundStore((state) => state.sceneTransition);
  const timerRunning = useFocusStore((state) => state.snapshot.status === 'running');
  const phase = useFocusStore((state) => state.snapshot.phase);

  if (mode === 'off') {
    return null;
  }

  // 专注开始后，统一切换为与声景一致的 iOS 丝绒流动效果（速率放慢、柔和沉浸）
  const activeEngine = timerRunning ? 'silk' : style;
  const Backdrop =
    activeEngine === 'mono-flow'
      ? MonoFlowBackdrop
      : activeEngine === 'glow'
        ? GlowBackdrop
        : SilkBackdrop;
  return (
    <div className="scene-backdrop" data-transition={sceneTransition} data-scene={activePresetId} aria-hidden="true">
      <Backdrop
        key={activeEngine === 'mono-flow' ? 'mono-flow' : activePresetId}
        mode={mode}
        theme={theme}
        activePresetId={activePresetId}
        timerRunning={timerRunning}
        phase={phase}
      />
    </div>
  );
}
