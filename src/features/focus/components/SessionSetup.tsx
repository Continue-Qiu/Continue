import { ChevronDown } from 'lucide-react';
import { FOCUS_MODES, FOCUS_TAGS } from '@/domain/constants/presets';
import type { FocusGuardrailMode, FocusModeId, TimerPhase } from '@/domain/models/focus';
import { ModeSelector } from '@/features/focus/components/ModeSelector';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { GUARDRAIL_MODES } from '@/features/settings/preferences';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { Button } from '@/shared/components/Button';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { Sheet } from '@/shared/components/Sheet';
import { cn } from '@/shared/utils/cn';

const PHASE_NAME: Record<TimerPhase, string> = {
  focus: '专注',
  shortBreak: '短休',
  longBreak: '长休',
};

interface SessionStatusLineProps {
  mode: FocusModeId;
  phase: TimerPhase;
  /** 运行且控制层休眠时：仅以低透明度静默显示意图，不可点击 */
  dimmed: boolean;
  onOpen: () => void;
}

/**
 * 顶部一行细字状态：模式 · 阶段 · 意图（点击展开「本次专注」设置）
 */
export function SessionStatusLine({ mode, phase, dimmed, onOpen }: SessionStatusLineProps) {
  const activeTagId = useFocusStore((state) => state.activeTagId);
  const intention = useFocusStore((state) => state.intention);
  const currentTag = FOCUS_TAGS.find((item) => item.id === activeTagId) ?? FOCUS_TAGS[0];
  const modeMeta = FOCUS_MODES.find((item) => item.id === mode) ?? FOCUS_MODES[0];
  const focusLabel = intention.trim() ? intention.trim() : currentTag.name;

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        triggerTactile('detent');
        onOpen();
      }}
      tabIndex={dimmed ? -1 : 0}
      className={cn(
        'group inline-flex items-center gap-2 h-9 max-w-[min(92vw,520px)] px-3.5 rounded-full border text-[12px] cursor-pointer transition-all duration-500 ease-out',
        dimmed
          ? 'opacity-45 border-transparent pointer-events-none'
          : 'opacity-100 border-transparent hover:border-[var(--hairline)] hover:bg-[var(--surface-1)]',
      )}
    >
      <span
        className="h-1.5 w-1.5 rounded-full shrink-0"
        style={{ backgroundColor: phase === 'focus' ? currentTag.color : 'var(--accent-break)' }}
      />
      <span className="text-[var(--ink-3)] shrink-0 tracking-wide">
        {modeMeta.label}
        <span className="mx-1.5 opacity-50">·</span>
        {PHASE_NAME[phase]}
      </span>
      <span className="h-3 w-px bg-[var(--hairline-strong)] shrink-0" />
      <span className="text-[var(--ink-1)] truncate font-medium">{focusLabel}</span>
      <ChevronDown
        className={cn(
          'h-3.5 w-3.5 text-[var(--ink-3)] shrink-0 transition-opacity',
          dimmed ? 'opacity-0' : 'opacity-70 group-hover:opacity-100',
        )}
      />
    </button>
  );
}

interface SessionSheetProps {
  open: boolean;
  onClose: () => void;
  mode: FocusModeId;
  phase: TimerPhase;
  locked: boolean;
  onSelectMode: (mode: FocusModeId) => void;
  onSelectPhase: (phase: TimerPhase) => void;
}

/**
 * 「本次专注」设置面板：计时模式 / 阶段 / 分类标签 / 一句话意图
 */
export function SessionSheet({
  open,
  onClose,
  mode,
  phase,
  locked,
  onSelectMode,
  onSelectPhase,
}: SessionSheetProps) {
  const activeTagId = useFocusStore((state) => state.activeTagId);
  const intention = useFocusStore((state) => state.intention);
  const durationMs = useFocusStore((state) => state.snapshot.durationMs);
  const adjustDuration = useFocusStore((state) => state.adjustDuration);
  const setDurationMinutes = useFocusStore((state) => state.setDurationMinutes);
  const setActiveTag = useFocusStore((state) => state.setActiveTag);
  const setIntention = useFocusStore((state) => state.setIntention);
  const guardrailMode = useSettingsStore((state) => state.guardrailMode);
  const setGuardrailMode = useSettingsStore((state) => state.setGuardrailMode);
  const modeMeta = FOCUS_MODES.find((item) => item.id === mode) ?? FOCUS_MODES[0];
  const currentMinutes = Math.max(1, Math.round(durationMs / 60_000));

  return (
    <Sheet open={open} onClose={onClose} title="本次专注" subtitle="设定节奏，写下此刻要做的一件事。">
      <div className="space-y-6">
        <section>
          <div className="flex items-baseline justify-between mb-3">
            <span className="text-[11px] font-medium text-[var(--ink-3)]">计时模式</span>
            <span className="text-[11px] text-[var(--ink-3)]">
              {locked ? '计时进行中，重置后可切换' : modeMeta.description}
            </span>
          </div>
          <div className="flex justify-center">
            <ModeSelector
              mode={mode}
              phase={phase}
              disabled={locked}
              onSelectMode={onSelectMode}
              onSelectPhase={onSelectPhase}
            />
          </div>
        </section>

        {!locked && !modeMeta.isStopwatch && (
          <section>
            <div className="flex items-baseline justify-between mb-2.5">
              <span className="text-[11px] font-medium text-[var(--ink-3)]">时长调整</span>
              <span className="text-[11px] tabular-nums text-[var(--ink-2)]">{currentMinutes} 分钟</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  triggerTactile('detent');
                  adjustDuration(-5);
                }}
                className="h-8 px-3 rounded-lg text-xs border border-[var(--hairline)] text-[var(--ink-2)] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                -5m
              </button>
              {[15, 25, 35, 50].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    triggerTactile('detent');
                    setDurationMinutes(mins);
                  }}
                  className={cn(
                    'h-8 px-3 rounded-lg text-xs border cursor-pointer tabular-nums transition-colors',
                    currentMinutes === mins
                      ? 'border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink-1)] font-medium'
                      : 'border-[var(--hairline)] text-[var(--ink-2)] hover:bg-[var(--surface-2)]',
                  )}
                >
                  {mins}m
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  triggerTactile('detent');
                  adjustDuration(5);
                }}
                className="h-8 px-3 rounded-lg text-xs border border-[var(--hairline)] text-[var(--ink-2)] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                +5m
              </button>
            </div>
          </section>
        )}

        <section>
          <div className="text-[11px] font-medium text-[var(--ink-3)] mb-2.5">分类标签</div>
          <div className="flex flex-wrap gap-1.5">
            {FOCUS_TAGS.map((tag) => {
              const selected = tag.id === activeTagId;
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => {
                    triggerTactile('detent');
                    setActiveTag(tag.id);
                  }}
                  className={cn(
                    'inline-flex items-center gap-2 h-8 px-3 rounded-lg text-xs border cursor-pointer transition-all',
                    selected
                      ? 'border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink-1)] font-medium'
                      : 'border-[var(--hairline)] bg-transparent text-[var(--ink-2)] hover:bg-[var(--surface-2)]',
                  )}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: tag.color }} />
                  {tag.name}
                </button>
              );
            })}
          </div>
        </section>

        {!locked && !modeMeta.isStopwatch && (
          <section>
            <div className="flex items-baseline justify-between mb-2.5">
              <span className="text-[11px] font-medium text-[var(--ink-3)]">时长调整</span>
              <span className="text-[11px] tabular-nums text-[var(--ink-2)]">{currentMinutes} 分钟</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  triggerTactile('detent');
                  adjustDuration(-5);
                }}
                className="h-8 px-3 rounded-lg text-xs border border-[var(--hairline)] text-[var(--ink-2)] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                -5m
              </button>
              {[15, 25, 35, 50].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    triggerTactile('detent');
                    setDurationMinutes(mins);
                  }}
                  className={cn(
                    'h-8 px-3 rounded-lg text-xs border cursor-pointer tabular-nums transition-colors',
                    currentMinutes === mins
                      ? 'border-[var(--hairline-strong)] bg-[var(--surface-2)] text-[var(--ink-1)] font-medium'
                      : 'border-[var(--hairline)] text-[var(--ink-2)] hover:bg-[var(--surface-2)]',
                  )}
                >
                  {mins}m
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  triggerTactile('detent');
                  adjustDuration(5);
                }}
                className="h-8 px-3 rounded-lg text-xs border border-[var(--hairline)] text-[var(--ink-2)] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                +5m
              </button>
            </div>
          </section>
        )}

        <section>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-medium text-[var(--ink-3)]">专注护栏</span>
            <SegmentedControl<FocusGuardrailMode>
              size="sm"
              options={GUARDRAIL_MODES.map((m) => ({ id: m.id, label: m.label }))}
              value={guardrailMode}
              onChange={setGuardrailMode}
            />
          </div>
          <p className="text-[11px] text-[var(--ink-3)]">
            {GUARDRAIL_MODES.find((m) => m.id === guardrailMode)?.description}
          </p>
        </section>

        <section>
          <label
            htmlFor="focus-intention-input"
            className="block text-[11px] font-medium text-[var(--ink-3)] mb-2"
          >
            一句话意图（可选）
          </label>
          <input
            id="focus-intention-input"
            type="text"
            value={intention}
            onChange={(event) => setIntention(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onClose();
            }}
            placeholder="例如：精读第三章 / 重构核心模块..."
            maxLength={48}
            className="w-full h-10 rounded-xl surface-well px-3.5 text-sm placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] outline-none"
          />
        </section>

        <div className="flex gap-2.5">
          <Button variant="primary" className="flex-1" onClick={onClose}>
            完成
          </Button>
          {intention && (
            <Button
              variant="ghost"
              onClick={() => {
                triggerTactile('reset');
                setIntention('');
              }}
            >
              清空意图
            </Button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
