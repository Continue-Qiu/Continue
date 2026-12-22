import {
  AudioLines,
  Check,
  PanelRight,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  Watch,
  Wind,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { getModePreset } from '@/domain/engine/timerEngine';
import { BreathingModal } from '@/features/focus/components/BreathingModal';
import { ClockFaceRenderer } from '@/features/focus/components/clocks/ClockFaceRenderer';
import { ClockStyleSheet } from '@/features/focus/components/clocks/ClockStyleSheet';
import { FocusCompanionPanel } from '@/features/focus/components/FocusCompanionPanel';
import { SessionSheet, SessionStatusLine } from '@/features/focus/components/SessionSetup';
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
import { useToastStore } from '@/shared/store/useToastStore';
import { cn } from '@/shared/utils/cn';

interface FocusViewProps {
  formFactor: DeviceFormFactor;
  useBottomNav?: boolean;
}

const AUTO_HIDE_AFTER_START_MS = 2200;
const AUTO_HIDE_AFTER_WAKE_MS = 4500;

function resolveStagePadding(
  formFactor: DeviceFormFactor,
  useBottomNav: boolean,
): { top: string; bottom: string } {
  if (useBottomNav) {
    return formFactor === 'tablet'
      ? { top: '62px', bottom: '104px' }
      : { top: '54px', bottom: '92px' };
  }
  if (formFactor === 'phone-landscape') {
    return { top: '12px', bottom: '12px' };
  }
  if (formFactor === 'tablet') {
    return { top: '26px', bottom: '36px' };
  }
  return { top: '74px', bottom: '36px' };
}

interface DockButtonProps {
  label: string;
  title?: string;
  icon: ReactNode;
  onClick: () => void;
  on?: boolean;
  dot?: boolean;
  className?: string;
}

function DockButton({ label, title, icon, onClick, on, dot, className }: DockButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={title ?? label}
      data-on={on ? 'true' : undefined}
      className={cn('dock-btn', className)}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      {icon}
      {dot && <span className="dock-btn-dot" />}
    </button>
  );
}

export function FocusView({ formFactor, useBottomNav = false }: FocusViewProps) {
  const [breathingOpen, setBreathingOpen] = useState(false);
  const [clockPickerOpen, setClockPickerOpen] = useState(false);
  const [soundSheetOpen, setSoundSheetOpen] = useState(false);
  const [sessionSheetOpen, setSessionSheetOpen] = useState(false);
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
  const isPaused = snapshot.status === 'paused';
  const isIdle = snapshot.status === 'idle';
  const isLandscapePhone = formFactor === 'phone-landscape';
  const isDesktop = formFactor === 'desktop';
  const supportsPiP = platform.getCapabilities().supportsDocumentPiP;
  const anySheetOpen = breathingOpen || clockPickerOpen || soundSheetOpen || sessionSheetOpen;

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

  const wakeHud = useCallback(() => {
    if (!isRunning || anySheetOpen) return;
    setHudAwake(true);
    scheduleAutoHide(AUTO_HIDE_AFTER_WAKE_MS);
  }, [isRunning, anySheetOpen, scheduleAutoHide, setHudAwake]);

  const hudVisible = !isRunning ? !zenMode : hudAwake || anySheetOpen;
  const statusDimmed = (isRunning && !hudVisible) || zenMode;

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
    if (isPaused) {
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

  const openSheet = (open: (value: boolean) => void) => {
    triggerTactile('detent');
    open(true);
  };

  // ---------- 悬浮胶囊 Dock ----------
  const soundButton = (
    <DockButton
      label={soundEnabled ? '声景（播放中）' : '声景'}
      title="声景 (M 静音)"
      on={soundEnabled}
      onClick={() => openSheet(setSoundSheetOpen)}
      icon={
        soundEnabled ? (
          <span className="inline-flex items-end gap-[2.5px] h-4">
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className="w-[2.5px] h-full rounded-full bg-current animate-level"
                style={{ animationDelay: `${idx * 0.22}s` }}
              />
            ))}
          </span>
        ) : (
          <AudioLines className="h-[18px] w-[18px]" />
        )
      }
    />
  );

  const clockButton = (
    <DockButton
      label="表盘样式"
      title="切换表盘 (C)"
      onClick={() => openSheet(setClockPickerOpen)}
      icon={<Watch className="h-[18px] w-[18px]" />}
    />
  );

  const primaryButton = (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        handlePrimaryAction();
      }}
      title="开始 / 暂停 (Space)"
      className={cn(
        'inline-flex items-center justify-center gap-2 h-12 px-6 mx-1 rounded-full text-sm font-medium cursor-pointer select-none transition-all duration-200 ease-out active:scale-[0.97]',
        isLandscapePhone ? 'min-w-[120px]' : 'min-w-[132px] sm:min-w-[156px]',
        isRunning
          ? 'bg-[var(--surface-2)] text-[var(--ink-1)] border border-[var(--hairline-strong)] hover:bg-[var(--surface-3)]'
          : 'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_8px_20px_-8px_var(--accent)]',
      )}
    >
      {isRunning ? (
        <>
          <Pause className="h-4 w-4 fill-current" />
          <span>暂停</span>
        </>
      ) : isPaused ? (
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
    </button>
  );

  const leftGroup = isIdle ? (
    <>
      {soundButton}
      {clockButton}
    </>
  ) : (
    <>
      {soundButton}
      <DockButton
        label="重置计时"
        title="重置 (R)"
        onClick={() => {
          reset();
          triggerTactile('reset');
        }}
        icon={<RotateCcw className="h-[18px] w-[18px]" />}
      />
    </>
  );

  const rightGroup = isIdle ? (
    <>
      <DockButton
        label="呼吸引导"
        onClick={() => openSheet(setBreathingOpen)}
        icon={<Wind className="h-[18px] w-[18px]" />}
      />
      <DockButton
        label="本次专注设置"
        title="模式 · 标签 · 意图"
        onClick={() => openSheet(setSessionSheetOpen)}
        icon={<SlidersHorizontal className="h-[18px] w-[18px]" />}
      />
    </>
  ) : (
    <>
      {view.isStopwatch ? (
        <DockButton
          label="结束并记录心流"
          onClick={handleCompleteFlow}
          icon={<Check className="h-[18px] w-[18px] text-[var(--accent-break)]" />}
        />
      ) : (
        <DockButton
          label="跳过当前阶段"
          onClick={() => {
            skip();
            triggerTactile('detent');
          }}
          icon={<SkipForward className="h-[18px] w-[18px]" />}
        />
      )}
      {clockButton}
    </>
  );

  const desktopExtras =
    isIdle && isDesktop && !zenMode ? (
      <>
        {supportsPiP && (
          <DockButton
            label="悬浮迷你计时窗"
            className="hidden sm:inline-flex"
            onClick={() => void handleTogglePiP()}
            icon={<PictureInPicture2 className="h-[18px] w-[18px]" />}
          />
        )}
        <DockButton
          label={showCompanion ? '收起搭档栏' : '展开搭档栏'}
          className="hidden xl:inline-flex"
          on={showCompanion}
          dot={showCompanion}
          onClick={handleToggleCompanion}
          icon={<PanelRight className="h-[18px] w-[18px]" />}
        />
      </>
    ) : null;

  const dock = (
    <div className="relative flex items-center justify-center">
      <div
        className={cn(
          'focus-dock inline-flex items-center gap-0.5 p-1.5 rounded-full transition-all duration-500 ease-out',
          hudVisible
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 translate-y-4 scale-[0.97] pointer-events-none',
        )}
      >
        {leftGroup}
        {primaryButton}
        {rightGroup}
        {desktopExtras && <span className="hidden sm:block w-px h-6 bg-[var(--hairline)] mx-1" />}
        {desktopExtras}
      </div>

      {/* 控制层休眠时，原位浮现极淡的唤醒提示 */}
      <span
        className={cn(
          'absolute inset-0 flex items-center justify-center text-[11px] tracking-[0.2em] text-[var(--ink-3)] pointer-events-none transition-opacity duration-700',
          isRunning && !hudVisible && !zenMode ? 'opacity-45 delay-500' : 'opacity-0',
        )}
      >
        {isDesktop ? '移动鼠标唤醒控制' : '轻触屏幕唤醒控制'}
      </span>
    </div>
  );

  const statusLine = (
    <SessionStatusLine
      mode={snapshot.mode}
      phase={snapshot.phase}
      dimmed={statusDimmed}
      onOpen={() => setSessionSheetOpen(true)}
    />
  );

  const clock = (compact: boolean) => (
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
      onAdjust={adjustDuration}
      onSetMinutes={setDurationMinutes}
    />
  );

  const sheets = (
    <>
      <BreathingModal open={breathingOpen} onClose={() => setBreathingOpen(false)} />
      <ClockStyleSheet
        open={clockPickerOpen}
        value={clockFace}
        onSelect={setClockFace}
        onClose={() => setClockPickerOpen(false)}
      />
      <SoundQuickSheet open={soundSheetOpen} onClose={() => setSoundSheetOpen(false)} />
      <SessionSheet
        open={sessionSheetOpen}
        onClose={() => setSessionSheetOpen(false)}
        mode={snapshot.mode}
        phase={snapshot.phase}
        locked={!isIdle}
        onSelectMode={selectMode}
        onSelectPhase={selectPhase}
      />
    </>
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
      if (
        isDesktop &&
        isRunning &&
        (Math.abs(event.movementX) > 2 || Math.abs(event.movementY) > 2)
      ) {
        wakeHud();
      }
    },
  };

  // 手机横屏：左钟表 + 右侧状态与 Dock
  if (isLandscapePhone) {
    return (
      <div
        {...interactionHandlers}
        className="relative flex flex-row items-center justify-center gap-6 lg:gap-10 h-full min-h-full w-full px-5 py-3"
      >
        <div className="relative shrink-0">
          {rippleNonce > 0 && (
            <span
              key={rippleNonce}
              className="start-ripple pointer-events-none absolute inset-0 rounded-full border border-[var(--accent)]/60"
            />
          )}
          {clock(true)}
        </div>

        <div className="flex flex-col items-center gap-5 min-w-[240px] max-w-[340px]">
          {statusLine}
          {dock}
        </div>

        {sheets}
      </div>
    );
  }

  const padding = resolveStagePadding(formFactor, useBottomNav);

  return (
    <div {...interactionHandlers} className="flex h-full min-h-full w-full justify-center">
      <div
        className="relative flex-1 flex flex-col items-center justify-between h-full min-h-full px-4"
        style={{ paddingTop: padding.top, paddingBottom: padding.bottom }}
      >
        {/* 顶部：一行细字状态（模式 · 阶段 · 意图） */}
        <header className="shrink-0 h-11 flex items-center justify-center w-full">
          {statusLine}
        </header>

        {/* 中央：放大的主视觉钟表 */}
        <div className="relative flex-1 min-h-0 w-full flex items-center justify-center py-3 sm:py-5">
          {rippleNonce > 0 && (
            <span
              key={rippleNonce}
              className="start-ripple pointer-events-none absolute w-[300px] h-[300px] sm:w-[420px] sm:h-[420px] rounded-full border border-[var(--accent)]/55"
            />
          )}
          {clock(false)}
        </div>

        {/* 底部：悬浮胶囊 Dock */}
        <footer className="shrink-0 w-full flex justify-center">{dock}</footer>

        {sheets}
      </div>

      {!isRunning && !zenMode && showCompanion && isDesktop && <FocusCompanionPanel />}
    </div>
  );
}
