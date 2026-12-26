import { Check, Download, Trash2 } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { SOUND_PRESETS } from '@/domain/constants/presets';
import { getSceneVideo } from '@/domain/constants/sceneVideos';
import type { AmbientBackdropMode, AmbientSourceId } from '@/domain/models/focus';
import {
  AMBIENT_SPEED_DEFAULT,
  AMBIENT_SPEED_MAX,
  AMBIENT_SPEED_MIN,
  AMBIENT_SPEED_STEP,
  CLOCK_DIGIT_COLORS,
  CLOCK_DIGIT_SCALE_DEFAULT,
  CLOCK_DIGIT_SCALE_MAX,
  CLOCK_DIGIT_SCALE_MIN,
  CLOCK_DIGIT_SCALE_STEP,
  CLOCK_DIGIT_SIZE_PRESETS,
  STANDBY_DIGIT_STYLES,
  resolveClockDigitColor,
  type ClockDigitColorId,
} from '@/features/settings/preferences';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import {
  clearSceneVideoCache,
  formatBytesCompact,
  getVideoCacheSummary,
  prefetchSceneVideo,
  subscribeVideoCache,
  type VideoCacheSummary,
} from '@/infrastructure/media/sceneVideoCache';
import { GlassCard } from '@/shared/components/GlassCard';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { useToastStore } from '@/shared/store/useToastStore';
import { cn } from '@/shared/utils/cn';

const BACKDROP_OPTIONS: Array<{ id: AmbientBackdropMode; label: string }> = [
  { id: 'off', label: '关闭' },
  { id: 'subtle', label: '柔和' },
  { id: 'immersive', label: '沉浸' },
];

const SOURCE_OPTIONS: Array<{ id: AmbientSourceId; label: string }> = [
  { id: 'flow', label: '流动效果' },
  { id: 'video', label: '实景视频' },
];

function formatSpeed(speed: number): string {
  return `${Number(speed.toFixed(2))}×`;
}

export function DisplayPersonalization() {
  const theme = useSettingsStore((state) => state.theme);
  const clockFace = useSettingsStore((state) => state.clockFace);
  const clockDigitScale = useSettingsStore((state) => state.clockDigitScale);
  const clockDigitStyle = useSettingsStore((state) => state.clockDigitStyle);
  const clockDigitColor = useSettingsStore((state) => state.clockDigitColor);
  const clockDigitCustomColor = useSettingsStore((state) => state.clockDigitCustomColor);
  const setClockDigitScale = useSettingsStore((state) => state.setClockDigitScale);
  const setClockDigitStyle = useSettingsStore((state) => state.setClockDigitStyle);
  const setClockDigitColor = useSettingsStore((state) => state.setClockDigitColor);
  const setClockDigitCustomColor = useSettingsStore((state) => state.setClockDigitCustomColor);
  const ambientBackdrop = useSettingsStore((state) => state.ambientBackdrop);
  const ambientSource = useSettingsStore((state) => state.ambientSource);
  const ambientSpeed = useSettingsStore((state) => state.ambientSpeed);
  const setAmbientBackdrop = useSettingsStore((state) => state.setAmbientBackdrop);
  const setAmbientSource = useSettingsStore((state) => state.setAmbientSource);
  const setAmbientSpeed = useSettingsStore((state) => state.setAmbientSpeed);
  const activePresetId = useSoundStore((state) => state.backdropPresetId);
  const pushToast = useToastStore((state) => state.push);
  const [videoCache, setVideoCache] = useState<VideoCacheSummary>({
    cachedIds: [],
    totalBytes: 0,
    mode: 'web',
  });
  const [cachingVideo, setCachingVideo] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void getVideoCacheSummary().then((summary) => {
        if (active) setVideoCache(summary);
      });
    };
    refresh();
    const unsub = subscribeVideoCache(refresh);
    return () => {
      active = false;
      unsub();
    };
  }, [activePresetId, ambientSource]);

  const currentVideoCached = Boolean(
    activePresetId && videoCache.cachedIds.includes(activePresetId),
  );

  const handlePrefetchCurrentVideo = async () => {
    if (!activePresetId || cachingVideo) return;
    triggerTactile('press');
    setCachingVideo(true);
    try {
      const ok = await prefetchSceneVideo(activePresetId);
      pushToast(ok ? `已离线缓存「${currentSceneName}」短片` : '缓存失败，请检查网络连接', ok ? 'success' : 'warning');
    } finally {
      setCachingVideo(false);
    }
  };

  const handleClearVideoCache = async () => {
    triggerTactile('reset');
    const removed = await clearSceneVideoCache();
    pushToast(removed > 0 ? `已清理 ${removed} 段离线视频缓存` : '暂无可清理的视频缓存', 'info');
  };

  const preview = resolveClockDigitColor(clockDigitColor, clockDigitCustomColor, theme);
  const previewColor = preview ?? 'var(--ink-1)';
  const previewMuted = preview ?? 'var(--ink-3)';
  const backdropOff = ambientBackdrop === 'off';
  const currentVideo = getSceneVideo(activePresetId);
  const currentSceneName =
    SOUND_PRESETS.find((item) => item.id === activePresetId)?.name ?? '当前声景';
  const speedRatio = ((ambientSpeed - AMBIENT_SPEED_MIN) / (AMBIENT_SPEED_MAX - AMBIENT_SPEED_MIN)) * 100;
  const speedStyle: CSSProperties = {
    ['--fader-pct' as string]: `${Math.round(speedRatio)}%`,
    ['--fader-color' as string]: 'var(--accent)',
  };
  const digitScaleRatio =
    ((clockDigitScale - CLOCK_DIGIT_SCALE_MIN) / (CLOCK_DIGIT_SCALE_MAX - CLOCK_DIGIT_SCALE_MIN)) * 100;
  const digitScaleStyle: CSSProperties = {
    ['--fader-pct' as string]: `${Math.round(digitScaleRatio)}%`,
    ['--fader-color' as string]: 'var(--accent)',
  };
  const digitScalePercent = Math.round(clockDigitScale * 100);
  const previewScaleClamped = Math.max(0.68, Math.min(1.3, clockDigitScale));

  return (
    <div className="space-y-4">
      <GlassCard className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--hairline)] pb-4">
          <div>
            <h2 id="standby-digits-heading" className="text-sm font-semibold text-[var(--ink-1)]">
              待机巨幕数字
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-3)]">
              支持自定义全部 7 款表盘数字大小，并单独设定待机巨幕字形与色彩；全局字体继续作用于正文与按钮。
            </p>
          </div>
          <span className="rounded-full surface-well px-2.5 py-1 text-[10px] font-medium text-[var(--ink-2)] tabular-nums">
            {digitScalePercent}% · {clockFace === 'standby' ? '当前默认' : '全表盘通用'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.06fr_1fr] lg:items-start">
          {/* 左列：实时缩放预览 + 自定义数字大小滑杆与预设 */}
          <div className="space-y-4">
            <div className="flex min-h-[112px] items-center justify-between gap-4 rounded-[20px] surface-well px-4 py-3.5 overflow-hidden">
              <div className="standby-stage flex items-center" style={{ width: 'auto' }} aria-hidden="true">
                <div
                  className="standby-preview-digits standby-digits transition-[font-size] duration-150"
                  data-digit-style={clockDigitStyle}
                  data-testid="standby-digit-preview"
                  style={{
                    color: previewColor,
                    fontSize: `${Math.round(56 * previewScaleClamped)}px`,
                  }}
                >
                  <span>25</span>
                  <span className="mx-[0.035em] opacity-50" style={{ color: previewMuted }}>:</span>
                  <span>00</span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-medium text-[var(--ink-1)]">实时预览</div>
                <div className="mt-1 text-[11px] text-[var(--ink-3)] tabular-nums">
                  {digitScalePercent}% · {STANDBY_DIGIT_STYLES.find((item) => item.id === clockDigitStyle)?.label}
                </div>
                <div className="mt-0.5 text-[10px] text-[var(--ink-3)]">
                  {CLOCK_DIGIT_COLORS.find((item) => item.id === clockDigitColor)?.label ?? preview ?? '自定义'}
                </div>
              </div>
            </div>

            <div className="rounded-[20px] surface-well px-4 py-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="clock-digit-size" className="text-xs font-medium text-[var(--ink-1)]">
                  数字大小
                </label>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums text-xs font-semibold text-[var(--ink-1)]">
                    {digitScalePercent}%
                  </span>
                  {Math.abs(clockDigitScale - CLOCK_DIGIT_SCALE_DEFAULT) >= 0.01 && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerTactile('detent');
                        setClockDigitScale(CLOCK_DIGIT_SCALE_DEFAULT);
                      }}
                      className="rounded-full surface-panel px-2 py-0.5 text-[10px] font-medium text-[var(--ink-2)] hover:text-[var(--ink-1)] cursor-pointer transition-colors"
                    >
                      恢复标准
                    </button>
                  )}
                </div>
              </div>

              <div className="fader-hit-wrap">
                <input
                  id="clock-digit-size"
                  type="range"
                  min={CLOCK_DIGIT_SCALE_MIN}
                  max={CLOCK_DIGIT_SCALE_MAX}
                  step={CLOCK_DIGIT_SCALE_STEP}
                  value={clockDigitScale}
                  aria-valuetext={`数字大小 ${digitScalePercent}%`}
                  onChange={(event) => setClockDigitScale(Number(event.target.value))}
                  className="tactile-fader"
                  style={digitScaleStyle}
                />
              </div>

              <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="数字大小快捷预设">
                {CLOCK_DIGIT_SIZE_PRESETS.map((preset) => {
                  const selected = Math.abs(clockDigitScale - preset.scale) < 0.015;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        triggerTactile('detent');
                        setClockDigitScale(preset.scale);
                      }}
                      className={cn(
                        'h-7 rounded-full text-[11px] font-medium cursor-pointer transition-all active:scale-95',
                        selected
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'surface-panel text-[var(--ink-2)] hover:text-[var(--ink-1)]',
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 右列：数字样式与数字颜色 */}
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-medium tracking-wider text-[var(--ink-3)]">数字样式</div>
              <div role="group" aria-label="待机巨幕数字样式" className="mt-2 grid grid-cols-2 gap-2">
                {STANDBY_DIGIT_STYLES.map((item) => {
                  const active = clockDigitStyle === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        triggerTactile('detent');
                        setClockDigitStyle(item.id);
                      }}
                      className={cn(
                        'standby-stage group rounded-2xl surface-well px-3 py-2.5 text-left cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.97]',
                        active && 'ring-1 ring-[var(--accent)]',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="standby-digits block text-[23px] leading-none"
                        data-digit-style={item.id}
                        style={{ color: previewColor }}
                      >
                        25:00
                      </span>
                      <span className="mt-1.5 flex items-center justify-between gap-1">
                        <span className="text-xs font-medium text-[var(--ink-1)]">{item.label}</span>
                        {active && <Check aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent)]" />}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-[var(--ink-3)]">{item.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium tracking-wider text-[var(--ink-3)]">数字颜色</div>
              <div role="group" aria-label="待机巨幕数字颜色" className="mt-2 flex flex-wrap items-center gap-2">
                {CLOCK_DIGIT_COLORS.map((item) => {
                  const active = clockDigitColor === item.id;
                  const swatch =
                    item.id === 'theme'
                      ? 'var(--ink-1)'
                      : resolveClockDigitColor(item.id as ClockDigitColorId, clockDigitCustomColor, theme) ??
                        'var(--ink-1)';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={item.label}
                      aria-label={`数字颜色：${item.label}`}
                      aria-pressed={active}
                      onClick={() => {
                        triggerTactile('detent');
                        setClockDigitColor(item.id);
                      }}
                      className={cn(
                        'h-8 w-8 rounded-full border border-white/20 cursor-pointer transition-all active:scale-90',
                        active && 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface-1)]',
                      )}
                      style={{ backgroundColor: swatch }}
                    >
                      {active && <Check aria-hidden="true" className="m-auto h-4 w-4 text-white mix-blend-difference" />}
                    </button>
                  );
                })}
                <label
                  className={cn(
                    'inline-flex h-8 cursor-pointer items-center gap-2 rounded-full surface-well px-2.5 text-[11px] font-medium text-[var(--ink-2)] transition-all hover:text-[var(--ink-1)] focus-within:ring-2 focus-within:ring-[var(--accent)]',
                    clockDigitColor === 'custom' && 'ring-2 ring-[var(--accent)]',
                  )}
                >
                  <input
                    type="color"
                    aria-label="自定义数字颜色"
                    value={clockDigitCustomColor}
                    onChange={(event) => {
                      triggerTactile('detent');
                      setClockDigitCustomColor(event.currentTarget.value);
                    }}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 rounded-full border border-white/25"
                    style={{ background: clockDigitCustomColor }}
                  />
                  自定义
                  {clockDigitColor === 'custom' && (
                    <span className="font-mono text-[10px] uppercase text-[var(--ink-3)]">
                      {clockDigitCustomColor}
                    </span>
                  )}
                </label>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-[var(--ink-3)]">
                预设颜色随墨石、松烟或素纸自动适配明暗；自定义色值按原样显示。
              </p>
            </div>
          </div>
        </div>
      </GlassCard>

      <GlassCard className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="ambient-flow-heading" className="text-sm font-semibold text-[var(--ink-1)]">
              动态背景与流速
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-3)]">
              背景来源、浓度与速度都在这里统一控制。可自由切换为声景流光，或随当前声景更换真实场景短片；专注运行时保持所选来源。
            </p>
          </div>
          <span className="rounded-full surface-well px-2.5 py-1 text-[10px] font-medium text-[var(--ink-2)]">
            {backdropOff
              ? '已关闭'
              : ambientSource === 'video' && currentVideo
                ? `实景视频 · ${currentSceneName}`
                : `沉浸流光 · ${ambientBackdrop === 'subtle' ? '柔和' : '沉浸'}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] pt-3.5">
          <div className="min-w-0">
            <div className="text-xs font-medium text-[var(--ink-1)]">背景来源</div>
            <div className="mt-0.5 text-[11px] leading-relaxed text-[var(--ink-3)]">
              {ambientSource === 'video' && currentVideo
                ? `当前片段：${currentVideo.title}（约 ${currentVideo.sizeHintMb} MB · 按需离线缓存）`
                : '默认与当前沉浸场景保持完全一致的流动效果'}
            </div>
          </div>
          <SegmentedControl<AmbientSourceId>
            size="sm"
            options={SOURCE_OPTIONS}
            value={ambientSource}
            onChange={setAmbientSource}
            disabled={backdropOff}
          />
        </div>

        {!backdropOff && ambientSource === 'video' && currentVideo && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl surface-well px-3.5 py-2.5 text-[11px]">
            <div className="text-[var(--ink-2)]">
              <span className="font-medium text-[var(--ink-1)]">
                {currentVideoCached ? '当前短片已离线缓存' : '按需远端缓存'}
              </span>
              <span className="ml-2 text-[var(--ink-3)] tabular-nums">
                已缓存 {videoCache.cachedIds.length} 段 · {formatBytesCompact(videoCache.totalBytes)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {!currentVideoCached && (
                <button
                  type="button"
                  disabled={cachingVideo}
                  onClick={() => void handlePrefetchCurrentVideo()}
                  className="inline-flex items-center gap-1.5 rounded-full surface-panel px-2.5 py-1 text-[11px] font-medium text-[var(--ink-1)] hover:brightness-110 disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  {cachingVideo ? '缓存中…' : '离线缓存'}
                </button>
              )}
              {videoCache.cachedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleClearVideoCache()}
                  className="inline-flex items-center gap-1 rounded-full surface-panel px-2.5 py-1 text-[11px] font-medium text-[var(--ink-3)] hover:text-[var(--danger)] cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  清理缓存
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] pt-3.5">
          <div>
            <div className="text-xs font-medium text-[var(--ink-1)]">背景浓度</div>
            <div className="mt-0.5 text-[11px] text-[var(--ink-3)]">关闭后仍可更换声景与数字颜色</div>
          </div>
          <SegmentedControl<AmbientBackdropMode>
            size="sm"
            options={BACKDROP_OPTIONS}
            value={ambientBackdrop}
            onChange={setAmbientBackdrop}
          />
        </div>

        <div className="rounded-2xl surface-well px-4 py-3.5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="ambient-flow-speed" className="text-xs font-medium text-[var(--ink-1)]">
              背景流速
            </label>
            <span className="tabular-nums text-xs font-semibold text-[var(--ink-1)]">
              {formatSpeed(ambientSpeed)}
            </span>
          </div>
          <div className="mt-2 fader-hit-wrap">
            <input
              id="ambient-flow-speed"
              type="range"
              min={AMBIENT_SPEED_MIN}
              max={AMBIENT_SPEED_MAX}
              step={AMBIENT_SPEED_STEP}
              value={ambientSpeed}
              disabled={backdropOff}
              aria-valuetext={`${formatSpeed(ambientSpeed)} 背景流速`}
              onChange={(event) => setAmbientSpeed(Number(event.target.value))}
              className="tactile-fader disabled:cursor-not-allowed disabled:opacity-40"
              style={speedStyle}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-[var(--ink-3)]">
            <span>缓慢 {formatSpeed(AMBIENT_SPEED_MIN)}</span>
            <button
              type="button"
              disabled={backdropOff}
              onClick={() => {
                triggerTactile('detent');
                setAmbientSpeed(AMBIENT_SPEED_DEFAULT);
              }}
              className="rounded-full px-2 py-0.5 font-medium text-[var(--ink-2)] transition-colors hover:bg-white/8 hover:text-[var(--ink-1)] disabled:opacity-40 cursor-pointer"
            >
              标准 {formatSpeed(AMBIENT_SPEED_DEFAULT)}
            </button>
            <span>迅捷 {formatSpeed(AMBIENT_SPEED_MAX)}</span>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-[var(--ink-3)]">
            流速同时作用于流动动画和实景视频播放速度；标准 1.0× 已采用更清晰的新流动幅度。
          </p>
        </div>
      </GlassCard>
    </div>
  );
}
