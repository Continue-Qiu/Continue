import type { FocusGuardrailMode } from '@/domain/models/focus';

export const GUARDRAIL_GENTLE_DELAY_MS = 5_000;
export const GUARDRAIL_STRICT_PAUSE_MS = 10_000;

export type GuardrailReturnOutcome = 'none' | 'gentle_nudge' | 'strict_pause';

/**
 * 评估用户在专注阶段切出应用并返回后的护栏处理动作。
 * 纯函数设计，便于单元测试及前后台生命周期一致判定。
 */
export function evaluateGuardrailReturn(
  mode: FocusGuardrailMode,
  awayMs: number,
): GuardrailReturnOutcome {
  if (mode === 'off' || !Number.isFinite(awayMs) || awayMs <= 0) {
    return 'none';
  }
  if (mode === 'strict' && awayMs >= GUARDRAIL_STRICT_PAUSE_MS) {
    return 'strict_pause';
  }
  if (awayMs >= GUARDRAIL_GENTLE_DELAY_MS) {
    return 'gentle_nudge';
  }
  return 'none';
}
