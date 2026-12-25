import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  RotateCcw,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { ACCENT_PRESETS, DOCK_ITEM_CATALOG } from '@/domain/constants/presets';
import type { DockItemId, NavPosition, SurfaceStyleId } from '@/domain/models/focus';
import {
  CLOCK_DIGIT_SCALE_DEFAULT,
  CLOCK_DIGIT_SCALE_MAX,
  CLOCK_DIGIT_SCALE_MIN,
  CLOCK_DIGIT_SCALE_STEP,
} from '@/features/settings/preferences';
import {
  useSettingsStore,
  type AccentChoice,
  type GlassMaterialPreset,
} from '@/features/settings/store/useSettingsStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import { Button } from '@/shared/components/Button';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { Sheet } from '@/shared/components/Sheet';
import { cn } from '@/shared/utils/cn';

interface LayoutStudioSheetProps {
  open: boolean;
  onClose: () => void;
}

function faderStyle(pct: number): CSSProperties {
  return {
    ['--fader-pct' as string]: `${Math.round(Math.max(0, Math.min(100, pct)))}%`,
    ['--fader-color' as string]: 'var(--accent)',
  };
}

function MiniSwitch({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        triggerTactile('toggle');
        onToggle();
      }}
      className={cn(
        'h-9 px-3 rounded-full border text-xs font-medium inline-flex items-center justify-between gap-2 cursor-pointer transition-all active:scale-[0.94]',
        checked
          ? 'surface-panel border-[var(--accent)]/50 text-[var(--ink-1)]'
          : 'surface-well text-[var(--ink-3)] hover:text-[var(--ink-2)]',
      )}
    >
      <span>{label}</span>
      <span
        className={cn(
          'h-2 w-2 rounded-full transition-colors',
          checked ? 'bg-[var(--accent)] shadow-[0_0_6px_var(--accent)]' : 'bg-[var(--ink-3)]/40',
        )}
      />
    </button>
  );
}

/**
 * 界面与布局工坊（Layout & Liquid-Glass Studio）
 * 让用户实时自定义导航位置、专注舞台构图、表盘缩放、元素显隐、快捷 Dock 排序、全局液态玻璃折射度与宝石强调色。
 */
export function LayoutStudioSheet({ open, onClose }: LayoutStudioSheetProps) {
  const theme = useSettingsStore((s) => s.theme);
  const surfaceStyle = useSettingsStore((s) => s.surfaceStyle);
  const navPosition = useSettingsStore((s) => s.navPosition);
  const clockDigitScale = useSettingsStore((s) => s.clockDigitScale);
  const clockScale = useSettingsStore((s) => s.clockScale);
  const showStatusLine = useSettingsStore((s) => s.showStatusLine);
  const showQuickAdjust = useSettingsStore((s) => s.showQuickAdjust);
  const showFocusDock = useSettingsStore((s) => s.showFocusDock);
  const dockItems = useSettingsStore((s) => s.dockItems);
  const glassOpacity = useSettingsStore((s) => s.glassOpacity);
  const glassBlur = useSettingsStore((s) => s.glassBlur);
  const accentPreset = useSettingsStore((s) => s.accentPreset);

  const setSurfaceStyle = useSettingsStore((s) => s.setSurfaceStyle);
  const setNavPosition = useSettingsStore((s) => s.setNavPosition);
  const setClockDigitScale = useSettingsStore((s) => s.setClockDigitScale);
  const setClockScale = useSettingsStore((s) => s.setClockScale);
  const toggleLayoutFlag = useSettingsStore((s) => s.toggleLayoutFlag);
  const toggleDockItem = useSettingsStore((s) => s.toggleDockItem);
  const moveDockItem = useSettingsStore((s) => s.moveDockItem);
  const setGlassOpacity = useSettingsStore((s) => s.setGlassOpacity);
  const setGlassBlur = useSettingsStore((s) => s.setGlassBlur);
  const applyGlassPreset = useSettingsStore((s) => s.applyGlassPreset);
  const setAccentPreset = useSettingsStore((s) => s.setAccentPreset);
  const resetLayoutDefaults = useSettingsStore((s) => s.resetLayoutDefaults);

  const isLight = theme === 'paper';

  const currentGlassPreset: GlassMaterialPreset | 'custom' =
    Math.abs(glassOpacity - 0.28) < 0.03 && Math.abs(glassBlur - 26) <= 2
      ? 'crystal'
      : Math.abs(glassOpacity - 0.44) < 0.03 && Math.abs(glassBlur - 32) <= 2
        ? 'balanced'
        : Math.abs(glassOpacity - 0.66) < 0.03 && Math.abs(glassBlur - 40) <= 2
          ? 'frosted'
          : 'custom';

  const orderedCatalog: Array<{ id: DockItemId; label: string; enabled: boolean; activeIdx: number }> = [
    ...dockItems.map((id, idx) => {
      const meta = DOCK_ITEM_CATALOG.find((c) => c.id === id)!;
      return { id, label: meta?.label ?? id, enabled: true, activeIdx: idx };
    }),
    ...DOCK_ITEM_CATALOG.filter((c) => !dockItems.includes(c.id)).map((c) => ({
      id: c.id,
      label: c.label,
      enabled: false,
      activeIdx: -1,
    })),
  ];

  const accentChoices: Array<{ id: AccentChoice; name: string; color: string }> = [
    {
      id: 'theme',
      name: '随主题',
      color: theme === 'forest' ? '#D69B4A' : isLight ? '#C94622' : '#E55B34',
    },
    ...ACCENT_PRESETS.map((p) => ({
      id: p.id,
      name: p.name,
      color: isLight ? p.light : p.dark,
    })),
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="界面与布局工坊"
      subtitle="统一调节导航位置、时钟数字大小、表盘缩放与液态玻璃材质。"
      className="sm:max-w-[540px]"
    >
      <div className="space-y-4">
        {/* 1. 界面材质与导航栏位置 */}
        <section className="rounded-2xl p-4 surface-well space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--ink-2)]">界面材质</span>
            <SegmentedControl<SurfaceStyleId>
              size="sm"
              options={[
                { id: 'default', label: '默认哑光' },
                { id: 'glass', label: '液态玻璃' },
              ]}
              value={surfaceStyle}
              onChange={setSurfaceStyle}
            />
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[var(--hairline)] pt-3">
            <span className="text-xs font-medium text-[var(--ink-2)]">导航栏位置</span>
            <SegmentedControl<NavPosition>
              size="sm"
              options={[
                { id: 'auto', label: '自适应' },
                { id: 'bottom', label: '底胶囊' },
                { id: 'left', label: '左悬浮' },
                { id: 'top', label: '顶浮岛' },
              ]}
              value={navPosition}
              onChange={setNavPosition}
            />
          </div>
        </section>

        {/* 2. 时钟数字大小与表盘整体缩放 */}
        <section className="rounded-2xl p-4 surface-well space-y-3.5">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[var(--ink-1)] font-medium">时钟数字大小</span>
              <div className="flex items-center gap-2">
                <span className="tabular-nums text-[var(--ink-1)] font-semibold">
                  {Math.round(clockDigitScale * 100)}%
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
                onChange={(e) => setClockDigitScale(Number(e.target.value))}
                aria-label="时钟数字大小"
                className="tactile-fader"
                style={faderStyle(
                  ((clockDigitScale - CLOCK_DIGIT_SCALE_MIN) /
                    (CLOCK_DIGIT_SCALE_MAX - CLOCK_DIGIT_SCALE_MIN)) *
                    100,
                )}
              />
            </div>
          </div>

          <div className="border-t border-[var(--hairline)] pt-3">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[var(--ink-2)] font-medium">表盘整体缩放</span>
              <span className="tabular-nums text-[var(--ink-1)] font-semibold">
                {Math.round(clockScale * 100)}%
              </span>
            </div>
            <div className="fader-hit-wrap">
              <input
                type="range"
                min={0.75}
                max={1.25}
                step={0.01}
                value={clockScale}
                onChange={(e) => setClockScale(Number(e.target.value))}
                aria-label="表盘尺寸缩放"
                className="tactile-fader"
                style={faderStyle(((clockScale - 0.75) / 0.5) * 100)}
              />
            </div>
          </div>
        </section>

        {/* 3. 液态玻璃折射与强调色 */}
        <section className="rounded-2xl p-3.5 surface-well space-y-3.5">
          {surfaceStyle === 'glass' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--ink-2)]">液态玻璃质感</span>
                <SegmentedControl<GlassMaterialPreset>
                  size="sm"
                  options={[
                    { id: 'crystal', label: '高透水晶' },
                    { id: 'balanced', label: '均衡液态' },
                    { id: 'frosted', label: '深邃磨砂' },
                  ]}
                  value={currentGlassPreset === 'custom' ? 'balanced' : currentGlassPreset}
                  onChange={applyGlassPreset}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-[11px] text-[var(--ink-3)] mb-1">
                    <span>通透折射感</span>
                    <span className="tabular-nums">{Math.round((1 - glassOpacity) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={0.82}
                    step={0.01}
                    value={1.02 - glassOpacity}
                    onChange={(e) => setGlassOpacity(1.02 - Number(e.target.value))}
                    aria-label="玻璃通透折射感"
                    className="tactile-fader"
                    style={faderStyle(((0.82 - glassOpacity) / 0.62) * 100)}
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-[var(--ink-3)] mb-1">
                    <span>毛玻璃模糊半径</span>
                    <span className="tabular-nums">{glassBlur}px</span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={48}
                    step={1}
                    value={glassBlur}
                    onChange={(e) => setGlassBlur(Number(e.target.value))}
                    aria-label="毛玻璃模糊半径"
                    className="tactile-fader"
                    style={faderStyle(((glassBlur - 12) / 36) * 100)}
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <div className="text-[11px] text-[var(--ink-3)] mb-2">强调色</div>
            <div className="flex flex-wrap gap-1.5">
              {accentChoices.map((item) => {
                const selected = accentPreset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      triggerTactile('detent');
                      setAccentPreset(item.id);
                    }}
                    className={cn(
                      'h-8 px-2.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-90',
                      selected
                        ? 'surface-panel text-[var(--ink-1)] ring-1 ring-[var(--accent)]/60'
                        : 'text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:bg-white/8',
                    )}
                  >
                    <span
                      className="h-3 w-3 rounded-full shrink-0 border border-white/25 inline-flex items-center justify-center"
                      style={{ backgroundColor: item.color }}
                    >
                      {selected && <Check className="h-2 w-2 text-white stroke-[3.5]" />}
                    </span>
                    {item.name}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. 快捷控制项（折叠收纳，专注舞台保持极简零干扰） */}
        <details className="group rounded-2xl surface-well">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-xs font-medium text-[var(--ink-2)] [&::-webkit-details-marker]:hidden">
            <span>专注控制台与兼容项配置</span>
            <ChevronDown className="h-3.5 w-3.5 text-[var(--ink-3)] transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-3 border-t border-[var(--hairline)] px-4 py-3.5">
            <div className="flex flex-wrap gap-2">
              <MiniSwitch
                label="顶部状态细线"
                checked={showStatusLine}
                onToggle={() => toggleLayoutFlag('showStatusLine')}
              />
              <MiniSwitch
                label="±5m 调时键"
                checked={showQuickAdjust}
                onToggle={() => toggleLayoutFlag('showQuickAdjust')}
              />
              <MiniSwitch
                label="控制台入口钮"
                checked={showFocusDock}
                onToggle={() => toggleLayoutFlag('showFocusDock')}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {orderedCatalog.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    'inline-flex items-center rounded-full p-0.5 transition-all',
                    item.enabled ? 'surface-panel' : 'surface-well opacity-60',
                  )}
                >
                  {item.enabled && (
                    <button
                      type="button"
                      disabled={item.activeIdx <= 0}
                      onClick={() => {
                        triggerTactile('detent');
                        moveDockItem(item.id, -1);
                      }}
                      aria-label={`${item.label} 左移`}
                      className="h-7 w-6 rounded-full inline-flex items-center justify-center text-[var(--ink-3)] hover:text-[var(--ink-1)] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowLeft className="h-3 w-3" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      triggerTactile('toggle');
                      toggleDockItem(item.id);
                    }}
                    className={cn(
                      'h-7 px-2.5 text-xs font-medium rounded-full cursor-pointer transition-colors',
                      item.enabled ? 'text-[var(--ink-1)]' : 'text-[var(--ink-3)]',
                    )}
                  >
                    {item.label}
                  </button>

                  {item.enabled && (
                    <button
                      type="button"
                      disabled={item.activeIdx >= dockItems.length - 1}
                      onClick={() => {
                        triggerTactile('detent');
                        moveDockItem(item.id, 1);
                      }}
                      aria-label={`${item.label} 右移`}
                      className="h-7 w-6 rounded-full inline-flex items-center justify-center text-[var(--ink-3)] hover:text-[var(--ink-1)] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </details>

        {/* 底部操作 */}
        <div className="flex items-center gap-2.5 pt-1">
          <Button variant="primary" className="flex-1" onClick={onClose}>
            完成定制
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              triggerTactile('reset');
              setClockDigitScale(CLOCK_DIGIT_SCALE_DEFAULT);
              resetLayoutDefaults();
            }}
            title="恢复默认布局与玻璃参数"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            恢复默认
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
