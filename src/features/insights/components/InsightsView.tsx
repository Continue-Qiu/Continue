import { CalendarDays, Clock, Flame, Sparkles, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FOCUS_TAGS } from '@/domain/constants/presets';
import { calculateInsights } from '@/domain/engine/statsCalculator';
import type { DailyMetric, HeatmapCell } from '@/domain/models/stats';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { FocusHeatmap } from '@/features/insights/components/FocusHeatmap';
import { WeeklyBarChart } from '@/features/insights/components/WeeklyBarChart';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { generateDemoSessions } from '@/infrastructure/storage/localRepository';
import { Button } from '@/shared/components/Button';
import { GlassCard } from '@/shared/components/GlassCard';
import { MotionIcon, type IconMotionVariant } from '@/shared/components/MotionIcon';
import { useToastStore } from '@/shared/store/useToastStore';
import { formatMinutesCn, formatSessionTime } from '@/shared/utils/time';

export function InsightsView() {
  const sessions = useFocusStore((state) => state.sessions);
  const replaceSessions = useFocusStore((state) => state.replaceSessions);
  const deleteSession = useFocusStore((state) => state.deleteSession);
  const pushToast = useToastStore((state) => state.push);

  const [inspectedDay, setInspectedDay] = useState<DailyMetric | null>(null);
  const [inspectedCell, setInspectedCell] = useState<HeatmapCell | null>(null);
  const [cardBursts, setCardBursts] = useState<Record<number, number>>({});

  const summary = useMemo(() => calculateInsights(sessions, new Date(), FOCUS_TAGS), [sessions]);

  const handleLoadDemo = () => {
    replaceSessions(generateDemoSessions());
    triggerTactile('press');
    pushToast('已载入 14 天演示记录', 'success');
  };

  const handleDeleteSession = (id: string) => {
    const previous = [...sessions];
    deleteSession(id);
    triggerTactile('reset');
    pushToast('已删除该条记录', 'info', {
      action: {
        label: '撤销',
        onClick: () => {
          replaceSessions(previous);
          triggerTactile('detent');
        },
      },
    });
  };

  const statCards: Array<{
    title: string;
    value: string | number;
    unit: string;
    sub: string;
    icon: typeof Clock;
    motion: IconMotionVariant;
  }> = [
    {
      title: '今日专注',
      value: summary.todayMinutes,
      unit: 'm',
      sub: `${summary.todaySessions} 轮专注`,
      icon: Clock,
      motion: 'swing',
    },
    {
      title: '近 7 日',
      value:
        summary.weekMinutes >= 60 ? (summary.weekMinutes / 60).toFixed(1) : summary.weekMinutes,
      unit: summary.weekMinutes >= 60 ? 'h' : 'm',
      sub: `${summary.weekSessions} 轮合计`,
      icon: CalendarDays,
      motion: 'rise',
    },
    {
      title: '连续天数',
      value: summary.currentStreak,
      unit: 'd',
      sub: `最长 ${summary.longestStreak} 天`,
      icon: Flame,
      motion: 'pop',
    },
    {
      title: '平均投入度',
      value: summary.averageRating ?? '—',
      unit: summary.averageRating !== null ? '/5' : '',
      sub: `总计 ${formatMinutesCn(summary.totalMinutes)}`,
      icon: Sparkles,
      motion: 'rotate',
    },
  ];

  return (
    <div className="app-page-container space-y-6 sm:space-y-7">
      <header className="app-page-header">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.02em] leading-tight text-[var(--ink-1)]">
            洞察
          </h1>
          <p className="text-xs text-[var(--ink-2)]/85 mt-1">所有统计均在设备本地实时计算。</p>
        </div>

        {sessions.length === 0 && (
          <Button variant="secondary" size="sm" onClick={handleLoadDemo}>
            载入 14 天示例数据
          </Button>
        )}
      </header>

      {/* 4 张液态玻璃指标卡片（移动端 / 窄平板 2×2，宽屏 4 列均衡排布） */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <GlassCard
              key={card.title}
              interactive
              onClick={() => {
                setCardBursts((prev) => ({ ...prev, [idx]: (prev[idx] ?? 0) + 1 }));
                triggerTactile('detent');
              }}
              className="group p-4 sm:p-5 select-none"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[var(--ink-2)]">{card.title}</span>
                <span className="h-8 w-8 rounded-xl surface-panel inline-flex items-center justify-center text-[var(--accent)]">
                  <MotionIcon burstKey={cardBursts[idx]} variant={card.motion} showHalo>
                    <Icon className="h-4 w-4" />
                  </MotionIcon>
                </span>
              </div>
              <div className="text-2xl sm:text-[28px] font-semibold text-[var(--ink-1)] mt-2.5 tabular-nums leading-none">
                {card.value}
                {card.unit && (
                  <span className="text-xs font-normal text-[var(--ink-3)] ml-1">{card.unit}</span>
                )}
              </div>
              <div className="text-[11px] text-[var(--ink-3)] mt-2 tabular-nums">{card.sub}</div>
            </GlassCard>
          );
        })}
      </div>

      {/* 图表区：12 栏精密对称双卡片 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <GlassCard className="lg:col-span-7 flex flex-col justify-between h-full">
          <div className="flex items-center justify-between gap-3 mb-2">
            <h2 className="text-sm font-medium text-[var(--ink-1)]">7 日分布</h2>
            <span className="text-[11px] text-[var(--ink-2)] tabular-nums">
              {inspectedDay
                ? `${inspectedDay.dateKey} · ${inspectedDay.minutes} 分钟 · ${inspectedDay.sessions} 轮`
                : `共 ${formatMinutesCn(summary.weekMinutes)}`}
            </span>
          </div>
          <WeeklyBarChart data={summary.dailySeries} onInspect={setInspectedDay} />
        </GlassCard>

        <GlassCard className="lg:col-span-5 flex flex-col h-full">
          <h2 className="text-sm font-medium text-[var(--ink-1)] mb-4">分类占比</h2>
          {summary.tagStats.length === 0 ? (
            <div className="flex-1 min-h-36 flex items-center justify-center text-xs text-[var(--ink-3)]">
              暂无记录
            </div>
          ) : (
            <div className="space-y-3 my-auto">
              {summary.tagStats.map((tag) => (
                <div key={tag.tagId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-[var(--ink-1)]">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: tag.color }}
                      />
                      {tag.name}
                    </span>
                    <span className="text-[var(--ink-2)] tabular-nums">
                      {formatMinutesCn(tag.minutes)} · {tag.percentage}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full surface-well overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(4, tag.percentage)}%`,
                        backgroundColor: tag.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      {/* 12 周热力图 */}
      <GlassCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h2 className="text-sm font-medium text-[var(--ink-1)]">12 周专注节律</h2>
          <span className="text-[11px] text-[var(--ink-2)] tabular-nums">
            {inspectedCell
              ? `${inspectedCell.dateKey} · ${inspectedCell.minutes} 分钟`
              : '点击任意方格查看当日时长'}
          </span>
        </div>
        <FocusHeatmap cells={summary.heatmapCells} onInspect={setInspectedCell} />
      </GlassCard>

      {/* 最近记录 */}
      <GlassCard className="p-0 overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--hairline)] flex items-center justify-between">
          <h2 className="text-sm font-medium text-[var(--ink-1)]">最近专注记录</h2>
          <span className="text-[11px] text-[var(--ink-3)] tabular-nums">
            共 {sessions.length} 条
          </span>
        </div>

        {sessions.length === 0 ? (
          <div className="py-12 text-center text-xs text-[var(--ink-3)]">
            完成第一轮专注后，记录将展示在这里。
          </div>
        ) : (
          <div className="divide-y divide-[var(--hairline)]">
            {sessions.slice(0, 20).map((session) => {
              const tag =
                FOCUS_TAGS.find((item) => item.id === session.tagId) ?? FOCUS_TAGS[0];
              const label = session.intention?.trim() || session.taskTitle || tag.name;
              const mins = Math.max(1, Math.round(session.durationSec / 60));

              return (
                <div
                  key={session.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-white/4 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: tag.color }}
                      />
                      <span className="text-xs sm:text-sm font-medium text-[var(--ink-1)] truncate">
                        {label}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--ink-2)]/80 mt-0.5 tabular-nums">
                      {formatSessionTime(session.completedAt)}
                    </div>
                    {session.note && (
                      <div className="text-[11px] text-[var(--ink-3)] mt-0.5 line-clamp-1">
                        {session.note}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-medium tabular-nums text-[var(--ink-1)]">
                      {mins}m
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteSession(session.id)}
                      aria-label="删除此记录"
                      className="group h-8 w-8 rounded-full inline-flex items-center justify-center text-[var(--ink-3)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer transition-all active:scale-90"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
