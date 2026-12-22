import type { TimerPhase, TimerStatus } from '@/domain/models/focus';

export interface ClockFaceProps {
  formattedTime: string;
  displayMs: number;
  remainingMs: number;
  durationMs: number;
  progress: number;
  phase: TimerPhase;
  phaseLabel: string;
  status: TimerStatus;
  isStopwatch: boolean;
  cycleCount: number;
  cyclesTotal: number;
  compact?: boolean;
  onAdjust?: (deltaMinutes: number) => void;
  onSetMinutes?: (minutes: number) => void;
}
