import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { SoundPreset } from '@/domain/models/soundscape';
import {
  hashSilkSeed,
  resolveSilkStops,
} from '@/features/soundscape/constants/silkPalettes';
import {
  SILK_GRID_H,
  SILK_GRID_W,
  SILK_PIXEL_COUNT,
  SILK_TEMPO_SPEED,
  buildSilkLuts,
  renderSilkFrame,
} from '@/features/soundscape/constants/silkRenderer';
import { cn } from '@/shared/utils/cn';

type FrameCallback = (nowSec: number) => void;
const subscribers = new Set<FrameCallback>();
let rafId: number | null = null;
let lastTickMs = 0;
const FRAME_INTERVAL_MS = 46;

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

interface SceneArtProps {
  preset: SoundPreset;
  isLight: boolean;
  active?: boolean;
  className?: string;
  children?: ReactNode;
}

export function SceneArt({ preset, isLight, active = false, className, children }: SceneArtProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const visibleRef = useRef(true);
  const stops = resolveSilkStops(preset, isLight);
  const seeds = hashSilkSeed(preset.id);
  const speed = SILK_TEMPO_SPEED[preset.palette.tempo] * (active ? 1.16 : 1);

  const stateRef = useRef({ stops, seeds, speed });
  stateRef.current = { stops, seeds, speed };

  const buffersRef = useRef<{
    imageData: ImageData | null;
    ru: Float32Array;
    rv: Float32Array;
    angle: number;
  }>({
    imageData: null,
    ru: new Float32Array(SILK_PIXEL_COUNT),
    rv: new Float32Array(SILK_PIXEL_COUNT),
    angle: Number.NaN,
  });

  const paintAt = (nowSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!ctxRef.current) {
      ctxRef.current = canvas.getContext('2d', { alpha: false });
    }
    const ctx = ctxRef.current;
    if (!ctx) return;

    const { stops: curStops, seeds: curSeeds, speed: curSpeed } = stateRef.current;
    const buf = buffersRef.current;

    if (!buf.imageData) {
      buf.imageData = ctx.createImageData(SILK_GRID_W, SILK_GRID_H);
    }
    if (buf.angle !== curStops.angle) {
      buf.angle = curStops.angle;
      buildSilkLuts(curStops.angle, buf.ru, buf.rv, 1.28);
    }

    renderSilkFrame(buf.imageData.data, buf.ru, buf.rv, curStops, curSeeds, nowSec * curSpeed);
    ctx.putImageData(buf.imageData, 0, 0);
  };

  useLayoutEffect(() => {
    paintAt(performance.now() * 0.001);
  }, [preset.id, isLight]);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      paintAt(2.4);
      return;
    }

    let observer: IntersectionObserver | null = null;
    const node = containerRef.current;
    if (node && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          visibleRef.current = entries.some((entry) => entry.isIntersecting);
        },
        { rootMargin: '80px' },
      );
      observer.observe(node);
    }

    const unsub = subscribeTicker((nowSec) => {
      if (!visibleRef.current) return;
      paintAt(nowSec);
    });
    return () => {
      observer?.disconnect();
      unsub();
    };
  }, []);

  const fallbackBg = `rgb(${stops.primary[0]}, ${stops.primary[1]}, ${stops.primary[2]})`;

  return (
    <div
      ref={containerRef}
      className={cn('scene-art', active && 'scene-art-active', className)}
      style={{ backgroundColor: fallbackBg }}
    >
      <canvas
        ref={canvasRef}
        width={SILK_GRID_W}
        height={SILK_GRID_H}
        aria-hidden="true"
        className="scene-silk-canvas"
      />
      <span className="scene-scrim" aria-hidden="true" />
      {children && <div className="relative z-[2] h-full w-full">{children}</div>}
    </div>
  );
}
