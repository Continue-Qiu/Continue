import { Power } from 'lucide-react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { Sheet } from '@/shared/components/Sheet';
import { cn } from '@/shared/utils/cn';
import { SoundPresetWheel } from './SoundPresetWheel';

interface SoundQuickSheetProps {
  id: string;
  open: boolean;
  onClose: () => void;
}

export function SoundQuickSheet({ id, open, onClose }: SoundQuickSheetProps) {
  const isLight = useSettingsStore((state) => state.theme === 'paper');
  const ambientBackdrop = useSettingsStore((state) => state.ambientBackdrop);
  const ambientStyle = useSettingsStore((state) => state.ambientStyle);
  const ambientSource = useSettingsStore((state) => state.ambientSource);
  const setAmbientBackdrop = useSettingsStore((state) => state.setAmbientBackdrop);
  const setAmbientStyle = useSettingsStore((state) => state.setAmbientStyle);
  const enabled = useSoundStore((state) => state.enabled);
  const masterVolume = useSoundStore((state) => state.masterVolume);
  const activePresetId = useSoundStore((state) => state.activePresetId);
  const toggleEnabled = useSoundStore((state) => state.toggleEnabled);
  const setMasterVolume = useSoundStore((state) => state.setMasterVolume);
  const applyPreset = useSoundStore((state) => state.applyPreset);

  function handleDialogKey(event: KeyboardEvent<HTMLDivElement>) {
    // Keep app-wide timer shortcuts from interfering with picking a preset.
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (event.key === 'Tab') {
      const focusable = event.currentTarget.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), [tabindex="0"]',
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && event.target === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && event.target === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  }

  const faderStyle: CSSProperties = {
    ['--fader-pct' as string]: `${Math.round(masterVolume * 100)}%`,
    ['--fader-color' as string]: enabled ? 'var(--accent-break)' : 'var(--ink-3)',
  };

  return (
    <Sheet
      id={id}
      open={open}
      onClose={onClose}
      onKeyDown={handleDialogKey}
      title="声景轮盘"
      subtitle="左右滑动浏览，轻点卡片或按「应用」切换声景。"
      className="sm:max-w-[520px]"
    >
      <div className="space-y-4">
        <SoundPresetWheel
          activePresetId={activePresetId}
          isLight={isLight}
          onSelect={(presetId) => {
            triggerTactile('press');
            if (ambientSource !== 'video') {
              if (ambientBackdrop === 'off') setAmbientBackdrop('immersive');
              if (ambientStyle !== 'glow') setAmbientStyle('glow');
            }
            void applyPreset(presetId);
            onClose();
          }}
        />

        <div className="rounded-xl p-3.5 surface-well flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => {
              triggerTactile('press');
              void toggleEnabled();
            }}
            aria-label={enabled ? '静音' : '开启声音'}
            className={cn(
              'h-11 w-11 rounded-lg flex items-center justify-center shrink-0 border cursor-pointer transition-colors',
              enabled
                ? 'bg-[var(--accent-break-soft)] border-[var(--accent-break)]/40 text-[var(--accent-break)]'
                : 'bg-[var(--surface-2)] border-[var(--hairline-strong)] text-[var(--ink-3)]',
            )}
          >
            <Power className="h-4 w-4" aria-hidden="true" />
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
              aria-valuetext={`${Math.round(masterVolume * 100)}%`}
              className="tactile-fader"
              style={faderStyle}
            />
          </div>
          <span className="w-9 text-right text-xs tabular-nums text-[var(--ink-2)] shrink-0">
            {enabled ? `${Math.round(masterVolume * 100)}%` : '静音'}
          </span>
        </div>
      </div>
    </Sheet>
  );
}
