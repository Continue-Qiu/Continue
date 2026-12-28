import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import {
  AudioLines,
  Check,
  LayoutGrid,
  Maximize2,
  PictureInPicture2,
  RotateCcw,
  SlidersHorizontal,
  Watch,
  Wind,
} from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { EffectiveNavLayout } from '@/app/AppShell';
import { getModePreset } from '@/domain/engine/timerEngine';
import { BreathingModal } from '@/features/focus/components/BreathingModal';
import { ClockFaceRenderer } from '@/features/focus/components/clocks/ClockFaceRenderer';
import { ClockStyleSheet } from '@/features/focus/components/clocks/ClockStyleSheet';
import { LayoutStudioSheet } from '@/features/focus/components/LayoutStudioSheet';
import { SessionSheet } from '@/features/focus/components/SessionSetup';
import { SoundQuickSheet } from '@/features/focus/components/SoundQuickSheet';
import {
  StageTapFeedback,
  type StageTapKind,
  type StageTapPulse,
} from '@/features/focus/components/StageTapFeedback';
import { useTimerDisplay } from '@/features/focus/hooks/useTimerTicker';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import {
  CLOCK_DIGIT_SCALE_DEFAULT,
  CLOCK_DIGIT_SCALE_MAX,
  CLOCK_DIGIT_SCALE_MIN,
  CLOCK_DIGIT_SCALE_STEP,
  CLOCK_DIGIT_SIZE_PRESETS,
} from '@/features/settings/preferences';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { playChime } from '@/infrastructure/audio/chimePlayer';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { platform } from '@/platform';
import type { DeviceFormFactor } from '@/platform/types';
import { Sheet } from '@/shared/components/Sheet';
import { useToastStore } from '@/shared/store/useToastStore';
import { cn } from '@/shared/utils/cn';

interface FocusViewProps {
  formFactor: DeviceFormFactor;
  effectiveNav: EffectiveNavLayout;
}

const AUTO_SNAP_IDLE_MS = 3200;
const INTERACTIVE_TARGET_SELECTOR =
  'button, a, input, select, textarea, label, [role="button"], [role="slider"], [data-no-stage-toggle="true"]';

function resolveStagePadding(
  formFactor: DeviceFormFactor,
  _effectiveNav: EffectiveNavLayout,
): { top: string; bottom: string } {
  if (formFactor === 'phone-landscape') {
    return { top: '8px', bottom: '72px' };
  }
  return formFactor === 'tablet' || formFactor === 'desktop'
    ? { top: '24px', bottom: '96px' }
    : { top: '18px', bottom: '88px' };
}

export function FocusView({ formFactor, effectiveNav }: FocusViewProps) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const [breathingOpen, setBreathingOpen] = useState(false);
  const [clockPickerOpen, setClockPickerOpen] = useState(false);
  const [soundSheetOpen, setSoundSheetOpen] = useState(false);
  const soundSheetId = useId();
  const soundSheetTrigger = useRef<HTMLButtonElement | null>(null);
  const [sessionSheetOpen, setSessionSheetOpen] = useState(false);
  const [layoutSheetOpen, setLayoutSheetOpen] = useState(false);
  const [tapPulses, setTapPulses] = useState<StageTapPulse[]>([]);
  const [clockImpulse, setClockImpulse] = useState<{ kind: StageTapKind; nonce: number } | null>(
    null,
  );
  const pulseIdRef = useRef(0);
  const lastManualPulseAtRef = useRef(0);
  const stagePointerRef = useRef<{
    pointerId: number;
    x: number;
    y: number;
    startedAt: number;
    blocked: boolean;
  } | null>(null);

  const snapshot = useFocusStore((state) => state.snapshot);
  const zenMode = useFocusStore((state) => state.zenMode);
  const setZenMode = useFocusStore((state) => state.setZenMode);
  const setHudAwake = useFocusStore((state) => state.setHudAwake);
  const idleSnapped = useFocusStore((state) => state.idleSnapped);
  const setIdleSnapped = useFocusStore((state) => state.setIdleSnapped);
  const start = useFocusStore((state) => state.start);
  const pause = useFocusStore((state) => state.pause);
  const resume = useFocusStore((state) => state.resume);
  const reset = useFocusStore((state) => state.reset);
  const selectMode = useFocusStore((state) => state.selectMode);
  const selectPhase = useFocusStore((state) => state.selectPhase);
  const adjustDuration = useFocusStore((state) => state.adjustDuration);
  const setDurationMinutes = useFocusStore((state) => state.setDurationMinutes);
  const completeCurrentPhase = useFocusStore((state) => state.completeCurrentPhase);

  const soundChimeEnabled = useSettingsStore((state) => state.soundChimeEnabled);
  const customDurations = useSettingsStore((state) => state.customDurations);
  const clockFace = useSettingsStore((state) => state.clockFace);
  const setClockFace = useSettingsStore((state) => state.setClockFace);
  const clockDigitScale = useSettingsStore((state) => state.clockDigitScale);
  const setClockDigitScale = useSettingsStore((state) => state.setClockDigitScale);
  const showQuickAdjust = useSettingsStore((state) => state.showQuickAdjust);
  const showFocusDock = useSettingsStore((state) => state.showFocusDock);

  const soundEnabled = useSoundStore((state) => state.enabled);
  const pushToast = useToastStore((state) => state.push);

  const { view, formattedTime, phaseLabel, activeLabel } = useTimerDisplay();
  const modePreset = getModePreset(snapshot.mode);
  const cyclesTotal =
    snapshot.mode === 'custom'
      ? customDurations.cyclesBeforeLongBreak
      : modePreset.cyclesBeforeLongBreak;

  const isRunning = snapshot.status === 'running';
  const isPaused = snapshot.status === 'paused';
  const isIdle = snapshot.status === 'idle';
  const isLandscapePhone = formFactor === 'phone-landscape';
  const isDesktop = formFactor === 'desktop';
  const supportsPiP = platform.getCapabilities().supportsDocumentPiP;
  const anySheetOpen =
    toolsOpen || breathingOpen || clockPickerOpen || soundSheetOpen || sessionSheetOpen || layoutSheetOpen;

  // 空闲态无操作自动吸附至底缘；运行态全界面隐退（点击任意位置即暂停）
  const snapTimerRef = useRef<number | null>(null);

  const clearSnapTimer = useCallback(() => {
    if (snapTimerRef.current !== null) {
      window.clearTimeout(snapTimerRef.current);
      snapTimerRef.current = null;
    }
  }, []);

  const scheduleIdleSnap = useCallback(() => {
    clearSnapTimer();
    snapTimerRef.current = window.setTimeout(() => {
      const st = useFocusStore.getState();
      if (st.snapshot.status === 'idle' && !st.zenMode) {
        setIdleSnapped(true);
      }
    }, AUTO_SNAP_IDLE_MS);
  }, [clearSnapTimer, setIdleSnapped]);

  const emitStageFeedback = useCallback((kind: StageTapKind, xPct: number, yPct: number) => {
    const id = ++pulseIdRef.current;
    const clampedX = Math.max(4, Math.min(96, xPct));
    const clampedY = Math.max(4, Math.min(96, yPct));
    // 最多保留 3 组并发湖面涟漪，连点不同位置可呈现真实水波自然交汇
    setTapPulses((prev) => [...prev.slice(-2), { id, kind, xPct: clampedX, yPct: clampedY }]);
    setClockImpulse({ kind, nonce: id });
  }, []);

  const handlePulseDone = useCallback((id: number) => {
    setTapPulses((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // 键盘 Space / 锁屏通知栏 / 悬浮窗切换状态时，同样以视口中心激发全屏主题反馈
  const prevStatusRef = useRef(snapshot.status);
  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = snapshot.status;
    if (prev === snapshot.status) return;
    if (performance.now() - lastManualPulseAtRef.current < 160) return;

    if (snapshot.status === 'running') {
      emitStageFeedback('start', 50, 50);
    } else if (prev === 'running' && snapshot.status === 'paused') {
      emitStageFeedback('pause', 50, 50);
    }
  }, [snapshot.status, emitStageFeedback]);

  useEffect(() => {
    if (isRunning) {
      clearSnapTimer();
      setIdleSnapped(false);
      setHudAwake(anySheetOpen);
      return clearSnapTimer;
    }

    if (!zenMode) setHudAwake(true);

    if (anySheetOpen || zenMode || isPaused) {
      clearSnapTimer();
      setIdleSnapped(false);
      return;
    }

    scheduleIdleSnap();
    return clearSnapTimer;
  }, [
    isRunning,
    isPaused,
    anySheetOpen,
    zenMode,
    clearSnapTimer,
    scheduleIdleSnap,
    setHudAwake,
    setIdleSnapped,
  ]);

  const wakeIdleControls = useCallback(() => {
    if (anySheetOpen || isRunning) return;
    if (zenMode) {
      setZenMode(false);
      setHudAwake(true);
      setIdleSnapped(false);
      return;
    }
    setIdleSnapped(false);
    if (isIdle) {
      scheduleIdleSnap();
    }
  }, [
    anySheetOpen,
    isRunning,
    isIdle,
    zenMode,
    setZenMode,
    setHudAwake,
    setIdleSnapped,
    scheduleIdleSnap,
  ]);

  const hudVisible = !isRunning && !zenMode;
  const dockSnapped = isIdle && !zenMode && !anySheetOpen && idleSnapped;

  const toggleFocusFromStage = useCallback(
    (clientX: number, clientY: number) => {
      const vw = typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1;
      const vh = typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : 1;
      const xPct = (clientX / vw) * 100;
      const yPct = (clientY / vh) * 100;
      lastManualPulseAtRef.current = performance.now();

      if (isRunning) {
        pause();
        setZenMode(false);
        setIdleSnapped(false);
        setHudAwake(true);
        emitStageFeedback('pause', xPct, yPct);
        triggerTactile('dropletPause');
        return;
      }

      if (isPaused) {
        resume();
        setIdleSnapped(false);
        setHudAwake(false);
        emitStageFeedback('start', xPct, yPct);
        triggerTactile('dropletStart');
        return;
      }

      start();
      setIdleSnapped(false);
      setHudAwake(false);
      emitStageFeedback('start', xPct, yPct);
      triggerTactile('dropletStart');
      if (soundChimeEnabled) playChime('start');
    },
    [
      emitStageFeedback,
      isPaused,
      isRunning,
      pause,
      resume,
      setHudAwake,
      setIdleSnapped,
      setZenMode,
      soundChimeEnabled,
      start,
    ],
  );

  const handleCompleteFlow = () => {
    const result = completeCurrentPhase();
    if (result.kind === 'tooShort') {
      pushToast('投入不足 15 秒，已归零', 'warning');
      triggerTactile('reset');
      return;
    }
    if (soundChimeEnabled) playChime('focusComplete');
    triggerTactile('complete');
  };

  const handleTogglePiP = async () => {
    if (platform.pip.isOpen()) {
      platform.pip.close();
      return;
    }
    const ok = await platform.pip.open(
      {
        timeText: formattedTime,
        phaseLabel,
        taskTitle: activeLabel,
        isRunning,
      },
      {
        onToggle: () => {
          const st = useFocusStore.getState().snapshot.status;
          if (st === 'running') {
            useFocusStore.getState().pause();
          } else if (st === 'paused') {
            useFocusStore.getState().resume();
          } else {
            useFocusStore.getState().start();
          }
        },
        onReset: () => useFocusStore.getState().reset(),
        onClose: () => {},
      },
    );
    if (!ok) {
      pushToast('当前浏览器不支持悬浮窗', 'info');
    }
  };

  const openSheet = (open: (value: boolean) => void) => {
    triggerTactile('toggle');
    open(true);
  };

  const openSoundSheet = (button: HTMLButtonElement) => {
    soundSheetTrigger.current = button;
    openSheet(setSoundSheetOpen);
  };

  const closeSoundSheet = useCallback(() => {
    setSoundSheetOpen(false);
    soundSheetTrigger.current?.focus({ preventScroll: true });
    soundSheetTrigger.current = null;
  }, []);

  // 彻底移除开始 / 暂停按钮（点击舞台任意位置直接开始或暂停）；仅保留非运行态下的极简辅助钮
  const showDockContent =
    (isIdle && showFocusDock) || isPaused;

  const dock = (
    <div
      data-no-stage-toggle="true"
      className="relative flex items-center justify-center min-h-[44px]"
    >
      {showDockContent && (
        <div
          className={cn(
            'inline-flex items-center gap-3 transition-all duration-400 ease-out',
            !hudVisible || dockSnapped
              ? 'opacity-0 translate-y-5 scale-[0.94] pointer-events-none'
              : 'opacity-100 translate-y-0 scale-100',
          )}
        >
          {isPaused && (
            <button
              type="button"
              aria-label="重置计时"
              title="重置 (R)"
              onClick={(event) => {
                event.stopPropagation();
                reset();
                triggerTactile('reset');
              }}
              className="h-11 w-11 rounded-full surface-panel inline-flex items-center justify-center text-[var(--ink-2)] hover:text-[var(--ink-1)] cursor-pointer transition-transform active:scale-90"
            >
              <RotateCcw className="h-[18px] w-[18px]" />
            </button>
          )}

          {isIdle && showFocusDock && (
            <button
              type="button"
              aria-label="专注控制与样式"
              title="设定 · 表盘 · 声景 · 布局"
              onClick={(event) => {
                event.stopPropagation();
                openSheet(setToolsOpen);
              }}
              className="h-11 w-11 rounded-full surface-panel inline-flex items-center justify-center text-[var(--ink-2)] hover:text-[var(--ink-1)] cursor-pointer transition-transform active:scale-90"
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" />
            </button>
          )}

          {isPaused && view.isStopwatch && (
            <button
              type="button"
              aria-label="结束并记录"
              title="结束并记录本次专注"
              onClick={(event) => {
                event.stopPropagation();
                handleCompleteFlow();
              }}
              className="h-11 w-11 rounded-full surface-panel inline-flex items-center justify-center text-[var(--accent-break)] cursor-pointer transition-transform active:scale-90"
            >
              <Check className="h-[18px] w-[18px]" />
            </button>
          )}
        </div>
      )}

      {/* 空闲态无操作自动吸附至底缘的极细磁吸把手（轻点仅唤出导航与控制台，不误触开始） */}
      {dockSnapped && !isRunning && (
        <button
          type="button"
          aria-label="展开控制"
          data-no-stage-toggle="true"
          onPointerEnter={wakeIdleControls}
          onClick={(event) => {
            event.stopPropagation();
            wakeIdleControls();
          }}
          className="fixed bottom-1.5 left-1/2 -translate-x-1/2 z-40 flex items-center justify-center h-7 w-24 cursor-pointer"
        >
          <span className="h-[3.5px] w-11 rounded-full bg-[var(--ink-3)]/45 transition-all hover:w-14 hover:bg-[var(--ink-2)]" />
        </button>
      )}
    </div>
  );

  const clockImpulseClass = clockImpulse
    ? clockImpulse.kind === 'start'
      ? clockImpulse.nonce % 2 === 0
        ? 'clock-impulse-start-a'
        : 'clock-impulse-start-b'
      : clockImpulse.nonce % 2 === 0
        ? 'clock-impulse-pause-a'
        : 'clock-impulse-pause-b'
    : undefined;

  const clock = (compact: boolean) => (
    <div
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) {
          setClockImpulse(null);
        }
      }}
      className={cn(
        'w-full flex items-center justify-center transition-opacity duration-350',
        isPaused ? 'opacity-[0.8]' : 'opacity-100',
        clockImpulseClass,
      )}
    >
      <ClockFaceRenderer
        clockFace={clockFace}
        formattedTime={formattedTime}
        displayMs={view.displayMs}
        phaseLabel={phaseLabel}
        phase={snapshot.phase}
        status={snapshot.status}
        progress={view.progress}
        remainingMs={view.remainingMs}
        durationMs={snapshot.durationMs}
        isStopwatch={view.isStopwatch}
        cycleCount={snapshot.completedFocusInCycle}
        cyclesTotal={cyclesTotal}
        compact={compact}
        showQuickAdjust={showQuickAdjust}
        onAdjust={adjustDuration}
        onSetMinutes={setDurationMinutes}
      />
    </div>
  );

  const quickTools: Array<{ id: string; label: string; icon: typeof Watch; active?: boolean; onRun: (el: HTMLButtonElement) => void }> = [
    {
      id: 'setup',
      label: '专注设定',
      icon: SlidersHorizontal,
      onRun: () => openSheet(setSessionSheetOpen),
    },
    {
      id: 'clock',
      label: '表盘样式',
      icon: Watch,
      onRun: () => openSheet(setClockPickerOpen),
    },
    {
      id: 'sound',
      label: soundEnabled ? '声景（播放中）' : '声景轮盘',
      icon: AudioLines,
      active: soundEnabled,
      onRun: (el) => openSoundSheet(el),
    },
    {
      id: 'breathe',
      label: '呼吸引导',
      icon: Wind,
      onRun: () => openSheet(setBreathingOpen),
    },
    {
      id: 'layout',
      label: '布局与材质',
      icon: LayoutGrid,
      onRun: () => openSheet(setLayoutSheetOpen),
    },
    {
      id: 'zen',
      label: zenMode ? '退出沉浸' : '纯粹沉浸',
      icon: Maximize2,
      active: zenMode,
      onRun: () => {
        triggerTactile('toggle');
        setZenMode(!zenMode);
      },
    },
    ...(supportsPiP
      ? [
          {
            id: 'pip',
            label: '悬浮迷你窗',
            icon: PictureInPicture2,
            onRun: () => void handleTogglePiP(),
          },
        ]
      : []),
  ];

  const digitScalePercent = Math.round(clockDigitScale * 100);
  const digitScaleStyle: CSSProperties = {
    ['--fader-pct' as string]: `${Math.round(
      ((clockDigitScale - CLOCK_DIGIT_SCALE_MIN) /
        (CLOCK_DIGIT_SCALE_MAX - CLOCK_DIGIT_SCALE_MIN)) *
        100,
    )}%`,
    ['--fader-color' as string]: 'var(--accent)',
  };

  const sheets = (
    <>
      <Sheet
        open={toolsOpen}
        onClose={() => setToolsOpen(false)}
        title="专注控制台"
        subtitle="调整节奏、表盘、声景与数字大小。"
        className="sm:max-w-[480px]"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {quickTools.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={(event) => {
                    const el = event.currentTarget;
                    setToolsOpen(false);
                    tool.onRun(el);
                  }}
                  className={cn(
                    'surface-well rounded-2xl p-3.5 flex flex-col items-start gap-2.5 text-left cursor-pointer transition-colors hover:brightness-110 active:scale-[0.97]',
                    tool.active && 'ring-1 ring-[var(--accent)]',
                  )}
                >
                  <Icon className={cn('h-4 w-4', tool.active ? 'text-[var(--accent)]' : 'text-[var(--ink-2)]')} />
                  <span className="text-xs font-medium text-[var(--ink-1)]">{tool.label}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl surface-well p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--ink-1)]">时钟数字大小</span>
              <div className="flex items-center gap-2">
                <span className="tabular-nums font-semibold text-[var(--ink-1)]">
                  {digitScalePercent}%
                </span>
                {Math.abs(clockDigitScale - CLOCK_DIGIT_SCALE_DEFAULT) >= 0.01 && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerTactile('detent');
                      setClockDigitScale(CLOCK_DIGIT_SCALE_DEFAULT);
                    }}
                    className="rounded-full surface-panel px-2 py-0.5 text-[10px] text-[var(--ink-2)] hover:text-[var(--ink-1)] cursor-pointer"
                  >
                    100%
                  </button>
                )}
              </div>
            </div>
            <div className="fader-hit-wrap">
              <input
                type="range"
                min={CLOCK_DIGIT_SCALE_MIN}
                max={CLOCK_DIGIT_SCALE_MAX}
                step={CLOCK_DIGIT_SCALE_STEP}
                value={clockDigitScale}
                onChange={(event) => setClockDigitScale(Number(event.target.value))}
                aria-label="时钟数字大小"
                className="tactile-fader"
                style={digitScaleStyle}
              />
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {CLOCK_DIGIT_SIZE_PRESETS.map((preset) => {
                const selected = Math.abs(clockDigitScale - preset.scale) < 0.015;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      triggerTactile('detent');
                      setClockDigitScale(preset.scale);
                    }}
                    className={cn(
                      'h-7 rounded-full text-[11px] font-medium cursor-pointer transition-all active:scale-95',
                      selected
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'surface-panel text-[var(--ink-2)] hover:text-[var(--ink-1)]',
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Sheet>
      <BreathingModal open={breathingOpen} onClose={() => setBreathingOpen(false)} />
      <ClockStyleSheet
        open={clockPickerOpen}
        value={clockFace}
        onSelect={setClockFace}
        onClose={() => setClockPickerOpen(false)}
      />
      <SoundQuickSheet id={soundSheetId} open={soundSheetOpen} onClose={closeSoundSheet} />
      <SessionSheet
        open={sessionSheetOpen}
        onClose={() => setSessionSheetOpen(false)}
        mode={snapshot.mode}
        phase={snapshot.phase}
        locked={!isIdle}
        onSelectMode={selectMode}
        onSelectPhase={selectPhase}
      />
      <LayoutStudioSheet open={layoutSheetOpen} onClose={() => setLayoutSheetOpen(false)} />
    </>
  );

  const handleStagePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (anySheetOpen || event.button > 0) {
      stagePointerRef.current = null;
      return;
    }
    const target = event.target as HTMLElement | null;
    const blocked = Boolean(target?.closest(INTERACTIVE_TARGET_SELECTOR));
    stagePointerRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      startedAt: performance.now(),
      blocked,
    };
  };

  const handleStagePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const startInfo = stagePointerRef.current;
    stagePointerRef.current = null;
    if (!startInfo || startInfo.blocked || anySheetOpen) return;
    if (startInfo.pointerId !== event.pointerId) return;

    const travel = Math.hypot(event.clientX - startInfo.x, event.clientY - startInfo.y);
    const elapsed = performance.now() - startInfo.startedAt;
    if (travel > 12 || elapsed > 650) return;

    const target = event.target as HTMLElement | null;
    if (target?.closest(INTERACTIVE_TARGET_SELECTOR)) return;

    toggleFocusFromStage(event.clientX, event.clientY);
  };

  const handleStagePointerCancel = () => {
    stagePointerRef.current = null;
  };

  const interactionHandlers = {
    onPointerDown: handleStagePointerDown,
    onPointerUp: handleStagePointerUp,
    onPointerCancel: handleStagePointerCancel,
    onMouseMove: (event: React.MouseEvent) => {
      if (
        isDesktop &&
        !isRunning &&
        (Math.abs(event.movementX) > 2 || Math.abs(event.movementY) > 2)
      ) {
        wakeIdleControls();
      }
    },
    onWheel: () => {
      if (!isRunning) {
        wakeIdleControls();
      }
    },
  };

  // 1. 手机横屏桌面时钟布局（为底部统一悬浮导航留出安全底距）
  if (isLandscapePhone && clockFace !== 'standby') {
    return (
      <div
        {...interactionHandlers}
        data-focus-stage="true"
        className="relative flex flex-row items-center justify-center gap-8 lg:gap-12 h-full min-h-full w-full px-6 pt-3 pb-[70px] cursor-pointer select-none"
      >
        <StageTapFeedback pulses={tapPulses} onPulseDone={handlePulseDone} />

        <div className="relative z-20 shrink-0">
          {clock(true)}
        </div>

        <div className="relative z-20 flex flex-col items-center justify-center gap-4 min-w-[88px]">
          {dock}
        </div>

        {sheets}
      </div>
    );
  }

  const padding = resolveStagePadding(formFactor, effectiveNav);

  // 2. 专注主舞台（点击任意位置即开始或暂停，零文字干扰）
  return (
    <div
      {...interactionHandlers}
      data-focus-stage="true"
      className="flex h-full min-h-full w-full justify-center cursor-pointer select-none"
    >
      <StageTapFeedback pulses={tapPulses} onPulseDone={handlePulseDone} />

      <div
        className="relative flex-1 flex flex-col items-center justify-center gap-4 sm:gap-6 h-full min-h-full px-4 sm:px-6"
        style={{ paddingTop: padding.top, paddingBottom: padding.bottom }}
      >
        {/* 中央：主视觉钟表（始终悬浮于湖面涟漪之上，零遮挡干扰） */}
        <div
          className={cn(
            'relative z-20 flex-1 min-h-0 w-full flex items-center justify-center',
            isLandscapePhone ? 'py-0' : 'py-1 sm:py-2',
          )}
        >
          {clock(false)}
        </div>

        {/* 底部：极简辅助区（无开始/暂停按钮，运行态彻底隐藏，空闲无操作吸附至底缘） */}
        <footer className="relative z-20 shrink-0 w-full flex justify-center pt-1">{dock}</footer>

        {sheets}
      </div>
    </div>
  );
}
