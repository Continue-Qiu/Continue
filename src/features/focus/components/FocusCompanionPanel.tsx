import { Check } from 'lucide-react';
import { useMemo } from 'react';
import { CLOCK_FACES, FOCUS_TAGS, SOUND_PRESETS } from '@/domain/constants/presets';
import { calculateInsights } from '@/domain/engine/statsCalculator';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { GlassCard } from '@/shared/components/GlassCard';
import { cn } from '@/shared/utils/cn';

/**
 * 电脑宽屏专注搭档栏（>= 1280px，专注运行自动隐去）
 * 集成今日统计、8 套沉浸场景音一键切换、6 款钟表样式速切。
 */
export function FocusCompanionPanel() {
  const sessions = useFocusStore((state) => state.sessions);
  const theme = useSettingsStore((state) => state.theme);
  const clockFace = useSettingsStore((state) => state.clockFace);
  const setClockFace = useSettingsStore((state) => state.setClockFace);

  const activePresetId = useSoundStore((state) => state.activePresetId);
  const soundEnabled = useSoundStore((state) => state.enabled);
  const applyPreset = useSoundStore((state) => state.applyPreset);

  const summary = useMemo(() => calculateInsights(sessions, new Date(), FOCUS_TAGS), [sessions]);
  const isLight = theme === 'paper';

  return (
    <aside className="hidden xl:flex flex-col gap-4 w-[292px] shrink-0 py-6 pr-6">
      {/* 今日统计 */}
      <GlassCard className="p-4">
        <div className="text-[10px] font-medium tracking-[0.14em] uppercase text-[var(--ink-3)] mb-3">
          今日概览
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <div className="text-lg font-medium tabular-nums text-[var(--ink-1)] leading-none">
              {summary.todayMinutes}
              <span className="text-[10px] text-[var(--ink-3)] ml-0.5">m</span>
            </div>
            <div className="text-[10px] text-[var(--ink-3)] mt-1">时长</div>
          </div>
          <div>
            <div className="text-lg font-medium tabular-nums text-[var(--ink-1)] leading-none">
              {summary.todaySessions}
            </div>
            <div className="text-[10px] text-[var(--ink-3)] mt-1">轮次</div>
          </div>
          <div>
            <div className="text-lg font-medium tabular-nums text-[var(--ink-1)] leading-none">
              {summary.currentStreak}
              <span className="text-[10px] text-[var(--ink-3)] ml-0.5">d</span>
            </div>
            <div className="text-[10px] text-[var(--ink-3)] mt-1">连续</div>
          </div>
        </div>
      </GlassCard>

      {/* 场景音速切 */}
      <GlassCard className="p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-medium tracking-[0.14em] uppercase text-[var(--ink-3)]">
            氛围场景
          </span>
          <span className="text-[10px] text-[var(--ink-3)]">
            {soundEnabled ? '播放中' : '静音'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {SOUND_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            const [c1, c2, c3] = isLight ? preset.palette.light : preset.palette.dark;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  triggerTactile('detent');
                  void applyPreset(preset.id);
                }}
                className={cn(
                  'relative h-9 px-2.5 rounded-lg border text-left flex items-center gap-2 cursor-pointer transition-all',
                  active
                    ? 'bg-[var(--surface-2)] border-[var(--accent)]/65 text-[var(--ink-1)]'
                    : 'bg-transparent border-[var(--hairline)] text-[var(--ink-2)] hover:bg-[var(--surface-2)]/60',
                )}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full shrink-0 border border-white/15"
                  style={{
                    background: `radial-gradient(circle at 30% 30%, ${c1}, ${c3} 70%, ${c2})`,
                  }}
                />
                <span className="text-[11px] font-medium truncate">{preset.name}</span>
              </button>
            );
          })}
        </div>
      </GlassCard>

      {/* 钟表样式速切 */}
      <GlassCard className="p-4 space-y-2.5">
        <div className="text-[10px] font-medium tracking-[0.14em] uppercase text-[var(--ink-3)]">
          钟表样式
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {CLOCK_FACES.map((face) => {
            const active = clockFace === face.id;
            return (
              <button
                key={face.id}
                type="button"
                onClick={() => {
                  triggerTactile('detent');
                  setClockFace(face.id);
                }}
                className={cn(
                  'h-8 px-2.5 rounded-lg border text-left flex items-center justify-between gap-1 cursor-pointer transition-all',
                  active
                    ? 'bg-[var(--surface-2)] border-[var(--accent)]/65 text-[var(--ink-1)]'
                    : 'bg-transparent border-[var(--hairline)] text-[var(--ink-2)] hover:bg-[var(--surface-2)]/60',
                )}
              >
                <span className="text-[11px] font-medium truncate">{face.name}</span>
                {active && <Check className="h-3 w-3 text-[var(--accent)] shrink-0" />}
              </button>
            );
          })}
        </div>
      </GlassCard>
    </aside>
  );
}
