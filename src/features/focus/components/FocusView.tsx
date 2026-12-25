import {
  AudioLines,
  Check,
  LayoutGrid,
  Maximize2,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Watch,
  Wind,
} from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { EffectiveNavLayout } from '@/app/AppShell';
import { getModePreset } from '@/domain/engine/timerEngine';
import type { DockItemId } from '@/domain/models/focus';
import { BreathingModal } from '@/features/focus/components/BreathingModal';
import { ClockFaceRenderer } from '@/features/focus/components/clocks/ClockFaceRenderer';
import { ClockStyleSheet } from '@/features/focus/components/clocks/ClockStyleSheet';
import { LayoutStudioSheet } from '@/features/focus/components/LayoutStudioSheet';
import { SessionSheet } from '@/features/focus/components/SessionSetup';
import { SoundQuickSheet } from '@/features/focus/components/SoundQuickSheet';
import { useTimerDisplay } from '@/features/focus/hooks/useTimerTicker';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { playChime } from '@/infrastructure/audio/chimePlayer';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { platform } from '@/platform';
import type { DeviceFormFactor } from '@/platform/types';
import { MotionIcon, type IconMotionVariant } from '@/shared/components/MotionIcon';
import { useToastStore } from '@/shared/store/useToastStore';
import { cn } from '@/shared/utils/cn';

interface FocusViewProps {
  formFactor: DeviceFormFactor;
  effectiveNav: EffectiveNavLayout;
}

const AUTO_HIDE_AFTER_WAKE_MS = 2800;
const AUTO_SNAP_IDLE_MS = 3200;

function resolveStagePadding(
  formFactor: DeviceFormFactor,
  effectiveNav: EffectiveNavLayout,
): { top: string; bottom: string } {
  if (effectiveNav === 'bottom') {
    return formFactor === 'tablet' || formFactor === 'desktop'
      ? { top: '24px', bottom: '92px' }
      : { top: '20px', bottom: '86px' };
  }
  if (effectiveNav === 'top') {
    return { top: '62px', bottom: '28px' };
  }
  if (formFactor === 'phone-landscape') {
    return { top: '6px', bottom: '6px' };
  }
  return { top: '20px', bottom: '24px' };
}

interface DockButtonProps {
  label: string;
  title?: string;
  icon: ReactNode;
  onClick: (button: HTMLButtonElement) => void;
  on?: boolean;
  dot?: boolean;
  motion?: IconMotionVariant;
  className?: string;
  dialog?: { id: string; open: boolean };
}

function DockButton({
  label,
  title,
  icon,
  onClick,
  on,
  dot,
  motion = 'pop',
  className,
  dialog,
}: DockButtonProps) {
  const [burst, setBurst] = useState(0);

  return (
    <button
      type="button"
      aria-label={label}
      aria-haspopup={dialog ? 'dialog' : undefined}
      aria-expanded={dialog?.open}
      aria-controls={dialog?.open ? dialog.id : undefined}
      title={title ?? label}
      data-on={on ? 'true' : undefined}
      className={cn('group dock-btn', className)}
      onKeyDown={dialog ? (event) => {
        if (event.key === ' ' || event.key === 'Enter') event.stopPropagation();
      } : undefined}
      onClick={(event) => {
        event.stopPropagation();
        setBurst((n) => n + 1);
        onClick(event.currentTarget);
      }}
    >
      <MotionIcon burstKey={burst} variant={motion} showHalo>
        {icon}
      </MotionIcon>
      {dot && <span className="dock-btn-dot" />}
    </button>
  );
}

export function FocusView({ formFactor, effectiveNav }: FocusViewProps) {
  const [breathingOpen, setBreathingOpen] = useState(false);
  const [clockPickerOpen, setClockPickerOpen] = useState(false);
  const [soundSheetOpen, setSoundSheetOpen] = useState(false);
  const soundSheetId = useId();
  const soundSheetTrigger = useRef<HTMLButtonElement | null>(null);
  const [sessionSheetOpen, setSessionSheetOpen] = useState(false);
  const [layoutSheetOpen, setLayoutSheetOpen] = useState(false);
  const [primaryBurst, setPrimaryBurst] = useState(0);

  const snapshot = useFocusStore((state) => state.snapshot);
  const zenMode = useFocusStore((state) => state.zenMode);
  const setZenMode = useFocusStore((state) => state.setZenMode);
  const hudAwake = useFocusStore((state) => state.hudAwake);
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
  const showQuickAdjust = useSettingsStore((state) => state.showQuickAdjust);
  const showFocusDock = useSettingsStore((state) => state.showFocusDock);
  const dockItems = useSettingsStore((state) => state.dockItems);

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
    breathingOpen || clockPickerOpen || soundSheetOpen || sessionSheetOpen || layoutSheetOpen;

  // 自动隐藏（专注运行态）与无操作自动吸附（空闲态）
  const hideTimerRef = useRef<number | null>(null);
  const snapTimerRef = useRef<number | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const clearSnapTimer = useCallback(() => {
    if (snapTimerRef.current !== null) {
      window.clearTimeout(snapTimerRef.current);
      snapTimerRef.current = null;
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

  const scheduleIdleSnap = useCallback(() => {
    clearSnapTimer();
    snapTimerRef.current = window.setTimeout(() => {
      const st = useFocusStore.getState();
      if (st.snapshot.status !== 'running' && !st.zenMode) {
        setIdleSnapped(true);
      }
    }, AUTO_SNAP_IDLE_MS);
  }, [clearSnapTimer, setIdleSnapped]);

  useEffect(() => {
    if (isRunning) {
      clearSnapTimer();
      setIdleSnapped(false);
      if (anySheetOpen) {
        clearHideTimer();
        setHudAwake(true);
        return;
      }
      if (hudAwake) {
        scheduleAutoHide(AUTO_HIDE_AFTER_WAKE_MS);
      }
      return clearHideTimer;
    }

    clearHideTimer();
    if (!zenMode) setHudAwake(true);

    if (anySheetOpen || zenMode) {
      clearSnapTimer();
      setIdleSnapped(false);
      return;
    }

    scheduleIdleSnap();
    return () => {
      clearHideTimer();
      clearSnapTimer();
    };
  }, [
    isRunning,
    hudAwake,
    anySheetOpen,
    zenMode,
    clearHideTimer,
    clearSnapTimer,
    scheduleAutoHide,
    scheduleIdleSnap,
    setHudAwake,
    setIdleSnapped,
  ]);

  const wakeHud = useCallback(() => {
    if (anySheetOpen) return;
    if (zenMode) {
      setZenMode(false);
      setHudAwake(true);
      setIdleSnapped(false);
      return;
    }
    if (!isRunning) {
      setIdleSnapped(false);
      scheduleIdleSnap();
      return;
    }
    setHudAwake(true);
    scheduleAutoHide(AUTO_HIDE_AFTER_WAKE_MS);
  }, [
    isRunning,
    anySheetOpen,
    zenMode,
    setZenMode,
    scheduleAutoHide,
    scheduleIdleSnap,
    setHudAwake,
    setIdleSnapped,
  ]);

  const hudVisible = !isRunning ? !zenMode : hudAwake || anySheetOpen;
  const dockSnapped = !isRunning && !zenMode && !anySheetOpen && idleSnapped;

  const handlePrimaryAction = () => {
    setPrimaryBurst((n) => n + 1);
    if (isRunning) {
      pause();
      triggerTactile('press');
      return;
    }
    if (isPaused) {
      resume();
      triggerTactile('press');
      return;
    }
    start();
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

  // ---------- 可自由增减与排序的快捷 Dock 按钮渲染器 ----------
  const renderCustomDockItem = (itemId: DockItemId): ReactNode => {
    switch (itemId) {
      case 'sound':
        return (
          <DockButton
            key="sound"
            label={soundEnabled ? '打开声景轮盘（播放中）' : '打开声景轮盘'}
            title="打开声景轮盘 (M 静音)"
            dialog={{ id: soundSheetId, open: soundSheetOpen }}
            on={soundEnabled}
            motion="wave"
            onClick={openSoundSheet}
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
      case 'clock':
        return (
          <DockButton
            key="clock"
            label="表盘样式"
            title="切换表盘 (C)"
            motion="swing"
            onClick={() => openSheet(setClockPickerOpen)}
            icon={<Watch className="h-[18px] w-[18px]" />}
          />
        );
      case 'breathe':
        return (
          <DockButton
            key="breathe"
            label="呼吸引导"
            motion="pop"
            onClick={() => openSheet(setBreathingOpen)}
            icon={<Wind className="h-[18px] w-[18px]" />}
          />
        );
      case 'setup':
        return (
          <DockButton
            key="setup"
            label="本次专注设置"
            title="模式 · 标签 · 意图"
            motion="rotate"
            onClick={() => openSheet(setSessionSheetOpen)}
            icon={<SlidersHorizontal className="h-[18px] w-[18px]" />}
          />
        );
      case 'layout':
        return (
          <DockButton
            key="layout"
            label="界面与布局工坊"
            title="自定义导航 · 玻璃 · 布局"
            motion="pop"
            onClick={() => openSheet(setLayoutSheetOpen)}
            icon={<LayoutGrid className="h-[17px] w-[17px]" />}
          />
        );
      case 'zen':
        return (
          <DockButton
            key="zen"
            label={zenMode ? '退出沉浸' : '纯粹沉浸'}
            title="纯粹沉浸 (F)"
            on={zenMode}
            motion="pop"
            onClick={() => {
              triggerTactile('toggle');
              setZenMode(!zenMode);
            }}
            icon={<Maximize2 className="h-[17px] w-[17px]" />}
          />
        );
      case 'pip':
        if (!supportsPiP) return null;
        return (
          <DockButton
            key="pip"
            label="悬浮迷你计时窗"
            motion="rise"
            onClick={() => void handleTogglePiP()}
            icon={<PictureInPicture2 className="h-[18px] w-[18px]" />}
          />
        );
    }
  };

  const enabledIdleDockNodes = dockItems
    .map((id) => renderCustomDockItem(id))
    .filter((node): node is ReactNode => node !== null);

  const splitIndex = Math.ceil(enabledIdleDockNodes.length / 2);
  const idleLeftNodes = enabledIdleDockNodes.slice(0, splitIndex);
  const idleRightNodes = enabledIdleDockNodes.slice(splitIndex);

  const primaryButton = (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        handlePrimaryAction();
      }}
      aria-label={isRunning ? '暂停' : isPaused ? '继续' : '开始专注'}
      title="开始 / 暂停 (Space)"
      className={cn(
        'group inline-flex items-center justify-center h-12 w-14 mx-1 rounded-full cursor-pointer select-none transition-all duration-200 ease-out active:scale-[0.93]',
        isRunning
          ? 'surface-panel text-[var(--ink-1)]'
          : 'bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]',
      )}
    >
      <MotionIcon burstKey={primaryBurst} variant="pop">
        {isRunning ? (
          <Pause className="h-4 w-4 fill-current" />
        ) : (
          <Play className="h-4 w-4 fill-current" />
        )}
      </MotionIcon>
    </button>
  );

  const activeLeftGroup = (
    <DockButton
      label="重置计时"
      title="重置 (R)"
      motion="spin-ccw"
      onClick={() => {
        reset();
        triggerTactile('reset');
      }}
      icon={<RotateCcw className="h-[18px] w-[18px]" />}
    />
  );

  const activeRightGroup = view.isStopwatch ? (
    <DockButton
      label="结束并记录"
      motion="pop"
      onClick={handleCompleteFlow}
      icon={<Check className="h-[18px] w-[18px] text-[var(--accent-break)]" />}
    />
  ) : null;

  const dock = showFocusDock ? (
    <div className="relative flex items-center justify-center">
      <div
        className={cn(
          'focus-dock inline-flex items-center gap-0.5 p-1.5 rounded-full transition-all duration-450 ease-out max-w-[95vw]',
          !hudVisible || dockSnapped
            ? 'opacity-0 translate-y-6 scale-[0.94] pointer-events-none'
            : 'opacity-100 translate-y-0 scale-100',
        )}
      >
        {isIdle ? idleLeftNodes : activeLeftGroup}
        {primaryButton}
        {isIdle ? idleRightNodes : activeRightGroup}
      </div>

      {/* 空闲态无操作自动吸附至底缘的极细磁吸把手（轻触或悬停立即弹回） */}
      {dockSnapped && !isRunning && (
        <button
          type="button"
          aria-label="展开控制栏"
          onPointerEnter={wakeHud}
          onClick={(event) => {
            event.stopPropagation();
            wakeHud();
          }}
          className="fixed bottom-1.5 left-1/2 -translate-x-1/2 z-40 flex items-center justify-center h-6 w-20 cursor-pointer"
        >
          <span className="h-[3.5px] w-11 rounded-full bg-[var(--ink-3)]/45 transition-all hover:w-14 hover:bg-[var(--ink-2)]" />
        </button>
      )}
    </div>
  ) : (
    <div
      className={cn(
        'flex items-center gap-2 transition-all duration-450',
        !hudVisible || dockSnapped
          ? 'opacity-0 translate-y-5 pointer-events-none'
          : 'opacity-100 translate-y-0',
      )}
    >
      {primaryButton}
      <DockButton
        label="打开布局工坊"
        className="ios-glass-nav"
        onClick={() => openSheet(setLayoutSheetOpen)}
        icon={<LayoutGrid className="h-4 w-4" />}
      />
    </div>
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
      showQuickAdjust={showQuickAdjust}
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

  const interactionHandlers = {
    onPointerDown: () => {
      wakeHud();
    },
    onMouseMove: (event: React.MouseEvent) => {
      if (
        isDesktop &&
        (Math.abs(event.movementX) > 2 || Math.abs(event.movementY) > 2)
      ) {
        wakeHud();
      }
    },
    onWheel: () => {
      wakeHud();
    },
  };

  // 1. 手机横屏桌面时钟布局（StandBy 待机巨幕表盘走居中全铺巨幕布局，占满视觉中心）
  if (isLandscapePhone && clockFace !== 'standby') {
    return (
      <div
        {...interactionHandlers}
        className="relative flex flex-row items-center justify-center gap-6 lg:gap-10 h-full min-h-full w-full px-5 py-3"
      >
        <div className="relative shrink-0">
          {clock(true)}
        </div>

        <div className="flex flex-col items-center gap-5 min-w-[240px] max-w-[340px]">
          {dock}
        </div>

        {sheets}
      </div>
    );
  }

  const padding = resolveStagePadding(formFactor, effectiveNav);

  // 2. 专注主舞台（无论极简、默认或分栏设定，专注主页均严格不显示任何文字、进度条或圆点）
  return (
    <div {...interactionHandlers} className="flex h-full min-h-full w-full justify-center">
      <div
        className="relative flex-1 flex flex-col items-center justify-between h-full min-h-full px-4"
        style={{ paddingTop: padding.top, paddingBottom: padding.bottom }}
      >
        {!(isLandscapePhone && clockFace === 'standby') && (
          <div className={cn('shrink-0 w-full', isLandscapePhone ? 'h-2' : 'h-6')} />
        )}

        {/* 中央：主视觉钟表（零文字、零进度条、零多余圆点） */}
        <div
          className={cn(
            'relative flex-1 min-h-0 w-full flex items-center justify-center',
            isLandscapePhone ? 'py-0' : 'py-1 sm:py-3',
          )}
        >
          {clock(false)}
        </div>

        {/* 底部：控制胶囊（无操作自动吸附至底缘，专注运行时完全退隐） */}
        <footer className="shrink-0 w-full flex justify-center">{dock}</footer>

        {sheets}
      </div>
    </div>
  );
}
