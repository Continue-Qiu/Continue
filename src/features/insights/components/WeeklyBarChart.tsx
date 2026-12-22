import { useState } from 'react';
import type { DailyMetric } from '@/domain/models/stats';
import { cn } from '@/shared/utils/cn';

interface WeeklyBarChartProps {
  data: DailyMetric[];
  onInspect?: (metric: DailyMetric | null) => void;
}

export function WeeklyBarChart({ data, onInspect }: WeeklyBarChartProps) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const maxMinutes = Math.max(60, ...data.map((item) => item.minutes));
  const halfRef = Math.round(maxMinutes / 2);

  const handleEnter = (item: DailyMetric) => {
    setActiveKey(item.dateKey);
    onInspect?.(item);
  };

  const handleLeave = () => {
    setActiveKey(null);
    onInspect?.(null);
  };

  return (
    <div className="relative pt-4" onMouseLeave={handleLeave}>
      {/* 参考基线 */}
      <div className="relative h-40">
        <div className="absolute inset-x-0 top-0 border-t border-dashed border-[var(--hairline)] flex justify-end">
          <span className="text-[10px] tabular-nums text-[var(--ink-3)] -mt-3.5 bg-[var(--surface-1)] pl-1">
            {maxMinutes}m
          </span>
        </div>
        <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-[var(--hairline)] flex justify-end">
          <span className="text-[10px] tabular-nums text-[var(--ink-3)] -mt-3.5 bg-[var(--surface-1)] pl-1">
            {halfRef}m
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 border-t border-[var(--hairline-strong)]" />

        <div className="relative z-10 grid grid-cols-7 gap-2 sm:gap-3 items-end h-full px-1">
          {data.map((item, index) => {
            const isToday = index === data.length - 1;
            const isFocused = activeKey === item.dateKey;
            const heightPercent =
              item.minutes > 0 ? Math.max(6, Math.round((item.minutes / maxMinutes) * 100)) : 2;
            return (
              <button
                key={item.dateKey}
                type="button"
                onMouseEnter={() => handleEnter(item)}
                onClick={() => handleEnter(item)}
                className="flex flex-col items-center justify-end h-full cursor-pointer group focus:outline-none"
                aria-label={`${item.dateKey} ${item.minutes} 分钟`}
              >
                <div
                  className={cn(
                    'w-full max-w-[30px] rounded-t-[4px] transition-all duration-300',
                    item.minutes === 0
                      ? 'bg-[var(--surface-3)]/50'
                      : isFocused
                        ? 'bg-[var(--accent)]'
                        : isToday
                          ? 'bg-[var(--accent)]/90'
                          : 'bg-[var(--ink-2)]/45 group-hover:bg-[var(--accent)]/80',
                  )}
                  style={{ height: `${heightPercent}%` }}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* X 轴标签 */}
      <div className="grid grid-cols-7 gap-2 sm:gap-3 mt-2.5 px-1">
        {data.map((item, index) => {
          const isToday = index === data.length - 1;
          const isFocused = activeKey === item.dateKey;
          return (
            <span
              key={item.dateKey}
              className={cn(
                'text-center text-[11px] transition-colors',
                isFocused || isToday
                  ? 'text-[var(--ink-1)] font-medium'
                  : 'text-[var(--ink-3)]',
              )}
            >
              {item.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
