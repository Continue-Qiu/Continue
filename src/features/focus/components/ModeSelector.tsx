import { FOCUS_MODES } from '@/domain/constants/presets';
import type { FocusModeId, TimerPhase } from '@/domain/models/focus';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { cn } from '@/shared/utils/cn';

interface ModeSelectorProps {
  mode: FocusModeId;
  phase: TimerPhase;
  disabled?: boolean;
  onSelectMode: (mode: FocusModeId) => void;
  onSelectPhase: (phase: TimerPhase) => void;
}

const MODE_OPTIONS = FOCUS_MODES.map((item) => ({
  id: item.id,
  label: item.shortLabel,
}));

const PHASE_OPTIONS: Array<{ id: TimerPhase; label: string }> = [
  { id: 'focus', label: '专注' },
  { id: 'shortBreak', label: '短休' },
  { id: 'longBreak', label: '长休' },
];

export function ModeSelector({
  mode,
  phase,
  disabled,
  onSelectMode,
  onSelectPhase,
}: ModeSelectorProps) {
  return (
    <div className="flex flex-col items-center gap-3">
      <SegmentedControl
        options={MODE_OPTIONS}
        value={mode}
        onChange={onSelectMode}
        disabled={disabled}
      />

      <div
        className={cn(
          'inline-flex items-center gap-4 text-[11px] transition-opacity duration-200',
          disabled && 'opacity-40 pointer-events-none',
        )}
      >
        {PHASE_OPTIONS.map((item) => {
          const active = phase === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => {
                if (item.id !== phase) {
                  triggerTactile('detent');
                  onSelectPhase(item.id);
                }
              }}
              className={cn(
                'relative pb-1 cursor-pointer transition-colors',
                active
                  ? 'text-[var(--ink-1)] font-medium'
                  : 'text-[var(--ink-3)] hover:text-[var(--ink-2)]',
              )}
            >
              {item.label}
              {active && (
                <span
                  className="absolute left-0 right-0 -bottom-px h-[1.5px] rounded-full"
                  style={{
                    backgroundColor:
                      phase === 'focus' ? 'var(--accent)' : 'var(--accent-break)',
                  }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
