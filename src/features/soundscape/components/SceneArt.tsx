import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { SoundPreset, SoundTempo } from '@/domain/models/soundscape';
import {
  hashSilkSeed,
  resolveSilkStops,
  type SilkStops,
} from '@/features/soundscape/constants/silkPalettes';
import { cn } from '@/shared/utils/cn';

const TEMPO_SPEED: Record<SoundTempo, number> = {
  flicker: 1.28,
  glide: 1.1,
  tide: 0.95,
  slow: 0.8,
};

// 全局单一定时器调度（所有可见卡片共享同一个 30fps RAF，离开页面零开销）
type FrameCallback = (nowSec: number) => void;
const subscribers = new Set<FrameCallback>();
let rafId: number | null = null;
let lastTickMs = 0;
const FRAME_INTERVAL_MS = 32;

function tickLoop(nowMs: number) {
  if (subscribers.size === 0) {
    rafId = null;
    return;
  }
  rafId = window.requestAnimationFrame(tickLoop);
  if (document.hidden) return;
  if (nowMs - lastTickMs < FRAME_INTERVAL_MS) return;
  lastTickMs = nowMs;
  const nowSec = nowMs * 0.001;
  subscribers.forEach((fn) => fn(nowSec));
}

function subscribeTicker(fn: FrameCallback): () => void {
  subscribers.add(fn);
  if (rafId === null && typeof window !== 'undefined') {
    lastTickMs = 0;
    rafId = window.requestAnimationFrame(tickLoop);
  }
  return () => {
    subscribers.delete(fn);
    if (subscribers.size === 0 && rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
}

// 预计算网格尺寸与微抖动噪点表（消除 OLED / IPS 8-bit 渐变色带）
const GRID_W = 72;
const GRID_H = 50;
const PIXEL_COUNT = GRID_W * GRID_H;
const DITHER = new Float32Array(PIXEL_COUNT);
for (let i = 0; i < PIXEL_COUNT; i++) {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  DITHER[i] = (s - Math.floor(s) - 0.5) * 2.2;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

/**
 * 二阶域扭曲（Domain-Warped）丝绸极光流体绘制（声景卡片版：饱满丝缎光泽）
 */
function renderSilkFrame(
  data: Uint8ClampedArray,
  ruLut: Float32Array,
  rvLut: Float32Array,
  stops: SilkStops,
  seeds: readonly [number, number, number],
  t: number,
) {
  const [vr, vg, vb] = stops.valley;
  const [pr, pg, pb] = stops.primary;
  const [sr, sg, sb] = stops.secondary;
  const [cr, cg, cb] = stops.crest;
  const [p1, p2, p3] = seeds;

  const t1 = t * 0.68 + p1;
  const t2 = -t * 0.52 + p2;
  const t3 = -t * 0.58 + p2;
  const t4 = t * 0.46 + p3;
  const t5 = t * 0.36 + p3;
  const t6 = -t * 0.41 + p1;
  const t7 = -t * 0.32;
  const t8 = t * 0.27;

  for (let i = 0; i < PIXEL_COUNT; i++) {
    const ru = ruLut[i];
    const rv = rvLut[i];

    const qx = Math.sin(ru * 2.85 + t1) + 0.72 * Math.cos(rv * 2.45 + t2);
    const qy = Math.cos(ru * 2.35 + t3) + 0.72 * Math.sin(rv * 2.95 + t4);

    const wx = Math.sin(ru * 2.55 + 1.52 * qx + t5);
    const wy = Math.cos(rv * 2.75 + 1.52 * qy + t6);

    let hueMix = 0.5 + 0.5 * Math.sin(1.35 * qx + 1.15 * wy - ru * 1.85 + t7);
    hueMix = hueMix * hueMix * (3 - 2 * hueMix);

    let waveA = 0.5 + 0.5 * Math.sin(ru * 2.05 + rv * 1.45 + 1.42 * qx + 0.88 * wy + t7);
    const waveB = 0.5 + 0.5 * Math.cos(ru * 1.65 - rv * 2.25 + 1.42 * qy + 0.88 * wx + t8);
    waveA = waveA * waveA * (3 - 2 * waveA);

    const foldWave = 0.5 + 0.5 * Math.sin(1.68 * qx - 1.52 * qy + 1.12 * wx + 0.58 * wy);
    const fold2 = foldWave * foldWave;
    const ridge = fold2 * foldWave * (0.42 + 0.58 * waveB);
    const invFold = 1 - foldWave;
    const valleyShadow = invFold * invFold * 0.54;

    const body = (0.22 + 0.78 * (0.58 * waveA + 0.42 * waveB)) * (1 - valleyShadow);

    const hr = pr + (sr - pr) * hueMix;
    const hg = pg + (sg - pg) * hueMix;
    const hb = pb + (sb - pb) * hueMix;

    let r = vr + (hr - vr) * body;
    let g = vg + (hg - vg) * body;
    let b = vb + (hb - vb) * body;

    const crestAmt = ridge * 0.88;
    r += (cr - r) * crestAmt;
    g += (cg - g) * crestAmt;
    b += (cb - b) * crestAmt;

    const d = DITHER[i];
    const idx = i << 2;
    data[idx] = clampByte(r + d);
    data[idx + 1] = clampByte(g + d);
    data[idx + 2] = clampByte(b + d);
    data[idx + 3] = 255;
  }
}

interface SceneArtProps {
  preset: SoundPreset;
  isLight: boolean;
  active?: boolean;
  className?: string;
  children?: ReactNode;
}

export function SceneArt({ preset, isLight, active = false, className, children }: SceneArtProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stops = resolveSilkStops(preset, isLight);
  const seeds = hashSilkSeed(preset.id);
  const speed = TEMPO_SPEED[preset.palette.tempo] * (active ? 1.16 : 1);

  const stateRef = useRef({ stops, seeds, speed });
  stateRef.current = { stops, seeds, speed };

  const buffersRef = useRef<{
    imageData: ImageData | null;
    ru: Float32Array;
    rv: Float32Array;
    angle: number;
  }>({
    imageData: null,
    ru: new Float32Array(PIXEL_COUNT),
    rv: new Float32Array(PIXEL_COUNT),
    angle: Number.NaN,
  });

  const paintAt = (nowSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const { stops: curStops, seeds: curSeeds, speed: curSpeed } = stateRef.current;
    const buf = buffersRef.current;

    if (!buf.imageData) {
      buf.imageData = ctx.createImageData(GRID_W, GRID_H);
    }
    if (buf.angle !== curStops.angle) {
      buf.angle = curStops.angle;
      const cosT = Math.cos(curStops.angle);
      const sinT = Math.sin(curStops.angle);
      let k = 0;
      for (let y = 0; y < GRID_H; y++) {
        const ny = y / (GRID_H - 1) - 0.5;
        for (let x = 0; x < GRID_W; x++) {
          const nx = (x / (GRID_W - 1) - 0.5) * 1.28;
          buf.ru[k] = nx * cosT - ny * sinT;
          buf.rv[k] = nx * sinT + ny * cosT;
          k++;
        }
      }
    }

    renderSilkFrame(buf.imageData.data, buf.ru, buf.rv, curStops, curSeeds, nowSec * curSpeed);
    ctx.putImageData(buf.imageData, 0, 0);
  };

  useLayoutEffect(() => {
    paintAt(performance.now() * 0.001);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset.id, isLight]);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      paintAt(2.4);
      return;
    }
    return subscribeTicker((nowSec) => {
      paintAt(nowSec);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fallbackBg = `rgb(${stops.primary[0]}, ${stops.primary[1]}, ${stops.primary[2]})`;

  return (
    <div
      className={cn('scene-art', active && 'scene-art-active', className)}
      style={{ backgroundColor: fallbackBg }}
    >
      <canvas
        ref={canvasRef}
        width={GRID_W}
        height={GRID_H}
        aria-hidden="true"
        className="scene-silk-canvas"
      />
      <span className="scene-scrim" aria-hidden="true" />
      {children && <div className="relative z-[2] h-full w-full">{children}</div>}
    </div>
  );
}
