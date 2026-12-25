import { useState } from 'react';
import type { HeatmapCell } from '@/domain/models/stats';
import { cn } from '@/shared/utils/cn';

interface FocusHeatmapProps {
  cells: HeatmapCell[];
  onInspect?: (cell: HeatmapCell | null) => void;
}

const LEVEL_COLOR = [
  'var(--heat-0)',
  'var(--heat-1)',
  'var(--heat-2)',
  'var(--heat-3)',
  'var(--heat-4)',
] as const;

export function FocusHeatmap({ cells, onInspect }: FocusHeatmapProps) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const weeks: HeatmapCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  return (
    <div
      className="space-y-3"
      onMouseLeave={() => {
        setActiveKey(null);
        onInspect?.(null);
      }}
    >
      <div className="overflow-x-auto pb-1 flex justify-start sm:justify-center">
        <div className="inline-flex gap-[5px] sm:gap-[7px] min-w-max">
          {weeks.map((week, wIndex) => (
            <div key={wIndex} className="flex flex-col gap-[5px] sm:gap-[7px]">
              {week.map((cell) => {
                const selected = activeKey === cell.dateKey;
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onMouseEnter={() => {
                      setActiveKey(cell.dateKey);
                      onInspect?.(cell);
                    }}
                    onClick={() => {
                      setActiveKey(cell.dateKey);
                      onInspect?.(cell);
                    }}
                    aria-label={`${cell.dateKey} ${cell.minutes} 分钟`}
                    className={cn(
                      'h-3.5 w-3.5 sm:h-[17px] sm:w-[17px] rounded-[3px] sm:rounded-[4px] cursor-pointer transition-transform',
                      selected && 'scale-110 ring-1 ring-[var(--ink-1)]',
                    )}
                    style={{ backgroundColor: LEVEL_COLOR[cell.level] }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-end gap-1.5 text-[10px] text-[var(--ink-3)]">
        <span>少</span>
        {LEVEL_COLOR.map((color, idx) => (
          <span
            key={idx}
            className="h-2.5 w-2.5 rounded-[2px]"
            style={{ backgroundColor: color }}
          />
        ))}
        <span>多</span>
      </div>
    </div>
  );
}
