import {
  AudioLines,
  CloudRain,
  Flame,
  Power,
  Radio,
  Waves,
  Wind,
} from 'lucide-react';
import { useRef, type CSSProperties } from 'react';
import { SOUND_CHANNELS, SOUND_PRESETS } from '@/domain/constants/presets';
import type { SoundChannelId } from '@/domain/models/soundscape';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { Button } from '@/shared/components/Button';
import { GlassCard } from '@/shared/components/GlassCard';
import { cn } from '@/shared/utils/cn';

const CHANNEL_ICON: Record<SoundChannelId, typeof CloudRain> = {
  rain: CloudRain,
  wind: Wind,
  ocean: Waves,
  brownNoise: AudioLines,
  fireplace: Flame,
  binaural: Radio,
};

function faderStyle(value: number, color = 'var(--accent)'): CSSProperties {
  return {
    ['--fader-pct' as string]: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`,
    ['--fader-color' as string]: color,
  };
}

export function SoundscapeView() {
  const savedChannelLevels = useRef<Partial<Record<SoundChannelId, number>>>({});

  const enabled = useSoundStore((state) => state.enabled);
  const masterVolume = useSoundStore((state) => state.masterVolume);
  const levels = useSoundStore((state) => state.levels);
  const activePresetId = useSoundStore((state) => state.activePresetId);
  const toggleEnabled = useSoundStore((state) => state.toggleEnabled);
  const setMasterVolume = useSoundStore((state) => state.setMasterVolume);
  const setChannelLevel = useSoundStore((state) => state.setChannelLevel);
  const applyPreset = useSoundStore((state) => state.applyPreset);

  const handleMuteToggle = (channelId: SoundChannelId) => {
    const current = levels[channelId];
    triggerTactile('detent');
    if (current > 0.01) {
      savedChannelLevels.current[channelId] = current;
      setChannelLevel(channelId, 0);
    } else {
      const restore = savedChannelLevels.current[channelId] ?? 0.4;
      setChannelLevel(channelId, restore);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--ink-1)]">
            声景台
          </h1>
          <p className="text-xs text-[var(--ink-3)] mt-1">
            本地 Web Audio 实时合成，零外部音频资源。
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

      {/* 主输出通道条 */}
      <GlassCard className="p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex items-center gap-3.5 shrink-0 min-w-[140px]">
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
              <div className="text-xs font-medium text-[var(--ink-1)]">Master Output</div>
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
        </div>
      </GlassCard>

      {/* 场景预设（带微缩 6 轨配方柱预览） */}
      <section className="space-y-3">
        <div className="text-[11px] font-medium tracking-wider uppercase text-[var(--ink-3)] px-0.5">
          预设组合
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {SOUND_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  triggerTactile('press');
                  void applyPreset(preset.id);
                }}
                className={cn(
                  'text-left rounded-2xl p-4 border cursor-pointer transition-all',
                  active
                    ? 'bg-[var(--surface-2)] border-[var(--accent)]/60 shadow-[inset_0_1px_0_var(--specular)]'
                    : 'surface-card hover:border-[var(--hairline-strong)]',
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-sm font-medium text-[var(--ink-1)]">{preset.name}</span>
                  {/* 微缩 6 轨电平配方 */}
                  <div className="flex items-end gap-[3px] h-5" aria-hidden="true">
                    {SOUND_CHANNELS.map((ch) => {
                      const v = preset.levels[ch.id];
                      return (
                        <span
                          key={ch.id}
                          className="w-[3px] rounded-full transition-colors"
                          style={{
                            height: `${Math.max(18, Math.round(v * 100))}%`,
                            backgroundColor:
                              v > 0.02
                                ? active
                                  ? 'var(--accent)'
                                  : 'var(--ink-2)'
                                : 'var(--surface-3)',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
                <div className="text-[11px] text-[var(--ink-3)]">{preset.description}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 6 轨通道推子（手机单列，平板横屏/桌面双列） */}
      <section className="space-y-3">
        <div className="text-[11px] font-medium tracking-wider uppercase text-[var(--ink-3)] px-0.5">
          轨道混音
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {SOUND_CHANNELS.map((channel) => {
            const Icon = CHANNEL_ICON[channel.id];
            const level = levels[channel.id];
            const isActive = level > 0.01;
            return (
              <GlassCard
                key={channel.id}
                className="p-4 flex items-center gap-3.5 hover:border-[var(--hairline-strong)] transition-colors"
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
                    <div
                      className={cn(
                        'text-xs sm:text-sm font-medium truncate transition-colors',
                        isActive ? 'text-[var(--ink-1)]' : 'text-[var(--ink-3)]',
                      )}
                    >
                      {channel.name}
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
