import {
  Check,
  Maximize2,
  Minimize2,
  PanelRight,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  SkipForward,
  Watch,
  Wind,
} from 'lucide-react';
import { useState } from 'react';
import { getModePreset } from '@/domain/engine/timerEngine';
import { ActiveTaskPill } from '@/features/focus/components/ActiveTaskPill';
import { BreathingModal } from '@/features/focus/components/BreathingModal';
import { ClockFaceRenderer } from '@/features/focus/components/clocks/ClockFaceRenderer';
import { ClockStyleSheet } from '@/features/focus/components/clocks/ClockStyleSheet';
import { FocusCompanionPanel } from '@/features/focus/components/FocusCompanionPanel';
import { ModeSelector } from '@/features/focus/components/ModeSelector';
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

export function FocusView({ formFactor }: FocusViewProps) {
  const [breathingOpen, setBreathingOpen] = useState(false);
  const [clockPickerOpen, setClockPickerOpen] = useState(false);
  const [showCompanion, setShowCompanion] = useState<boolean>(() =>
    readStorage<boolean>(`${STORAGE_KEYS.ui}.companion`, true),
  );

  const snapshot = useFocusStore((state) => state.snapshot);
  const zenMode = useFocusStore((state) => state.zenMode);
  const start = useFocusStore((state) => state.start);
  const pause = useFocusStore((state) => state.pause);
  const resume = useFocusStore((state) => state.resume);
  const reset = useFocusStore((state) => state.reset);
  const skip = useFocusStore((state) => state.skip);
  const selectMode = useFocusStore((state) => state.selectMode);
  const selectPhase = useFocusStore((state) => state.selectPhase);
  const adjustDuration = useFocusStore((state) => state.adjustDuration);
  const setDurationMinutes = useFocusStore((state) => state.setDurationMinutes);
  const toggleZenMode = useFocusStore((state) => state.toggleZenMode);
  const completeCurrentPhase = useFocusStore((state) => state.completeCurrentPhase);

  const soundChimeEnabled = useSettingsStore((state) => state.soundChimeEnabled);
  const customDurations = useSettingsStore((state) => state.customDurations);
  const clockFace = useSettingsStore((state) => state.clockFace);
  const setClockFace = useSettingsStore((state) => state.setClockFace);
  const soundEnabled = useSoundStore((state) => state.enabled);
  const toggleSound = useSoundStore((state) => state.toggleEnabled);
  const pushToast = useToastStore((state) => state.push);

  const { view, formattedTime, phaseLabel, activeTaskTitle } = useTimerDisplay();
  const modePreset = getModePreset(snapshot.mode);
  const cyclesTotal =
    snapshot.mode === 'custom'
      ? customDurations.cyclesBeforeLongBreak
      : modePreset.cyclesBeforeLongBreak;

  const isRunning = snapshot.status === 'running';
  const isIdle = snapshot.status === 'idle';
  const isLandscapePhone = formFactor === 'phone-landscape';
  const supportsPiP = platform.getCapabilities().supportsDocumentPiP;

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
        taskTitle: activeTaskTitle,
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

  const actionControls = (
    <div className="flex items-center justify-center gap-3">
      {!isIdle && (
        <Button
          variant="subtle"
          size="icon"
          onClick={() => {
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
        onClick={handlePrimaryAction}
        className="min-w-[152px]"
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
          onClick={handleCompleteFlow}
          aria-label="结束并记录心流"
          title="结束并记录"
        >
          <Check className="h-4 w-4 text-[var(--accent-break)]" />
        </Button>
      ) : !isIdle ? (
        <Button
          variant="subtle"
          size="icon"
          onClick={() => {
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

  const utilityBar = (
    <div className="flex items-center justify-center gap-1 flex-wrap">
      <button
        type="button"
        onClick={() => {
          triggerTactile('detent');
          void toggleSound();
        }}
        className={cn(
          'inline-flex items-center gap-2 min-h-[36px] px-3 rounded-lg text-xs border cursor-pointer transition-all',
          soundEnabled
            ? 'bg-[var(--surface-2)] border-[var(--hairline-strong)] text-[var(--ink-1)]'
            : 'bg-transparent border-transparent text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)]',
        )}
      >
        <span className="inline-flex items-end gap-[2px] h-3">
          {[0, 1, 2].map((idx) => (
            <span
              key={idx}
              className={cn(
                'w-[2px] rounded-full transition-colors',
                soundEnabled
                  ? 'h-full bg-[var(--accent-break)] animate-level'
                  : 'h-1.5 bg-current opacity-60',
              )}
              style={{ animationDelay: `${idx * 0.22}s` }}
            />
          ))}
        </span>
        {soundEnabled ? '声景开' : '声景'}
      </button>

      <button
        type="button"
        onClick={() => {
          triggerTactile('detent');
          setClockPickerOpen(true);
        }}
        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)] cursor-pointer transition-colors"
        title="切换表盘样式 (C)"
      >
        <Watch className="h-3.5 w-3.5" />
        表盘
      </button>

      <button
        type="button"
        onClick={() => {
          triggerTactile('detent');
          setBreathingOpen(true);
        }}
        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)] cursor-pointer transition-colors"
      >
        <Wind className="h-3.5 w-3.5" />
        呼吸
      </button>

      <button
        type="button"
        onClick={() => {
          triggerTactile('detent');
          toggleZenMode();
        }}
        className={cn(
          'inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs cursor-pointer transition-colors',
          zenMode
            ? 'bg-[var(--surface-2)] text-[var(--ink-1)] border border-[var(--hairline-strong)]'
            : 'text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)]',
        )}
        title="快捷键 F"
      >
        {zenMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        {zenMode ? '退出沉浸' : '沉浸'}
      </button>

      {supportsPiP && !isLandscapePhone && (
        <button
          type="button"
          onClick={() => void handleTogglePiP()}
          className="hidden sm:inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)] cursor-pointer transition-colors"
          title="悬浮迷你计时窗"
        >
          <PictureInPicture2 className="h-3.5 w-3.5" />
          悬浮窗
        </button>
      )}

      {!zenMode && formFactor === 'desktop' && (
        <button
          type="button"
          onClick={handleToggleCompanion}
          className={cn(
            'hidden xl:inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs cursor-pointer transition-colors',
            showCompanion
              ? 'bg-[var(--surface-2)] text-[var(--ink-1)] border border-[var(--hairline-strong)]'
              : 'text-[var(--ink-3)] hover:text-[var(--ink-2)] hover:bg-[var(--surface-1)]',
          )}
          title="展开/收起专注搭档栏"
        >
          <PanelRight className="h-3.5 w-3.5" />
          搭档栏
        </button>
      )}
    </div>
  );

  // 安卓手机横屏：左右分栏「博朗桌面时钟模式」
  if (isLandscapePhone) {
    return (
      <div className="relative flex flex-row items-center justify-center gap-6 lg:gap-10 min-h-full w-full px-5 py-3">
        <div className="shrink-0">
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

        <div className="flex flex-col items-center gap-4 min-w-[240px] max-w-[340px]">
          {!zenMode && (
            <>
              <ModeSelector
                mode={snapshot.mode}
                phase={snapshot.phase}
                disabled={!isIdle}
                onSelectMode={selectMode}
                onSelectPhase={selectPhase}
              />
              <ActiveTaskPill />
            </>
          )}
          {actionControls}
          {utilityBar}
        </div>

        <BreathingModal open={breathingOpen} onClose={() => setBreathingOpen(false)} />
        <ClockStyleSheet
          open={clockPickerOpen}
          value={clockFace}
          onSelect={setClockFace}
          onClose={() => setClockPickerOpen(false)}
        />
      </div>
    );
  }

  // 常规竖屏（手机 / 平板）与桌面单/双栏自适应工作台
  return (
    <div className="flex min-h-full w-full justify-center">
      <div className="relative flex-1 flex flex-col items-center justify-center min-h-full px-4 py-4 sm:py-6">
        <div
          className={cn(
            'flex flex-col items-center gap-2.5 sm:gap-3 mb-4 sm:mb-6 transition-all duration-300',
            zenMode && 'opacity-0 -translate-y-2 pointer-events-none h-0 mb-0 overflow-hidden',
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

        <div className="mt-4 sm:mt-6">{actionControls}</div>

        <div className="mt-5 sm:mt-7">{utilityBar}</div>

        {!zenMode && formFactor === 'desktop' && (
          <div className="hidden lg:flex items-center gap-3.5 text-[11px] text-[var(--ink-3)] mt-5 flex-wrap justify-center">
            <span className="inline-flex items-center gap-1.5">
              <kbd className="kbd-cap">Space</kbd> 开始/暂停
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="kbd-cap">C</kbd> 换表盘
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="kbd-cap">↑↓</kbd> 调时
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="kbd-cap">M</kbd> 声景
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="kbd-cap">F</kbd> 沉浸
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="kbd-cap">1–5</kbd> 切页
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
      </div>

      {/* 电脑宽屏可折叠搭档栏 */}
      {!zenMode && showCompanion && formFactor === 'desktop' && <FocusCompanionPanel />}
    </div>
  );
}
