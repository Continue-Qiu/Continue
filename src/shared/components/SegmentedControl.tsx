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
 * 物理弹簧滑动分段控制器 — 等宽轨道 + 平滑滑动滑块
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
        'relative inline-grid items-center p-1 rounded-xl surface-well select-none',
        disabled && 'opacity-50 pointer-events-none',
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      {/* 滑动实体滑块 */}
      <span
        aria-hidden="true"
        className="absolute top-1 bottom-1 left-1 rounded-[9px] bg-[var(--surface-2)] border border-[var(--hairline-strong)] shadow-[inset_0_1px_0_var(--specular),0_1px_4px_rgba(0,0,0,0.22)] transition-transform duration-300"
        style={{
          width: `calc((100% - 8px) / ${count})`,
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
              'relative z-10 inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap cursor-pointer transition-colors duration-200',
              size === 'sm' ? 'h-7 px-3 text-[11px]' : 'h-8 px-3.5 text-xs',
              active ? 'text-[var(--ink-1)]' : 'text-[var(--ink-3)] hover:text-[var(--ink-2)]',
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
