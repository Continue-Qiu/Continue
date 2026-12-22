import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import {
  getActiveSoundScene,
  useSoundStore,
} from '@/features/soundscape/store/useSoundStore';

const TEMPO_DURATION: Record<'slow' | 'tide' | 'glide' | 'flicker', [string, string, string]> = {
  slow: ['34s', '42s', '29s'],
  tide: ['26s', '32s', '22s'],
  glide: ['22s', '28s', '19s'],
  flicker: ['18s', '24s', '15s'],
};

/**
 * 全屏有机模糊动态背景（GPU 合成层）
 * - 固定铺满 inset: 0，彻底穿透 Android 15 透明状态栏与底部导航栏
 * - 色彩温度与运动节奏实时联动当前声景场景与深浅材质主题
 * - 专注运行态柔和压暗外围并放缓呼吸，将注意力自然凝聚在钟表中心
 */
export function AmbientCanvas() {
  const mode = useSettingsStore((state) => state.ambientBackdrop);
  const theme = useSettingsStore((state) => state.theme);
  const activePresetId = useSoundStore((state) => state.activePresetId);
  const timerRunning = useFocusStore((state) => state.snapshot.status === 'running');
  const phase = useFocusStore((state) => state.snapshot.phase);

  if (mode === 'off') {
    return null;
  }

  const scene = getActiveSoundScene(activePresetId);
  const isLight = theme === 'paper';
  const [c1, c2, c3] = isLight ? scene.palette.light : scene.palette.dark;
  const [d1, d2, d3] = TEMPO_DURATION[scene.palette.tempo];

  // 强度系数：subtle 更克制内敛，immersive 电影感氛围更饱满
  const baseOpacity =
    mode === 'subtle'
      ? isLight
        ? 0.45
        : 0.42
      : isLight
        ? 0.85
        : 0.78;

  const focusBoost = phase !== 'focus' ? 0.08 : 0;

  return (
    <div
      className="ambient-stage"
      aria-hidden="true"
      style={{
        opacity: Math.min(1, baseOpacity + focusBoost),
      }}
    >
      {/* 柔和径向光场 1 — 左上主导色 */}
      <div
        className="ambient-blob ambient-drift-a"
        style={{
          background: `radial-gradient(circle, ${c1} 0%, transparent 68%)`,
          animationDuration: timerRunning ? `calc(${d1} * 1.25)` : d1,
        }}
      />

      {/* 柔和径向光场 2 — 右下呼应色 */}
      <div
        className="ambient-blob ambient-drift-b"
        style={{
          background: `radial-gradient(circle, ${c2} 0%, transparent 70%)`,
          animationDuration: timerRunning ? `calc(${d2} * 1.25)` : d2,
        }}
      />

      {/* 柔和径向光场 3 — 游走高光过渡色 */}
      <div
        className="ambient-blob ambient-drift-c"
        style={{
          background: `radial-gradient(circle, ${c3} 0%, transparent 68%)`,
          animationDuration: timerRunning ? `calc(${d3} * 1.2)` : d3,
        }}
      />

      {/* 休息阶段柔缓融入一缕苔藓绿暖意 */}
      <div
        className="ambient-blob ambient-drift-break"
        style={{
          background: `radial-gradient(circle, var(--accent-break) 0%, transparent 66%)`,
          opacity: phase !== 'focus' ? (isLight ? 0.22 : 0.18) : 0,
        }}
      />

      {/* 专注运行态轻暗角聚光，使视觉中心沉稳清晰 */}
      <div
        className="ambient-vignette"
        style={{
          opacity: timerRunning ? (isLight ? 0.26 : 0.44) : isLight ? 0.08 : 0.2,
        }}
      />
    </div>
  );
}
