import {
  AudioLines,
  Check,
  PanelRight,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  SkipForward,
  Watch,
  Wind,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getModePreset } from '@/domain/engine/timerEngine';
import { ActiveTaskPill } from '@/features/focus/components/ActiveTaskPill';
import { BreathingModal } from '@/features/focus/components/BreathingModal';
import { ClockFaceRenderer } from '@/features/focus/components/clocks/ClockFaceRenderer';
import { ClockStyleSheet } from '@/features/focus/components/clocks/ClockStyleSheet';
import { FocusCompanionPanel } from '@/features/focus/components/FocusCompanionPanel';
import { ModeSelector } from '@/features/focus/components/ModeSelector';
import { SoundQuickSheet } from '@/features/focus/components/SoundQuickSheet';
import { useTimerDisplay } from '@/features/focus/hooks/useTimerTicker';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { playChime } from '@/infrastructure/audio/chimePlayer';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { readStorage, writeStorage } from '@/infrastructure/storage/localRepository';
import { STORAGE_KEYS } from '@/infrastructure/storage/storageKeys';
import { platform } from '@/platform';
import type { DeviceFormFactor } from '@/platform/types';
import { Button } from '@/shared/components/Button';
import { useToastStore } from '@/shared/store/useToastStore';
import { cn } from '@/shared/utils/cn';

interface FocusViewProps {
  formFactor: DeviceFormFactor;
}

const AUTO_HIDE_AFTER_START_MS = 2200;
const AUTO_HIDE_AFTER_WAKE_MS = 4500;

export function FocusView({ formFactor }: FocusViewProps) {
  const [breathingOpen, setBreathingOpen] = useState(false);
  const [clockPickerOpen, setClockPickerOpen] = useState(false);
  const [soundSheetOpen, setSoundSheetOpen] = useState(false);
  const [rippleNonce, setRippleNonce] = useState(0);
  const [showCompanion, setShowCompanion] = useState<boolean>(() =>
    readStorage<boolean>(`${STORAGE_KEYS.ui}.companion`, false),
  );

  const snapshot = useFocusStore((state) => state.snapshot);
  const zenMode = useFocusStore((state) => state.zenMode);
  const hudAwake = useFocusStore((state) => state.hudAwake);
  const setHudAwake = useFocusStore((state) => state.setHudAwake);
  const start = useFocusStore((state) => state.start);
  const pause = useFocusStore((state) => state.pause);
  const resume = useFocusStore((state) => state.resume);
  const reset = useFocusStore((state) => state.reset);
  const skip = useFocusStore((state) => state.skip);
  const selectMode = useFocusStore((state) => state.selectMode);
  const selectPhase = useFocusStore((state) => state.selectPhase);
  const adjustDuration = useFocusStore((state) => state.adjustDuration);
  const setDurationMinutes = useFocusStore((state) => state.setDurationMinutes);
  const completeCurrentPhase = useFocusStore((state) => state.completeCurrentPhase);

  const soundChimeEnabled = useSettingsStore((state) => state.soundChimeEnabled);
  const customDurations = useSettingsStore((state) => state.customDurations);
  const clockFace = useSettingsStore((state) => state.clockFace);
  const setClockFace = useSettingsStore((state) => state.setClockFace);
  const soundEnabled = useSoundStore((state) => state.enabled);
  const pushToast = useToastStore((state) => state.push);

  const { view, formattedTime, phaseLabel, activeLabel } = useTimerDisplay();
  const modePreset = getModePreset(snapshot.mode);
  const cyclesTotal =
    snapshot.mode === 'custom'
      ? customDurations.cyclesBeforeLongBreak
      : modePreset.cyclesBeforeLongBreak;

  const isRunning = snapshot.status === 'running';
  const isIdle = snapshot.status === 'idle';
  const isLandscapePhone = formFactor === 'phone-landscape';
  const supportsPiP = platform.getCapabilities().supportsDocumentPiP;
  const anySheetOpen = breathingOpen || clockPickerOpen || soundSheetOpen;

  // 自动隐藏定时器（专注运行后只留纯粹钟表与动态背景，点击任意位置丝滑唤醒）
  const hideTimerRef = useRef<number | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleAutoHide = useCallback(
    (delayMs: number) => {
      clearHideTimer();
      hideTimerRef.current = window.setTimeout(() => {
        if (useFocusStore.getState().snapshot.status === 'running') {
          setHudAwake(false);
        }
      }, delayMs);
    },
    [clearHideTimer, setHudAwake],
  );

  useEffect(() => {
    if (!isRunning) {
      clearHideTimer();
      if (!zenMode) setHudAwake(true);
      return;
    }
    if (anySheetOpen) {
      clearHideTimer();
      setHudAwake(true);
      return;
    }
    scheduleAutoHide(AUTO_HIDE_AFTER_START_MS);
    return clearHideTimer;
  }, [isRunning, anySheetOpen, zenMode, clearHideTimer, scheduleAutoHide, setHudAwake]);

  // 点击/轻触/移动鼠标唤醒极简控制栏
  const wakeHud = useCallback(() => {
    if (!isRunning || anySheetOpen) return;
    setHudAwake(true);
    scheduleAutoHide(AUTO_HIDE_AFTER_WAKE_MS);
  }, [isRunning, anySheetOpen, scheduleAutoHide, setHudAwake]);

  const showFullChrome = !isRunning && !zenMode;
  const hudVisible = !isRunning ? !zenMode : hudAwake || anySheetOpen;

  const handleToggleCompanion = () => {
    const next = !showCompanion;
    setShowCompanion(next);
    writeStorage(`${STORAGE_KEYS.ui}.companion`, next);
    triggerTactile('detent');
  };

  const handlePrimaryAction = () => {
    if (isRunning) {
      pause();
      triggerTactile('press');
      return;
    }
    if (snapshot.status === 'paused') {
      resume();
      setRippleNonce((n) => n + 1);
      triggerTactile('press');
      return;
    }
    start();
    setRippleNonce((n) => n + 1);
    triggerTactile('press');
    if (soundChimeEnabled) playChime('start');
  };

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

  // 运行态极简控制栏（点击唤醒后浮现）
  const controlsBlock = (
    <div
      className={cn(
        'flex items-center justify-center gap-3 transition-all duration-500 ease-out',
        hudVisible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-3 pointer-events-none',
      )}
    >
      {!isIdle && (
        <Button
          variant="subtle"
          size="icon"
          onClick={(e) => {
            e.stopPropagation();
            reset();
            triggerTactile('reset');
          }}
          aria-label="重置计时"
          title="重置 (R)"
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
      )}

      <Button
        variant={isRunning ? 'secondary' : 'primary'}
        size="lg"
        onClick={(e) => {
          e.stopPropagation();
          handlePrimaryAction();
        }}
        className="min-w-[148px]"
      >
        {isRunning ? (
          <>
            <Pause className="h-4 w-4 fill-current" />
            <span>暂停</span>
          </>
        ) : snapshot.status === 'paused' ? (
          <>
            <Play className="h-4 w-4 fill-current" />
            <span>继续</span>
          </>
        ) : (
          <>
            <Play className="h-4 w-4 fill-current" />
            <span>{snapshot.phase === 'focus' ? '开始专注' : '开始休息'}</span>
          </>
        )}
      </Button>

      {!isIdle && view.isStopwatch ? (
        <Button
          variant="subtle"
          size="icon"
          onClick={(e) => {
            e.stopPropagation();
            handleCompleteFlow();
          }}
          aria-label="结束并记录心流"
          title="结束并记录"
        >
          <Check className="h-4 w-4 text-[var(--accent-break)]" />
        </Button>
      ) : !isIdle ? (
        <Button
          variant="subtle"
          size="icon"
          onClick={(e) => {
            e.stopPropagation();
            skip();
            triggerTactile('detent');
          }}
          aria-label="跳过当前阶段"
          title="跳过到下一阶段"
        >
          <SkipForward className="h-4 w-4" />
        </Button>
      ) : null}
    </div>
  );

  // 克制底部工具条：空闲仅保留核心 3 项（声景 / 表盘 / 呼吸），运行唤醒仅保留声景与表盘
  const utilityBar = (
    <div
      className={cn(
        'flex items-center justify-center gap-1.5 flex-wrap transition-all duration-500 ease-out',
        hudVisible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-2 pointer-events-none',
      )}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          triggerTactile('detent');
          setSoundSheetOpen(true);
        }}
        className={cn(
          'inline-flex items-center gap-2 min-h-[36px] px-3.5 rounded-full text-xs border cursor-pointer transition-all',
          soundEnabled
            ? 'surface-panel border-[var(--hairline-strong)] text-[var(--ink-1)]'
            : 'border-transparent text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)]',
        )}
      >
        {soundEnabled ? (
          <span className="inline-flex items-end gap-[2px] h-3">
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className="w-[2px] h-full rounded-full bg-[var(--accent-break)] animate-level"
                style={{ animationDelay: `${idx * 0.22}s` }}
              />
            ))}
          </span>
        ) : (
          <AudioLines className="h-3.5 w-3.5" />
        )}
        声景
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          triggerTactile('detent');
          setClockPickerOpen(true);
        }}
        className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full text-xs text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)] cursor-pointer transition-colors"
        title="切换表盘样式 (C)"
      >
        <Watch className="h-3.5 w-3.5" />
        表盘
      </button>

      {!isRunning && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerTactile('detent');
            setBreathingOpen(true);
          }}
          className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full text-xs text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)] cursor-pointer transition-colors"
        >
          <Wind className="h-3.5 w-3.5" />
          呼吸
        </button>
      )}

      {!isRunning && supportsPiP && !isLandscapePhone && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void handleTogglePiP();
          }}
          className="hidden sm:inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full text-xs text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)] cursor-pointer transition-colors"
          title="悬浮迷你计时窗"
        >
          <PictureInPicture2 className="h-3.5 w-3.5" />
          悬浮窗
        </button>
      )}

      {showFullChrome && formFactor === 'desktop' && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleCompanion();
          }}
          className={cn(
            'hidden xl:inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full text-xs cursor-pointer transition-colors',
            showCompanion
              ? 'surface-panel text-[var(--ink-1)] border border-[var(--hairline-strong)]'
              : 'text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)]',
          )}
        >
          <PanelRight className="h-3.5 w-3.5" />
          搭档栏
        </button>
      )}
    </div>
  );

  // 点击屏幕空白或移动鼠标唤醒 HUD
  const interactionHandlers = {
    onPointerDown: () => {
      if (isRunning && !hudAwake) {
        wakeHud();
      } else if (isRunning && hudAwake) {
        scheduleAutoHide(AUTO_HIDE_AFTER_WAKE_MS);
      }
    },
    onMouseMove: (event: React.MouseEvent) => {
      if (formFactor === 'desktop' && isRunning && (Math.abs(event.movementX) > 2 || Math.abs(event.movementY) > 2)) {
        wakeHud();
      }
    },
  };

  // 横屏桌面时钟模式
  if (isLandscapePhone) {
    return (
      <div
        {...interactionHandlers}
        className="relative flex flex-row items-center justify-center gap-6 lg:gap-10 min-h-full w-full px-5 py-3"
      >
        <div className="relative shrink-0">
          {rippleNonce > 0 && (
            <span
              key={rippleNonce}
              className="start-ripple pointer-events-none absolute inset-0 rounded-full border border-[var(--accent)]/60"
            />
          )}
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
            compact
            onAdjust={adjustDuration}
            onSetMinutes={setDurationMinutes}
          />
        </div>

        <div className="flex flex-col items-center gap-4 min-w-[230px] max-w-[330px]">
          <div
            className={cn(
              'flex flex-col items-center gap-2.5 transition-all duration-500',
              showFullChrome ? 'opacity-100' : 'opacity-0 pointer-events-none h-0 overflow-hidden',
            )}
          >
            <ModeSelector
              mode={snapshot.mode}
              phase={snapshot.phase}
              disabled={!isIdle}
              onSelectMode={selectMode}
              onSelectPhase={selectPhase}
            />
            <ActiveTaskPill />
          </div>
          {controlsBlock}
          {utilityBar}
        </div>

        <BreathingModal open={breathingOpen} onClose={() => setBreathingOpen(false)} />
        <ClockStyleSheet
          open={clockPickerOpen}
          value={clockFace}
          onSelect={setClockFace}
          onClose={() => setClockPickerOpen(false)}
        />
        <SoundQuickSheet open={soundSheetOpen} onClose={() => setSoundSheetOpen(false)} />
      </div>
    );
  }

  return (
    <div {...interactionHandlers} className="flex min-h-full w-full justify-center">
      <div className="relative flex-1 flex flex-col items-center justify-center min-h-full px-4 py-4 sm:py-6">
        {/* 顶部模式与意图（专注开始后柔和淡出，保持占位避免表盘跳动） */}
        <div
          className={cn(
            'flex flex-col items-center gap-2.5 sm:gap-3 mb-4 sm:mb-6 transition-all duration-500 ease-out',
            showFullChrome
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 -translate-y-2 pointer-events-none',
          )}
        >
          <ModeSelector
            mode={snapshot.mode}
            phase={snapshot.phase}
            disabled={!isIdle}
            onSelectMode={selectMode}
            onSelectPhase={selectPhase}
          />
          <ActiveTaskPill />
        </div>

        {/* 核心钟表（点击任意区域即可唤醒控制栏） */}
        <div className="relative flex items-center justify-center w-full">
          {rippleNonce > 0 && (
            <span
              key={rippleNonce}
              className="start-ripple pointer-events-none absolute w-[260px] h-[260px] sm:w-[320px] sm:h-[320px] rounded-full border border-[var(--accent)]/55"
            />
          )}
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
            onAdjust={adjustDuration}
            onSetMinutes={setDurationMinutes}
          />
        </div>

        {/* 控制按钮（专注开始后隐去，轻触唤醒） */}
        <div className="mt-4 sm:mt-6">{controlsBlock}</div>

        {/* 底部轻量入口 */}
        <div className="mt-4 sm:mt-6">{utilityBar}</div>

        {/* 极简轻触唤醒提示（仅运行且 HUD 隐藏时微弱出现） */}
        <div
          className={cn(
            'h-5 mt-3 text-[11px] text-[var(--ink-3)] tracking-wider transition-opacity duration-700 pointer-events-none',
            isRunning && !hudAwake ? 'opacity-50' : 'opacity-0',
          )}
        >
          {formFactor === 'desktop' ? '移动鼠标或点击唤醒控制' : '轻触屏幕唤醒控制'}
        </div>

        {showFullChrome && formFactor === 'desktop' && (
          <div className="hidden lg:flex items-center gap-3.5 text-[11px] text-[var(--ink-3)] mt-2 flex-wrap justify-center">
            <span className="inline-flex items-center gap-1.5">
              <kbd className="kbd-cap">Space</kbd> 开始/暂停
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="kbd-cap">C</kbd> 换表盘
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="kbd-cap">M</kbd> 声景
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="kbd-cap">1–4</kbd> 切页
            </span>
          </div>
        )}

        <BreathingModal open={breathingOpen} onClose={() => setBreathingOpen(false)} />
        <ClockStyleSheet
          open={clockPickerOpen}
          value={clockFace}
          onSelect={setClockFace}
          onClose={() => setClockPickerOpen(false)}
        />
        <SoundQuickSheet open={soundSheetOpen} onClose={() => setSoundSheetOpen(false)} />
      </div>

      {showFullChrome && showCompanion && formFactor === 'desktop' && <FocusCompanionPanel />}
    </div>
  );
}
