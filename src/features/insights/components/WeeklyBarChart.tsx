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
    <div className="relative pt-3" onMouseLeave={handleLeave}>
      <div className="flex items-stretch gap-2">
        {/* 独立左侧 Y 轴刻度列，彻底避免与最右「今天」柱条重叠 */}
        <div
          aria-hidden="true"
          className="flex flex-col justify-between h-40 w-8 shrink-0 text-right pr-1 select-none"
        >
          <span className="text-[10px] leading-none tabular-nums text-[var(--ink-2)]/75 -mt-1">
            {maxMinutes}m
          </span>
          <span className="text-[10px] leading-none tabular-nums text-[var(--ink-2)]/75">
            {halfRef}m
          </span>
          <span className="text-[10px] leading-none tabular-nums text-[var(--ink-3)]/75">
            0
          </span>
        </div>

        {/* 柱图绘图区 */}
        <div className="relative flex-1 min-w-0 h-40">
          <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-[var(--hairline)]" />
          <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-[var(--hairline)]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-[var(--hairline-strong)]" />

          <div className="relative z-10 grid grid-cols-7 gap-1.5 sm:gap-3 items-end h-full px-0.5">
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
      </div>

      {/* X 轴标签（与绘图区左对齐） */}
      <div className="flex items-center gap-2 mt-2.5">
        <span aria-hidden="true" className="w-8 shrink-0" />
        <div className="flex-1 grid grid-cols-7 gap-1.5 sm:gap-3 px-0.5">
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
                    : 'text-[var(--ink-2)]/80',
                )}
              >
                {item.label}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
