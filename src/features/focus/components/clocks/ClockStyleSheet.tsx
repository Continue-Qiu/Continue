import { Check } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { CLOCK_FACES } from '@/domain/constants/presets';
import type { ClockFaceId } from '@/domain/models/focus';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { Sheet } from '@/shared/components/Sheet';
import { cn } from '@/shared/utils/cn';

/**
 * 7 款表盘的精致微缩矢量示意图（弹窗与设置页共用）
 */
export function ClockFacePreview({ id, active }: { id: ClockFaceId; active: boolean }) {
  const accent = active ? 'var(--accent)' : 'var(--ink-2)';
  const dim = 'var(--hairline-strong)';

  if (id === 'chronograph') {
    return (
      <svg viewBox="0 0 80 48" className="w-full h-12" aria-hidden="true">
        <circle cx="40" cy="24" r="19" fill="var(--surface-well)" stroke={dim} strokeWidth="1.2" />
        {Array.from({ length: 12 }).map((_, i) => {
          const rad = ((i * 30 - 90) * Math.PI) / 180;
          return (
            <line
              key={i}
              x1={40 + 14.5 * Math.cos(rad)}
              y1={24 + 14.5 * Math.sin(rad)}
              x2={40 + 17.5 * Math.cos(rad)}
              y2={24 + 17.5 * Math.sin(rad)}
              stroke={i <= 5 ? accent : dim}
              strokeWidth={i % 3 === 0 ? 1.8 : 1.2}
              strokeLinecap="round"
            />
          );
        })}
        <text x="40" y="27" textAnchor="middle" fill="var(--ink-1)" fontSize="8.5" fontFamily="ui-monospace, monospace">
          25
        </text>
      </svg>
    );
  }

  if (id === 'flip') {
    return (
      <svg viewBox="0 0 80 48" className="w-full h-12" aria-hidden="true">
        <rect x="14" y="9" width="22" height="30" rx="4" fill="var(--surface-well)" stroke={dim} strokeWidth="1" />
        <rect x="44" y="9" width="22" height="30" rx="4" fill="var(--surface-well)" stroke={dim} strokeWidth="1" />
        <line x1="14" y1="24" x2="36" y2="24" stroke="var(--surface-0)" strokeWidth="1.4" />
        <line x1="44" y1="24" x2="66" y2="24" stroke="var(--surface-0)" strokeWidth="1.4" />
        <text x="25" y="29" textAnchor="middle" fill="var(--ink-1)" fontSize="13" fontWeight="600" fontFamily="ui-monospace, monospace">
          25
        </text>
        <text x="55" y="29" textAnchor="middle" fill={accent} fontSize="13" fontWeight="600" fontFamily="ui-monospace, monospace">
          00
        </text>
        <circle cx="40" cy="19" r="1.2" fill={dim} />
        <circle cx="40" cy="29" r="1.2" fill={dim} />
      </svg>
    );
  }

  if (id === 'bauhaus') {
    return (
      <svg viewBox="0 0 80 48" className="w-full h-12" aria-hidden="true">
        <circle cx="40" cy="24" r="19" fill="var(--surface-well)" stroke={dim} strokeWidth="1.2" />
        <path d="M 40 24 L 40 9 A 15 15 0 0 1 53 31.5 Z" fill={accent} fillOpacity="0.28" />
        <line x1="40" y1="24" x2="50" y2="30" stroke="var(--ink-1)" strokeWidth="2" strokeLinecap="round" />
        <line x1="40" y1="24" x2="40" y2="10" stroke={accent} strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="40" cy="24" r="2.2" fill={accent} />
      </svg>
    );
  }

  if (id === 'editorial') {
    return (
      <svg viewBox="0 0 80 48" className="w-full h-12" aria-hidden="true">
        <text x="40" y="30" textAnchor="middle" fill="var(--ink-1)" fontSize="19" fontWeight="300" letterSpacing="-0.5">
          25:00
        </text>
      </svg>
    );
  }

  if (id === 'dotmatrix') {
    return (
      <svg viewBox="0 0 80 48" className="w-full h-12" aria-hidden="true">
        <rect x="10" y="8" width="60" height="32" rx="6" fill="var(--surface-well)" stroke={dim} strokeWidth="1" />
        {Array.from({ length: 13 }).map((_, c) =>
          Array.from({ length: 5 }).map((__, r) => {
            const cx = 16 + c * 4;
            const cy = 15 + r * 4;
            const isColon = c === 6 && (r === 1 || r === 3);
            const lit =
              isColon ||
              (c === 1 && (r === 0 || r === 2 || r === 4)) ||
              (c === 2 && (r === 0 || r === 2 || r === 4)) ||
              (c === 3 && r >= 0 && r <= 4) ||
              (c === 9 && (r === 0 || r === 4)) ||
              (c === 10 && r >= 0 && r <= 4);
            return (
              <circle
                key={`${c}-${r}`}
                cx={cx}
                cy={cy}
                r={lit ? 1.35 : 0.8}
                fill={isColon ? accent : lit ? 'var(--ink-1)' : dim}
                opacity={lit ? 1 : 0.35}
              />
            );
          }),
        )}
      </svg>
    );
  }

  if (id === 'standby') {
    return (
      <svg viewBox="0 0 80 48" className="w-full h-12" aria-hidden="true">
        <text
          x="39"
          y="31"
          textAnchor="end"
          fill="var(--ink-1)"
          fontSize="22"
          fontWeight="800"
          letterSpacing="-0.8"
        >
          25
        </text>
        <circle cx="41.5" cy="20.5" r="1.35" fill={accent} />
        <circle cx="41.5" cy="27.5" r="1.35" fill={accent} />
        <text
          x="44"
          y="31"
          textAnchor="start"
          fill={accent}
          fontSize="22"
          fontWeight="800"
          letterSpacing="-0.8"
        >
          00
        </text>
      </svg>
    );
  }

  // vessel
  return (
    <svg viewBox="0 0 80 48" className="w-full h-12" aria-hidden="true">
      <rect x="27" y="4" width="26" height="40" rx="8" fill="var(--surface-well)" stroke={dim} strokeWidth="1.2" />
      <rect x="28" y="21" width="24" height="22" rx="6" fill={accent} fillOpacity="0.26" />
      <line x1="28" y1="21" x2="52" y2="21" stroke={accent} strokeWidth="1.4" />
      {[12, 18, 24, 30, 36].map((y, idx) => (
        <line
          key={idx}
          x1={idx % 2 === 0 ? 45 : 48}
          y1={y}
          x2="51"
          y2={y}
          stroke={dim}
          strokeWidth="0.9"
        />
      ))}
    </svg>
  );
}

interface ClockStyleSheetProps {
  open: boolean;
  value: ClockFaceId;
  onSelect: (id: ClockFaceId) => void;
  onClose: () => void;
}

export function ClockStyleSheet({ open, value, onSelect, onClose }: ClockStyleSheetProps) {
  const activeCardRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => {
      activeCardRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' as ScrollBehavior });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open, value]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="钟表样式"
      subtitle="选择最舒适的时间呈现方式，快捷键 C 可随时切换。"
      className="sm:max-w-[540px]"
    >
      <div className="grid grid-cols-2 gap-2 pb-2">
        {CLOCK_FACES.map((face) => {
          const active = face.id === value;
          return (
            <button
              key={face.id}
              ref={active ? activeCardRef : undefined}
              type="button"
              onClick={() => {
                triggerTactile('press');
                onSelect(face.id);
                onClose();
              }}
              className={cn(
                'rounded-xl p-2.5 border text-left cursor-pointer transition-all',
                active
                  ? 'bg-[var(--surface-2)] border-[var(--accent)]'
                  : 'surface-panel hover:border-[var(--hairline-strong)]',
              )}
            >
              <div className="rounded-lg bg-[var(--surface-0)] border border-[var(--hairline)] px-2 py-1.5 mb-2">
                <ClockFacePreview id={face.id} active={active} />
              </div>
              <div className="flex items-center justify-between gap-1">
                <div className="min-w-0 truncate">
                  <span className="text-xs font-medium text-[var(--ink-1)]">{face.name}</span>
                  <span className="text-[10px] text-[var(--ink-3)] ml-1">{face.english}</span>
                </div>
                {active && <Check className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />}
              </div>
              <p className="text-[10px] text-[var(--ink-3)] mt-0.5 leading-snug line-clamp-2">
                {face.description}
              </p>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
