import { useEffect, useState } from 'react';
import { BREATHING_PATTERNS } from '@/domain/constants/presets';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { Button } from '@/shared/components/Button';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { Sheet } from '@/shared/components/Sheet';

interface BreathingModalProps {
  open: boolean;
  onClose: () => void;
}

const PATTERN_OPTIONS = BREATHING_PATTERNS.map((item) => ({
  id: item.id,
  label: item.name,
}));

export function BreathingModal({ open, onClose }: BreathingModalProps) {
  const [patternId, setPatternId] = useState(BREATHING_PATTERNS[0].id);
  const [running, setRunning] = useState(false);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(BREATHING_PATTERNS[0].phases[0].seconds);

  const pattern =
    BREATHING_PATTERNS.find((item) => item.id === patternId) ?? BREATHING_PATTERNS[0];
  const currentPhase = pattern.phases[phaseIndex] ?? pattern.phases[0];

  useEffect(() => {
    if (!open) {
      setRunning(false);
      setPhaseIndex(0);
      setSecondsLeft(pattern.phases[0].seconds);
    }
  }, [open, pattern]);

  useEffect(() => {
    if (!open || !running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        const nextIndex = (phaseIndex + 1) % pattern.phases.length;
        setPhaseIndex(nextIndex);
        triggerTactile('detent');
        return pattern.phases[nextIndex].seconds;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, running, pattern, phaseIndex]);

  const handleSelectPattern = (id: string) => {
    const next = BREATHING_PATTERNS.find((item) => item.id === id);
    if (!next) return;
    setPatternId(id);
    setRunning(false);
    setPhaseIndex(0);
    setSecondsLeft(next.phases[0].seconds);
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="呼吸引导"
      subtitle="跟随同心环缩放，花半分钟调整呼吸节奏。"
    >
      <div className="flex flex-col items-center">
        <SegmentedControl
          size="sm"
          options={PATTERN_OPTIONS}
          value={patternId}
          onChange={handleSelectPattern}
          className="mb-7"
        />

        <div className="relative h-52 w-52 flex items-center justify-center my-1">
          {/* 外圈静态刻度基准 */}
          <div className="absolute inset-0 rounded-full border border-dashed border-[var(--hairline-strong)]" />
          {/* 次级呼吸环 */}
          <div
            className="absolute h-36 w-36 rounded-full border border-[var(--hairline-strong)] bg-[var(--surface-2)]/50"
            style={{
              transform: `scale(${running ? currentPhase.scale : 1})`,
              transition: `transform ${running ? currentPhase.seconds : 0.55}s cubic-bezier(0.45, 0, 0.55, 1)`,
            }}
          />
          {/* 核心实环 */}
          <div
            className="relative z-10 h-28 w-28 rounded-full border-2 flex flex-col items-center justify-center bg-[var(--surface-1)]"
            style={{
              borderColor: running ? 'var(--accent-break)' : 'var(--hairline-strong)',
              transform: `scale(${running ? 0.92 + (currentPhase.scale - 0.8) * 0.48 : 1})`,
              transition: `transform ${running ? currentPhase.seconds : 0.55}s cubic-bezier(0.45, 0, 0.55, 1), border-color 0.3s ease`,
            }}
          >
            <span className="text-[11px] tracking-[0.14em] text-[var(--ink-3)]">
              {running ? currentPhase.label : '准备'}
            </span>
            <span className="tabular-nums text-2xl font-light text-[var(--ink-1)] mt-0.5">
              {running ? `${secondsLeft}s` : '—'}
            </span>
          </div>
        </div>

        <p className="text-xs text-[var(--ink-3)] text-center mt-5 mb-6">
          {pattern.description}
        </p>

        <div className="flex items-center gap-2.5 w-full">
          <Button
            variant={running ? 'secondary' : 'primary'}
            className="flex-1"
            onClick={() => {
              triggerTactile('press');
              setRunning((prev) => !prev);
            }}
          >
            {running ? '暂停' : '开始'}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            返回
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
