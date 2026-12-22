import { Check, Power, VolumeX } from 'lucide-react';
import type { CSSProperties } from 'react';
import { SOUND_PRESETS } from '@/domain/constants/presets';
import type { AmbientStyleId } from '@/domain/models/focus';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { SceneArt } from '@/features/soundscape/components/SceneArt';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { Sheet } from '@/shared/components/Sheet';
import { cn } from '@/shared/utils/cn';

interface SoundQuickSheetProps {
  open: boolean;
  onClose: () => void;
}

export function SoundQuickSheet({ open, onClose }: SoundQuickSheetProps) {
  const theme = useSettingsStore((state) => state.theme);
  const ambientBackdrop = useSettingsStore((state) => state.ambientBackdrop);
  const ambientStyle = useSettingsStore((state) => state.ambientStyle);
  const setAmbientBackdrop = useSettingsStore((state) => state.setAmbientBackdrop);
  const setAmbientStyle = useSettingsStore((state) => state.setAmbientStyle);
  const enabled = useSoundStore((state) => state.enabled);
  const masterVolume = useSoundStore((state) => state.masterVolume);
  const activePresetId = useSoundStore((state) => state.activePresetId);
  const toggleEnabled = useSoundStore((state) => state.toggleEnabled);
  const setMasterVolume = useSoundStore((state) => state.setMasterVolume);
  const applyPreset = useSoundStore((state) => state.applyPreset);

  const isLight = theme === 'paper';

  const faderStyle: CSSProperties = {
    ['--fader-pct' as string]: `${Math.round(masterVolume * 100)}%`,
    ['--fader-color' as string]: enabled ? 'var(--accent-break)' : 'var(--ink-3)',
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="场景声景"
      subtitle="切换场景会同步变换动态模糊背景氛围。"
      className="sm:max-w-[520px]"
    >
      <div className="space-y-4">
        {/* 主输出控制条 */}
        <div className="rounded-xl p-3.5 surface-well flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => {
              triggerTactile('press');
              void toggleEnabled();
            }}
            aria-label={enabled ? '静音' : '开启声音'}
            className={cn(
              'h-9 w-9 rounded-lg flex items-center justify-center shrink-0 border cursor-pointer transition-colors',
              enabled
                ? 'bg-[var(--accent-break-soft)] border-[var(--accent-break)]/40 text-[var(--accent-break)]'
                : 'bg-[var(--surface-2)] border-[var(--hairline-strong)] text-[var(--ink-3)]',
            )}
          >
            <Power className="h-4 w-4" />
          </button>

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
              style={faderStyle}
            />
          </div>

          <span className="w-9 text-right text-xs tabular-nums text-[var(--ink-2)] shrink-0">
            {enabled ? `${Math.round(masterVolume * 100)}%` : '静音'}
          </span>
        </div>

        {/* 主页背景风格快捷切换（丝绒流体 / 经典光晕 / 关闭） */}
        <div className="flex items-center justify-between gap-3 px-1">
          <span className="text-xs text-[var(--ink-2)]">主页动态背景</span>
          <SegmentedControl<'off' | AmbientStyleId>
            size="sm"
            options={[
              { id: 'off', label: '关闭' },
              { id: 'glow', label: '柔雾光晕' },
              { id: 'silk', label: '哑光丝绒' },
            ]}
            value={ambientBackdrop === 'off' ? 'off' : ambientStyle}
            onChange={(next) => {
              if (next === 'off') {
                setAmbientBackdrop('off');
              } else {
                setAmbientStyle(next);
                if (ambientBackdrop === 'off') {
                  setAmbientBackdrop('immersive');
                }
              }
            }}
          />
        </div>

        {/* 8 套整卡全铺丝绸流体沉浸场景卡 */}
        <div className="grid grid-cols-2 gap-2.5">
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
                  'relative h-[104px] rounded-2xl overflow-hidden border text-left cursor-pointer transition-all duration-200 active:scale-[0.985] group',
                  active
                    ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]/45 shadow-[0_12px_28px_-12px_rgba(0,0,0,0.5)]'
                    : 'border-white/10 hover:border-white/22',
                  isLight && !active && 'border-black/10 hover:border-black/20',
                )}
              >
                <SceneArt preset={preset} isLight={isLight} active={active} className="h-full w-full">
                  <div className="h-full p-3 flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'text-[9px] font-mono tracking-[0.15em] uppercase truncate',
                          isLight ? 'text-[#231e18]/68' : 'text-white/70',
                        )}
                      >
                        {preset.english}
                      </span>
                      {active ? (
                        <span className="h-4.5 w-4.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] inline-flex items-center justify-center shadow shrink-0">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      ) : preset.isSilent ? (
                        <VolumeX
                          className={cn(
                            'h-3.5 w-3.5 shrink-0',
                            isLight ? 'text-[#231e18]/65' : 'text-white/68',
                          )}
                        />
                      ) : null}
                    </div>

                    <div>
                      <div
                        className={cn(
                          'text-[13px] font-semibold tracking-tight truncate',
                          isLight ? 'text-[#1c1814]' : 'text-white',
                        )}
                      >
                        {preset.name}
                      </div>
                      <div
                        className={cn(
                          'text-[10.5px] truncate mt-0.5',
                          isLight ? 'text-[#2b251e]/78' : 'text-white/74',
                        )}
                      >
                        {preset.description}
                      </div>
                    </div>
                  </div>
                </SceneArt>
              </button>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}
