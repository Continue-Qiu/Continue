import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { FocusView } from '@/features/focus/components/FocusView';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { WeeklyBarChart } from '@/features/insights/components/WeeklyBarChart';
import { consumeTopBackDismiss, pushBackDismissHandler } from '@/platform/lifecycle';

describe('客户端实测与交互优化校验', () => {
  beforeEach(() => {
    useFocusStore.getState().reset();
  });

  it('专注主舞台不再渲染独立的开始/暂停按钮，仅保留全屏直触区域', () => {
    const markup = renderToStaticMarkup(
      createElement(FocusView, { formFactor: 'phone', effectiveNav: 'bottom' }),
    );
    expect(markup).toContain('data-focus-stage="true"');
    expect(markup).not.toContain('aria-label="开始专注"');
    expect(markup).not.toContain('aria-label="暂停"');
    expect(markup).not.toContain('aria-label="继续"');
  });

  it('全局返回拦截栈按后进先出顺序逐层关闭顶层抽屉', () => {
    const order: string[] = [];
    const popA = pushBackDismissHandler(() => order.push('A'));
    const popB = pushBackDismissHandler(() => order.push('B'));

    expect(consumeTopBackDismiss()).toBe(true);
    expect(order).toEqual(['B']);
    popB();

    expect(consumeTopBackDismiss()).toBe(true);
    expect(order).toEqual(['B', 'A']);
    popA();

    expect(consumeTopBackDismiss()).toBe(false);
  });

  it('7 日分布柱图将 Y 轴刻度独立列置于左侧，不与绘图柱区重叠', () => {
    const markup = renderToStaticMarkup(
      createElement(WeeklyBarChart, {
        data: [
          { dateKey: '2026-12-22', label: '周一', minutes: 20, sessions: 1 },
          { dateKey: '2026-12-23', label: '周二', minutes: 35, sessions: 1 },
          { dateKey: '2026-12-24', label: '周三', minutes: 50, sessions: 2 },
          { dateKey: '2026-12-25', label: '周四', minutes: 40, sessions: 1 },
          { dateKey: '2026-12-26', label: '周五', minutes: 25, sessions: 1 },
          { dateKey: '2026-12-27', label: '周六', minutes: 60, sessions: 2 },
          { dateKey: '2026-12-28', label: '今天', minutes: 75, sessions: 3 },
        ],
      }),
    );
    expect(markup).toContain('75m');
    expect(markup).toContain('38m');
    expect(markup).toContain('w-8 shrink-0 text-right');
  });
});
