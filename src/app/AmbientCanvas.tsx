import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getSceneVideo } from '@/domain/constants/sceneVideos';
import type {
  AmbientBackdropMode,
  ThemeId,
  TimerPhase,
} from '@/domain/models/focus';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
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
import { getActiveSoundScene, useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { resolvePlayableSceneVideo } from '@/infrastructure/media/sceneVideoCache';
import { detectRuntimePlatform } from '@/platform/detector';

const FRAME_INTERVAL_MS = 32;

/**
 * 场景流动背景（与「声景 → 沉浸场景」使用同一套域扭曲流动算法与调色板）
 */
function SceneFlowBackdrop({
  mode,
  theme,
  activePresetId,
  ambientSpeed,
  timerRunning,
}: {
  mode: Exclude<AmbientBackdropMode, 'off'>;
  theme: ThemeId;
  activePresetId: string;
  ambientSpeed: number;
  timerRunning: boolean;
  phase: TimerPhase;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const scene = getActiveSoundScene(activePresetId);
  const isLight = theme === 'paper';
  const stops = resolveSilkStops(scene, isLight);
  const seeds = hashSilkSeed(scene.id);
  const baseSpeed = SILK_TEMPO_SPEED[scene.palette.tempo] * ambientSpeed;
  const speed = timerRunning ? baseSpeed * 0.72 : baseSpeed * 0.88;

  const stateRef = useRef({ stops, seeds, speed, phaseTime: 2.2, lastSec: null as number | null });
  stateRef.current.stops = stops;
  stateRef.current.seeds = seeds;
  stateRef.current.speed = speed;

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

  const paintStep = (nowSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!ctxRef.current) {
      ctxRef.current = canvas.getContext('2d', { alpha: false });
    }
    const ctx = ctxRef.current;
    if (!ctx) return;

    const st = stateRef.current;
    const buf = buffersRef.current;
    if (st.lastSec !== null) {
      const dt = Math.min(0.15, Math.max(0, nowSec - st.lastSec));
      st.phaseTime += dt * st.speed;
    }
    st.lastSec = nowSec;

    if (!buf.imageData) {
      buf.imageData = ctx.createImageData(SILK_GRID_W, SILK_GRID_H);
    }
    if (buf.angle !== st.stops.angle) {
      buf.angle = st.stops.angle;
      buildSilkLuts(st.stops.angle, buf.ru, buf.rv, 1.24);
    }

    renderSilkFrame(buf.imageData.data, buf.ru, buf.rv, st.stops, st.seeds, st.phaseTime);
    ctx.putImageData(buf.imageData, 0, 0);
  };

  useLayoutEffect(() => {
    paintStep(performance.now() * 0.001);
  }, [activePresetId, theme, mode]);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      paintStep(performance.now() * 0.001);
      return;
    }

    let raf: number | null = null;
    let lastMs = 0;
    const loop = (nowMs: number) => {
      raf = window.requestAnimationFrame(loop);
      if (document.hidden) return;
      if (nowMs - lastMs < FRAME_INTERVAL_MS) return;
      lastMs = nowMs;
      paintStep(nowMs * 0.001);
    };
    raf = window.requestAnimationFrame(loop);
    return () => {
      if (raf !== null) window.cancelAnimationFrame(raf);
    };
  }, [activePresetId]);

  const stageOpacity = mode === 'subtle' ? (isLight ? 0.56 : 0.52) : 1;
  const fallbackBg = `rgb(${stops.primary[0]}, ${stops.primary[1]}, ${stops.primary[2]})`;

  return (
    <div
      className="ambient-stage"
      data-flow-speed={ambientSpeed}
      style={{ backgroundColor: fallbackBg, opacity: stageOpacity }}
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        width={SILK_GRID_W}
        height={SILK_GRID_H}
        className="ambient-silk-canvas"
      />
      <div
        className="ambient-vignette"
        style={{
          opacity: timerRunning ? (isLight ? 0.24 : 0.36) : isLight ? 0.12 : 0.2,
        }}
      />
    </div>
  );
}

/**
 * 真实场景短片：每个声景对应一段本地静音视频，海报图先呈现首帧。
 */
function VideoBackdrop({
  mode,
  theme,
  activePresetId,
  ambientSpeed,
  timerRunning,
}: {
  mode: Exclude<AmbientBackdropMode, 'off'>;
  theme: ThemeId;
  activePresetId: string;
  ambientSpeed: number;
  timerRunning: boolean;
  phase: TimerPhase;
}) {
  const asset = getSceneVideo(activePresetId);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const isNative = detectRuntimePlatform() === 'capacitor';
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() =>
    !isNative && asset ? asset.src : null,
  );
  const isLight = theme === 'paper';
  const veil = mode === 'subtle' ? (isLight ? 0.7 : 0.54) : isLight ? 0.5 : 0.26;
  const runningExtra = timerRunning ? 0.05 : 0;
  const alpha = veil + runningExtra;
  const tint = isLight ? `rgba(248, 244, 235, ${alpha})` : `rgba(9, 10, 12, ${alpha})`;
  const edge = isLight
    ? `rgba(248, 244, 235, ${Math.min(0.82, alpha + 0.12)})`
    : `rgba(5, 6, 8, ${Math.min(0.86, alpha + 0.16)})`;

  useEffect(() => {
    if (!asset) {
      setResolvedSrc(null);
      return;
    }
    if (!isNative) {
      setResolvedSrc(asset.src);
      return;
    }
    let cancelled = false;
    setResolvedSrc(null);
    void resolvePlayableSceneVideo(activePresetId).then((playable) => {
      if (!cancelled && playable) {
        setResolvedSrc(playable);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activePresetId, asset, isNative]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !asset || !resolvedSrc) return;
    video.muted = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      video.pause();
      return;
    }
    video.defaultPlaybackRate = ambientSpeed;
    video.playbackRate = ambientSpeed;
    const play = () => {
      video.playbackRate = ambientSpeed;
      void video.play().catch(() => {});
    };
    if (video.readyState >= 2) play();
    else video.addEventListener('loadeddata', play, { once: true });
    return () => video.removeEventListener('loadeddata', play);
  }, [ambientSpeed, asset, resolvedSrc]);

  if (!asset) return null;

  return (
    <div
      className="ambient-stage ambient-stage-video"
      data-intensity={mode}
      data-flow-speed={ambientSpeed}
      data-video-scene={activePresetId}
      aria-hidden="true"
    >
      {resolvedSrc ? (
        <video
          ref={videoRef}
          className="ambient-video"
          src={resolvedSrc}
          poster={asset.poster}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          tabIndex={-1}
        />
      ) : (
        <img
          src={asset.poster}
          alt=""
          className="ambient-video"
          draggable={false}
        />
      )}
      <div
        className="ambient-video-grade"
        style={{
          background: `linear-gradient(180deg, ${tint} 0%, ${tint} 45%, ${edge} 100%), radial-gradient(circle at 50% 42%, transparent 0%, ${edge} 100%)`,
        }}
      />
    </div>
  );
}

export function AmbientCanvas() {
  const mode = useSettingsStore((state) => state.ambientBackdrop);
  const source = useSettingsStore((state) => state.ambientSource);
  const ambientSpeed = useSettingsStore((state) => state.ambientSpeed);
  const theme = useSettingsStore((state) => state.theme);
  const activePresetId = useSoundStore((state) => state.backdropPresetId);
  const sceneTransition = useSoundStore((state) => state.sceneTransition);
  const timerRunning = useFocusStore((state) => state.snapshot.status === 'running');
  const phase = useFocusStore((state) => state.snapshot.phase);

  if (mode === 'off') {
    return null;
  }

  const useVideo = source === 'video' && Boolean(getSceneVideo(activePresetId));

  return (
    <div
      className="scene-backdrop"
      data-transition={sceneTransition}
      data-scene={activePresetId}
      data-source={useVideo ? 'video' : 'flow'}
      aria-hidden="true"
    >
      {useVideo ? (
        <VideoBackdrop
          key={`video-${activePresetId}`}
          mode={mode}
          theme={theme}
          activePresetId={activePresetId}
          ambientSpeed={ambientSpeed}
          timerRunning={timerRunning}
          phase={phase}
        />
      ) : (
        <SceneFlowBackdrop
          key={`flow-${activePresetId}`}
          mode={mode}
          theme={theme}
          activePresetId={activePresetId}
          ambientSpeed={ambientSpeed}
          timerRunning={timerRunning}
          phase={phase}
        />
      )}
    </div>
  );
}
