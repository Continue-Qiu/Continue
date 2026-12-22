import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FOCUS_TAGS } from '@/domain/constants/presets';
import { calculateInsights } from '@/domain/engine/statsCalculator';
import type { DailyMetric, HeatmapCell } from '@/domain/models/stats';
import { FocusHeatmap } from '@/features/insights/components/FocusHeatmap';
import { WeeklyBarChart } from '@/features/insights/components/WeeklyBarChart';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { generateDemoSessions } from '@/infrastructure/storage/localRepository';
import { Button } from '@/shared/components/Button';
import { GlassCard } from '@/shared/components/GlassCard';
import { useToastStore } from '@/shared/store/useToastStore';
import { formatMinutesCn, formatSessionTime } from '@/shared/utils/time';

export function InsightsView() {
  const sessions = useFocusStore((state) => state.sessions);
  const replaceSessions = useFocusStore((state) => state.replaceSessions);
  const deleteSession = useFocusStore((state) => state.deleteSession);
  const pushToast = useToastStore((state) => state.push);

  const [inspectedDay, setInspectedDay] = useState<DailyMetric | null>(null);
  const [inspectedCell, setInspectedCell] = useState<HeatmapCell | null>(null);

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

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--ink-1)]">
            洞察
          </h1>
          <p className="text-xs text-[var(--ink-3)] mt-1">
            所有统计均在本地实时计算。
          </p>
        </div>

        {sessions.length === 0 && (
          <Button variant="secondary" size="sm" onClick={handleLoadDemo}>
            载入 14 天示例数据
          </Button>
        )}
      </div>

      {/* 印刷级核心数据条（单一大容器 + 细分割线） */}
      <GlassCard className="p-0 overflow-hidden grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-x divide-[var(--hairline)]">
        <div className="p-4 sm:p-5">
          <div className="text-[11px] text-[var(--ink-3)]">今日</div>
          <div className="text-2xl sm:text-[28px] font-medium text-[var(--ink-1)] mt-1.5 tabular-nums leading-none">
            {summary.todayMinutes}
            <span className="text-xs font-normal text-[var(--ink-3)] ml-1">m</span>
          </div>
          <div className="text-[11px] text-[var(--ink-3)] mt-2 tabular-nums">
            {summary.todaySessions} 轮专注
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-[11px] text-[var(--ink-3)]">近 7 日</div>
          <div className="text-2xl sm:text-[28px] font-medium text-[var(--ink-1)] mt-1.5 tabular-nums leading-none">
            {summary.weekMinutes >= 60
              ? (summary.weekMinutes / 60).toFixed(1)
              : summary.weekMinutes}
            <span className="text-xs font-normal text-[var(--ink-3)] ml-1">
              {summary.weekMinutes >= 60 ? 'h' : 'm'}
            </span>
          </div>
          <div className="text-[11px] text-[var(--ink-3)] mt-2 tabular-nums">
            {summary.weekSessions} 轮合计
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-[11px] text-[var(--ink-3)]">连续天数</div>
          <div className="text-2xl sm:text-[28px] font-medium text-[var(--ink-1)] mt-1.5 tabular-nums leading-none">
            {summary.currentStreak}
            <span className="text-xs font-normal text-[var(--ink-3)] ml-1">d</span>
          </div>
          <div className="text-[11px] text-[var(--ink-3)] mt-2 tabular-nums">
            最长 {summary.longestStreak} 天
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-[11px] text-[var(--ink-3)]">平均投入度</div>
          <div className="text-2xl sm:text-[28px] font-medium text-[var(--ink-1)] mt-1.5 tabular-nums leading-none">
            {summary.averageRating ?? '—'}
            {summary.averageRating !== null && (
              <span className="text-xs font-normal text-[var(--ink-3)] ml-1">/5</span>
            )}
          </div>
          <div className="text-[11px] text-[var(--ink-3)] mt-2 tabular-nums">
            总计 {formatMinutesCn(summary.totalMinutes)}
          </div>
        </div>
      </GlassCard>

      {/* 图表区 */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <GlassCard className="lg:col-span-3">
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

        <GlassCard className="lg:col-span-2">
          <h2 className="text-sm font-medium text-[var(--ink-1)] mb-4">分类占比</h2>
          {summary.tagStats.length === 0 ? (
            <div className="h-36 flex items-center justify-center text-xs text-[var(--ink-3)]">
              暂无记录
            </div>
          ) : (
            <div className="space-y-3.5">
              {summary.tagStats.map((stat) => (
                <div key={stat.tagId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-[var(--ink-1)]">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: stat.color }}
                      />
                      {stat.name}
                    </span>
                    <span className="text-[var(--ink-3)] tabular-nums">
                      {stat.minutes}m · {stat.percentage}%
                    </span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-[var(--surface-3)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(3, stat.percentage)}%`,
                        backgroundColor: stat.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      {/* 12 周热力足迹 */}
      <GlassCard>
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-sm font-medium text-[var(--ink-1)]">12 周足迹</h2>
          <span className="text-[11px] text-[var(--ink-2)] tabular-nums">
            {inspectedCell
              ? `${inspectedCell.dateKey} · ${inspectedCell.minutes} 分钟 · ${inspectedCell.sessions} 轮`
              : '点击或悬停格子查看'}
          </span>
        </div>
        <FocusHeatmap cells={summary.heatmapCells} onInspect={setInspectedCell} />
      </GlassCard>

      {/* 历史流水 */}
      <GlassCard className="p-0 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--hairline)] flex items-center justify-between">
          <h2 className="text-sm font-medium text-[var(--ink-1)]">最近记录</h2>
          <span className="text-[11px] text-[var(--ink-3)] tabular-nums">{sessions.length} 条</span>
        </div>

        {sessions.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--ink-3)]">
            完成第一轮专注后会显示在这里。
          </div>
        ) : (
          <div className="divide-y divide-[var(--hairline)]">
            {sessions.slice(0, 14).map((item) => {
              const tag = FOCUS_TAGS.find((t) => t.id === item.tagId);
              const mins = Math.max(1, Math.round(item.durationSec / 60));
              return (
                <div
                  key={item.id}
                  className="px-5 py-3.5 flex items-start justify-between gap-3 hover:bg-[var(--surface-2)]/40 transition-colors group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: tag?.color ?? 'var(--ink-3)' }}
                      />
                      <span className="text-sm text-[var(--ink-1)] font-medium truncate">
                        {item.intention ?? item.taskTitle ?? tag?.name ?? '自由专注'}
                      </span>
                      <span className="text-[11px] text-[var(--ink-3)] tabular-nums">
                        {mins}m
                      </span>
                    </div>
                    {item.note && (
                      <p className="text-xs text-[var(--ink-2)] mt-1 pl-4 break-words">
                        {item.note}
                      </p>
                    )}
                    <div className="text-[11px] text-[var(--ink-3)] mt-1 pl-4 tabular-nums">
                      {formatSessionTime(item.completedAt)}
                      {typeof item.rating === 'number' && ` · 投入度 ${item.rating}/5`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteSession(item.id)}
                    aria-label="删除记录"
                    className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[var(--ink-3)] opacity-60 sm:opacity-0 group-hover:opacity-100 hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer transition-all shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
