import { useEffect, useRef, type CSSProperties } from 'react';
import { getSceneVideo } from '@/domain/constants/sceneVideos';
import type {
  AmbientBackdropMode,
  ThemeId,
  TimerPhase,
} from '@/domain/models/focus';
import type { SoundTempo } from '@/domain/models/soundscape';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { getActiveSoundScene, useSoundStore } from '@/features/soundscape/store/useSoundStore';

/**
 * 光晕引擎的节奏基准（秒）。相较旧版明显加快，让呼吸与漂移在默认 1.0× 下清晰可见。
 */
const GLOW_TEMPO_DURATION: Record<SoundTempo, [string, string, string]> = {
  slow: ['18s', '23s', '16s'],
  tide: ['15s', '20s', '14s'],
  glide: ['13s', '17s', '12s'],
  flicker: ['10s', '13s', '9s'],
};

/** 纯色流的三层基础周期（秒），同样在默认 1.0× 下即可辨认出流动方向。 */
const MONO_FLOW_BASE_SECONDS = [13, 18, 15] as const;

function scaledDuration(base: string, factor: number, ambientSpeed: number): string {
  return `${((Number.parseFloat(base) * factor) / ambientSpeed).toFixed(2)}s`;
}

/**
 * 风格一：柔雾光晕（三层有机漂移径向光场）。
 * 幅度、亮度与基准速度均已加强；用户流速设置继续作为统一倍率。
 */
function GlowBackdrop({
  mode,
  theme,
  activePresetId,
  ambientSpeed,
  timerRunning,
  phase,
}: {
  mode: Exclude<AmbientBackdropMode, 'off'>;
  theme: ThemeId;
  activePresetId: string;
  ambientSpeed: number;
  timerRunning: boolean;
  phase: TimerPhase;
}) {
  const scene = getActiveSoundScene(activePresetId);
  const isLight = theme === 'paper';
  const [c1, c2, c3] = isLight ? scene.palette.light : scene.palette.dark;
  const [d1, d2, d3] = GLOW_TEMPO_DURATION[scene.palette.tempo];
  const runningFactor = timerRunning ? 1.12 : 1;

  const baseOpacity =
    mode === 'subtle' ? (isLight ? 0.6 : 0.58) : isLight ? 0.94 : 0.92;
  const focusBoost = phase !== 'focus' ? 0.04 : 0;

  return (
    <div
      className="ambient-stage ambient-stage-glow"
      data-flow-speed={ambientSpeed}
      aria-hidden="true"
      style={{ opacity: Math.min(1, baseOpacity + focusBoost) }}
    >
      <div
        className="ambient-blob ambient-drift-a"
        style={{
          background: `radial-gradient(circle, ${c1} 0%, transparent 68%)`,
          animationDuration: scaledDuration(d1, runningFactor, ambientSpeed),
        }}
      />
      <div
        className="ambient-blob ambient-drift-b"
        style={{
          background: `radial-gradient(circle, ${c2} 0%, transparent 70%)`,
          animationDuration: scaledDuration(d2, runningFactor, ambientSpeed),
        }}
      />
      <div
        className="ambient-blob ambient-drift-c"
        style={{
          background: `radial-gradient(circle, ${c3} 0%, transparent 68%)`,
          animationDuration: scaledDuration(d3, runningFactor, ambientSpeed),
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
          opacity: timerRunning ? (isLight ? 0.26 : 0.4) : isLight ? 0.08 : 0.16,
        }}
      />
    </div>
  );
}

/**
 * 风格二：纯色同系流动（纯 CSS GPU 合成，仅使用 transform 与 opacity）。
 */
function MonoFlowBackdrop({
  mode,
  theme,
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
  const isLight = theme === 'paper';
  const [a, b, c] = MONO_FLOW_BASE_SECONDS;
  const style: CSSProperties = {
    ['--mono-duration-a' as string]: `${(a / ambientSpeed).toFixed(2)}s`,
    ['--mono-duration-b' as string]: `${(b / ambientSpeed).toFixed(2)}s`,
    ['--mono-duration-c' as string]: `${(c / ambientSpeed).toFixed(2)}s`,
  };

  return (
    <div
      className="ambient-stage ambient-stage-mono"
      data-intensity={mode}
      data-running={timerRunning ? 'true' : 'false'}
      data-flow-speed={ambientSpeed}
      style={style}
      aria-hidden="true"
    >
      <div className="ambient-mono-field" />
      <div
        className="ambient-vignette"
        style={{
          opacity: timerRunning ? (isLight ? 0.2 : 0.34) : isLight ? 0.08 : 0.18,
        }}
      />
    </div>
  );
}

/**
 * 风格三：真实场景短片。每个声景对应一段本地静音视频，海报图先呈现首帧。
 * 流速倍率同时映射到 playbackRate，切换声景时由外层过渡先淡出再显现。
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
  const isLight = theme === 'paper';
  const veil = mode === 'subtle' ? (isLight ? 0.7 : 0.54) : isLight ? 0.5 : 0.26;
  const runningExtra = timerRunning ? 0.05 : 0;
  const alpha = veil + runningExtra;
  const tint = isLight ? `rgba(248, 244, 235, ${alpha})` : `rgba(9, 10, 12, ${alpha})`;
  const edge = isLight
    ? `rgba(248, 244, 235, ${Math.min(0.82, alpha + 0.12)})`
    : `rgba(5, 6, 8, ${Math.min(0.86, alpha + 0.16)})`;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !asset) return;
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
  }, [ambientSpeed, asset]);

  if (!asset) return null;

  return (
    <div
      className="ambient-stage ambient-stage-video"
      data-intensity={mode}
      data-flow-speed={ambientSpeed}
      data-video-scene={activePresetId}
      aria-hidden="true"
    >
      <video
        ref={videoRef}
        className="ambient-video"
        src={asset.src}
        poster={asset.poster}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        tabIndex={-1}
      />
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
  const style = useSettingsStore((state) => state.ambientStyle);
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
  const activeEngine = useVideo ? 'video' : style;

  return (
    <div
      className="scene-backdrop"
      data-transition={sceneTransition}
      data-scene={activePresetId}
      data-source={useVideo ? 'video' : 'flow'}
      aria-hidden="true"
    >
      {activeEngine === 'video' ? (
        <VideoBackdrop
          key={`video-${activePresetId}`}
          mode={mode}
          theme={theme}
          activePresetId={activePresetId}
          ambientSpeed={ambientSpeed}
          timerRunning={timerRunning}
          phase={phase}
        />
      ) : activeEngine === 'glow' ? (
        <GlowBackdrop
          key={`glow-${activePresetId}`}
          mode={mode}
          theme={theme}
          activePresetId={activePresetId}
          ambientSpeed={ambientSpeed}
          timerRunning={timerRunning}
          phase={phase}
        />
      ) : (
        <MonoFlowBackdrop
          key={`mono-${activePresetId}`}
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
