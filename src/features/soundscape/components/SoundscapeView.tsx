import {
  AudioLines,
  CloudLightning,
  CloudRain,
  Coffee,
  Flame,
  Power,
  Radio,
  TrainFront,
  Trees,
  VolumeX,
  Waves,
  Droplets,
  Check,
} from 'lucide-react';
import { useRef, type CSSProperties } from 'react';
import { SOUND_CHANNELS, SOUND_PRESETS } from '@/domain/constants/presets';
import type { AmbientBackdropMode } from '@/domain/models/focus';
import type { SoundChannelId } from '@/domain/models/soundscape';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { Button } from '@/shared/components/Button';
import { GlassCard } from '@/shared/components/GlassCard';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { cn } from '@/shared/utils/cn';

const CHANNEL_ICON: Record<SoundChannelId, typeof CloudRain> = {
  rain: CloudRain,
  thunder: CloudLightning,
  forest: Trees,
  ocean: Waves,
  fireplace: Flame,
  cafe: Coffee,
  train: TrainFront,
  stream: Droplets,
  brownNoise: AudioLines,
  binaural: Radio,
};

const BACKDROP_OPTIONS: Array<{ id: AmbientBackdropMode; label: string }> = [
  { id: 'off', label: '关闭' },
  { id: 'subtle', label: '柔和' },
  { id: 'immersive', label: '沉浸' },
];

function faderStyle(value: number, color = 'var(--accent)'): CSSProperties {
  return {
    ['--fader-pct' as string]: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`,
    ['--fader-color' as string]: color,
  };
}

export function SoundscapeView() {
  const savedChannelLevels = useRef<Partial<Record<SoundChannelId, number>>>({});

  const theme = useSettingsStore((state) => state.theme);
  const ambientBackdrop = useSettingsStore((state) => state.ambientBackdrop);
  const setAmbientBackdrop = useSettingsStore((state) => state.setAmbientBackdrop);

  const enabled = useSoundStore((state) => state.enabled);
  const masterVolume = useSoundStore((state) => state.masterVolume);
  const levels = useSoundStore((state) => state.levels);
  const activePresetId = useSoundStore((state) => state.activePresetId);
  const toggleEnabled = useSoundStore((state) => state.toggleEnabled);
  const setMasterVolume = useSoundStore((state) => state.setMasterVolume);
  const setChannelLevel = useSoundStore((state) => state.setChannelLevel);
  const applyPreset = useSoundStore((state) => state.applyPreset);

  const isLight = theme === 'paper';

  const handleMuteToggle = (channelId: SoundChannelId) => {
    const current = levels[channelId];
    triggerTactile('detent');
    if (current > 0.01) {
      savedChannelLevels.current[channelId] = current;
      setChannelLevel(channelId, 0);
    } else {
      const restore = savedChannelLevels.current[channelId] ?? 0.42;
      setChannelLevel(channelId, restore);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--ink-1)]">
            声景与氛围
          </h1>
          <p className="text-xs text-[var(--ink-3)] mt-1">
            10 轨立体声离线实时合成，切换场景联动模糊动态背景。
          </p>
        </div>

        <Button
          variant={enabled ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => {
            triggerTactile('press');
            void toggleEnabled();
          }}
        >
          <Power className="h-3.5 w-3.5" />
          {enabled ? '输出开' : '开启输出'}
        </Button>
      </div>

      {/* 主输出与动态背景控制栏 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <GlassCard className="lg:col-span-7 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex items-center gap-3.5 shrink-0 min-w-[136px]">
            <div className="h-9 w-9 rounded-lg surface-well flex items-end justify-center gap-[3px] pb-2">
              {[0, 1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={cn(
                    'w-[2.5px] rounded-full transition-colors',
                    enabled ? 'h-4 bg-[var(--accent-break)] animate-level' : 'h-1.5 bg-[var(--ink-3)]/50',
                  )}
                  style={{ animationDelay: `${idx * 0.17}s` }}
                />
              ))}
            </div>
            <div>
              <div className="text-xs font-medium text-[var(--ink-1)]">主输出</div>
              <div className="text-[11px] text-[var(--ink-3)] tabular-nums mt-0.5">
                {enabled ? `${Math.round(masterVolume * 100)}%` : '静音待机'}
              </div>
            </div>
          </div>

          <div className="flex-1 fader-hit-wrap">
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={masterVolume}
              onChange={(event) => setMasterVolume(Number(event.target.value))}
              aria-label="主音量"
              className="tactile-fader"
              style={faderStyle(masterVolume, enabled ? 'var(--accent-break)' : 'var(--ink-3)')}
            />
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-5 p-4 sm:p-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-medium text-[var(--ink-1)]">模糊动态背景</div>
            <div className="text-[11px] text-[var(--ink-3)] mt-0.5">随场景色彩呼吸</div>
          </div>
          <SegmentedControl
            size="sm"
            options={BACKDROP_OPTIONS}
            value={ambientBackdrop}
            onChange={setAmbientBackdrop}
          />
        </GlassCard>
      </div>

      {/* 8 套电影感场景卡片 */}
      <section className="space-y-3">
        <div className="text-[11px] font-medium tracking-wider uppercase text-[var(--ink-3)] px-0.5">
          沉浸场景 · {SOUND_PRESETS.length}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {SOUND_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            const [c1, c2, c3] = isLight ? preset.palette.light : preset.palette.dark;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  triggerTactile('press');
                  void applyPreset(preset.id);
                }}
                className={cn(
                  'group rounded-2xl overflow-hidden border text-left cursor-pointer transition-all duration-200 hover:-translate-y-0.5',
                  active
                    ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]/40 shadow-[0_12px_30px_rgba(0,0,0,0.3)]'
                    : 'border-[var(--hairline)] hover:border-[var(--hairline-strong)]',
                )}
              >
                <div
                  className="h-20 relative overflow-hidden p-3 flex flex-col justify-between"
                  style={{
                    background: `radial-gradient(circle at 22% 24%, ${c1} 0%, transparent 72%), radial-gradient(circle at 82% 78%, ${c3} 0%, transparent 72%), ${c2}`,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono tracking-[0.14em] uppercase text-[var(--ink-1)]/65">
                      {preset.english}
                    </span>
                    {preset.isSilent ? (
                      <VolumeX className="h-3.5 w-3.5 text-[var(--ink-1)]/70" />
                    ) : active ? (
                      <span className="h-4 w-4 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] inline-flex items-center justify-center">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    ) : null}
                  </div>

                  {/* 微缩配方电平柱 */}
                  {!preset.isSilent && (
                    <div className="flex items-end gap-[2.5px] h-4" aria-hidden="true">
                      {SOUND_CHANNELS.map((ch) => {
                        const v = preset.levels[ch.id];
                        return (
                          <span
                            key={ch.id}
                            className="w-[2.5px] rounded-full"
                            style={{
                              height: `${Math.max(18, Math.round(v * 100))}%`,
                              backgroundColor:
                                v > 0.02
                                  ? active
                                    ? 'var(--ink-1)'
                                    : 'rgba(255,255,255,0.65)'
                                  : 'rgba(255,255,255,0.18)',
                            }}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="p-3 bg-[var(--surface-1)]">
                  <div className="text-xs sm:text-sm font-medium text-[var(--ink-1)] truncate">
                    {preset.name}
                  </div>
                  <div className="text-[10px] text-[var(--ink-3)] mt-0.5 truncate">
                    {preset.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 10 轨立体声通道混音 */}
      <section className="space-y-3">
        <div className="text-[11px] font-medium tracking-wider uppercase text-[var(--ink-3)] px-0.5">
          轨道混音 · {SOUND_CHANNELS.length} 轨
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {SOUND_CHANNELS.map((channel) => {
            const Icon = CHANNEL_ICON[channel.id];
            const level = levels[channel.id];
            const isActive = level > 0.01;
            return (
              <GlassCard
                key={channel.id}
                className={cn(
                  'p-4 flex items-center gap-3.5 transition-all',
                  isActive && enabled
                    ? 'border-[var(--accent)]/35'
                    : 'hover:border-[var(--hairline-strong)]',
                )}
              >
                <button
                  type="button"
                  onClick={() => handleMuteToggle(channel.id)}
                  aria-label={isActive ? `静音 ${channel.name}` : `开启 ${channel.name}`}
                  title={isActive ? '点击快速静音' : '点击恢复音量'}
                  className={cn(
                    'h-10 w-10 rounded-lg flex items-center justify-center shrink-0 border cursor-pointer transition-colors',
                    isActive && enabled
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)]/35 text-[var(--accent)]'
                      : isActive
                        ? 'bg-[var(--surface-2)] border-[var(--hairline-strong)] text-[var(--ink-1)]'
                        : 'bg-[var(--surface-well)] border-[var(--hairline)] text-[var(--ink-3)] hover:text-[var(--ink-2)]',
                  )}
                >
                  <Icon className="h-4 w-4" />
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <div className="min-w-0">
                      <span
                        className={cn(
                          'text-xs sm:text-sm font-medium transition-colors',
                          isActive ? 'text-[var(--ink-1)]' : 'text-[var(--ink-3)]',
                        )}
                      >
                        {channel.name}
                      </span>
                      <span className="text-[10px] text-[var(--ink-3)] ml-2 hidden sm:inline">
                        {channel.subtitle}
                      </span>
                    </div>
                    <span className="text-[11px] tabular-nums text-[var(--ink-2)] shrink-0">
                      {Math.round(level * 100)}%
                    </span>
                  </div>
                  <div className="fader-hit-wrap">
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={level}
                      onChange={(event) => setChannelLevel(channel.id, Number(event.target.value))}
                      aria-label={`${channel.name} 音量`}
                      className="tactile-fader"
                      style={faderStyle(level, enabled && isActive ? 'var(--accent)' : 'var(--ink-2)')}
                    />
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      </section>
    </div>
  );
}
