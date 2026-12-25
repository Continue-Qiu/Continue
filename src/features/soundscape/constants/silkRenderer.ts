import type { SilkStops } from '@/features/soundscape/constants/silkPalettes';

export const SILK_TEMPO_SPEED = {
  flicker: 1.28,
  glide: 1.1,
  tide: 0.95,
  slow: 0.8,
} as const;

export const SILK_GRID_W = 72;
export const SILK_GRID_H = 50;
export const SILK_PIXEL_COUNT = SILK_GRID_W * SILK_GRID_H;

const DITHER = new Float32Array(SILK_PIXEL_COUNT);
for (let i = 0; i < SILK_PIXEL_COUNT; i++) {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  DITHER[i] = (s - Math.floor(s) - 0.5) * 2.2;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

export function buildSilkLuts(
  angle: number,
  ru: Float32Array,
  rv: Float32Array,
  aspectScale = 1.28,
) {
  const cosT = Math.cos(angle);
  const sinT = Math.sin(angle);
  let k = 0;
  for (let y = 0; y < SILK_GRID_H; y++) {
    const ny = y / (SILK_GRID_H - 1) - 0.5;
    for (let x = 0; x < SILK_GRID_W; x++) {
      const nx = (x / (SILK_GRID_W - 1) - 0.5) * aspectScale;
      ru[k] = nx * cosT - ny * sinT;
      rv[k] = nx * sinT + ny * cosT;
      k++;
    }
  }
}

/**
 * 二阶域扭曲（Domain-Warped）流动渲染器（声景场景卡与专注主页共用，保证画面与流向完全一致）
 */
export function renderSilkFrame(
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

  for (let i = 0; i < SILK_PIXEL_COUNT; i++) {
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
