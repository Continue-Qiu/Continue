import type { CSSProperties } from 'react';
import { cn } from '@/shared/utils/cn';

export type StageTapKind = 'start' | 'pause';

export interface StageTapPulse {
  id: number;
  kind: StageTapKind;
  /** 落水点相对专注舞台的水平百分比（0-100） */
  xPct: number;
  /** 落水点相对专注舞台的垂直百分比（0-100） */
  yPct: number;
}

interface StageTapFeedbackProps {
  pulses: StageTapPulse[];
  onPulseDone: (id: number) => void;
}

/**
 * 「水滴滴入湖面」全屏主题适配涟漪层
 * - 纯 GPU 合成（transform + opacity），支持多点连续落水形成自然交汇波纹
 * - 入水瞬间：落点微光水珠轻跃 + 柔光水面折射 + 三层错峰同心波纹（主波峰 / 次余波 / 尾波）向全湖荡开
 * - 开始/继续：主题强调色清澈活水三层广域荡开；暂停：清冷月色/淡墨双层微澜轻柔归静
 * - 在 globals.css 中针对「墨石 obsidian / 素纸 paper / 松烟 forest」分别调校夜湖、宣纸水塘与松潭碧波光学质感
 */
export function StageTapFeedback({ pulses, onPulseDone }: StageTapFeedbackProps) {
  if (pulses.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="lake-ripple-layer pointer-events-none fixed inset-0 z-10 overflow-hidden"
    >
      {pulses.map((pulse) => {
        const isStart = pulse.kind === 'start';
        const originStyle = {
          ['--tap-x' as string]: `${pulse.xPct}%`,
          ['--tap-y' as string]: `${pulse.yPct}%`,
        } as CSSProperties;

        return (
          <div
            key={pulse.id}
            data-tap-kind={pulse.kind}
            style={originStyle}
            className={cn(
              'lake-ripple-group absolute inset-0',
              isStart ? 'lake-ripple-start' : 'lake-ripple-pause',
            )}
          >
            {/* 1. 水面液体柔光折射（随波纹同步晕开后消融） */}
            <span className="lake-surface-sheen" />
            {/* 2. 水滴入水瞬间的落点水珠光晕 */}
            <span className="lake-drop-crown" />
            {/* 3. 主波峰涟漪（带波峰高光与波谷折射影） */}
            <span className="lake-ring lake-ring-1" />
            {/* 4. 次级随行余波（错峰 165ms 紧随主波荡开，强化真实湖面层次） */}
            <span
              className="lake-ring lake-ring-2"
              onAnimationEnd={!isStart ? () => onPulseDone(pulse.id) : undefined}
            />
            {/* 5. 第三层纤细尾波（仅开始/继续态延展至远岸，错峰 340ms 缓缓平息） */}
            {isStart && (
              <span
                className="lake-ring lake-ring-3"
                onAnimationEnd={() => onPulseDone(pulse.id)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
