import { Check, Power, VolumeX } from 'lucide-react';
import type { CSSProperties } from 'react';
import { SOUND_PRESETS } from '@/domain/constants/presets';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { Sheet } from '@/shared/components/Sheet';
import { cn } from '@/shared/utils/cn';

interface SoundQuickSheetProps {
  open: boolean;
  onClose: () => void;
}

export function SoundQuickSheet({ open, onClose }: SoundQuickSheetProps) {
  const theme = useSettingsStore((state) => state.theme);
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

        {/* 8 套沉浸场景卡 */}
        <div className="grid grid-cols-2 gap-2.5">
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
                  'relative rounded-xl overflow-hidden border text-left cursor-pointer transition-all group',
                  active
                    ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]/40'
                    : 'border-[var(--hairline)] hover:border-[var(--hairline-strong)]',
                )}
              >
                {/* 动态场景色卡预览 */}
                <div
                  className="h-14 w-full relative overflow-hidden"
                  style={{
                    background: `radial-gradient(circle at 22% 28%, ${c1} 0%, transparent 70%), radial-gradient(circle at 82% 76%, ${c3} 0%, transparent 72%), ${c2}`,
                  }}
                >
                  {preset.isSilent && (
                    <VolumeX className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-[var(--ink-2)] opacity-75" />
                  )}
                  {active && (
                    <span className="absolute right-2.5 top-2.5 h-5 w-5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] inline-flex items-center justify-center shadow">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                </div>

                <div className="px-3 py-2.5 bg-[var(--surface-2)]">
                  <div className="text-xs font-medium text-[var(--ink-1)] truncate">
                    {preset.name}
                  </div>
                  <div className="text-[10px] text-[var(--ink-3)] truncate mt-0.5">
                    {preset.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}
