import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { cn } from '@/shared/utils/cn';

export interface SegmentOption<T extends string> {
  id: T;
  label: string;
  badge?: boolean;
}

interface SegmentedControlProps<T extends string> {
  options: Array<SegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * iOS 液态玻璃分段控制器 — 磨砂凹槽轨道 + 折射高光弹簧滑块
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  disabled = false,
  size = 'md',
  className,
}: SegmentedControlProps<T>) {
  const activeIndex = Math.max(
    0,
    options.findIndex((item) => item.id === value),
  );
  const count = Math.max(1, options.length);

  return (
    <div
      className={cn(
        'relative inline-grid items-center p-[3.5px] rounded-full surface-well select-none',
        disabled && 'opacity-45 pointer-events-none',
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      {/* 弹簧滑动液态玻璃胶囊滑块 */}
      <span
        aria-hidden="true"
        className="ios-glass-pill pointer-events-none absolute top-[3.5px] bottom-[3.5px] left-[3.5px] rounded-full transition-transform duration-350"
        style={{
          width: `calc((100% - 7px) / ${count})`,
          transform: `translateX(${activeIndex * 100}%)`,
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />

      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            disabled={disabled}
            onClick={() => {
              if (option.id !== value) {
                triggerTactile('detent');
                onChange(option.id);
              }
            }}
            className={cn(
              'relative z-10 inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap rounded-full cursor-pointer transition-all duration-200 active:scale-[0.93]',
              size === 'sm' ? 'h-7 px-3 text-[11px]' : 'h-8 px-3.5 text-xs',
              active ? 'text-[var(--ink-1)] font-semibold' : 'text-[var(--ink-2)]/80 hover:text-[var(--ink-1)]',
            )}
          >
            <span>{option.label}</span>
            {option.badge && (
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            )}
          </button>
        );
      })}
    </div>
  );
}
