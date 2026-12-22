import { Check, Download, Minus, Plus, Trash2, Upload } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { CLOCK_FACES, THEMES } from '@/domain/constants/presets';
import type { AmbientBackdropMode, AmbientStyleId } from '@/domain/models/focus';
import { ClockFacePreview } from '@/features/focus/components/clocks/ClockStyleSheet';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { useSettingsStore } from '@/features/settings/store/useSettingsStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import {
  buildBackupPayload,
  clearAllStorage,
  downloadBackupFile,
  generateDemoSessions,
  parseBackupFile,
} from '@/infrastructure/storage/localRepository';
import { platform } from '@/platform';
import { Button } from '@/shared/components/Button';
import { GlassCard } from '@/shared/components/GlassCard';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { Sheet } from '@/shared/components/Sheet';
import { useToastStore } from '@/shared/store/useToastStore';
import { cn } from '@/shared/utils/cn';

function ToggleRow({
  title,
  description,
  checked,
  onToggle,
}: {
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3.5">
      <div className="min-w-0">
        <div className="text-sm font-medium text-[var(--ink-1)]">{title}</div>
        <div className="text-xs text-[var(--ink-3)] mt-0.5">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => {
          triggerTactile('detent');
          onToggle();
        }}
        className={cn(
          'relative h-6 w-11 rounded-full shrink-0 cursor-pointer border transition-colors duration-200',
          checked
            ? 'bg-[var(--accent)] border-[var(--accent)]'
            : 'bg-[var(--surface-well)] border-[var(--hairline-strong)]',
        )}
      >
        <span
          className={cn(
            'absolute top-[2px] h-[18px] w-[18px] rounded-full shadow-sm transition-transform duration-200',
            checked
              ? 'translate-x-[21px] bg-[var(--accent-ink)]'
              : 'translate-x-[2px] bg-[var(--ink-2)]',
          )}
        />
      </button>
    </div>
  );
}

function StepperField({
  label,
  value,
  unit,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="text-[11px] text-[var(--ink-3)]">{label}</div>
      <div className="flex items-center justify-between h-10 px-1.5 rounded-xl surface-well">
        <button
          type="button"
          onClick={() => {
            if (value > min) {
              triggerTactile('detent');
              onChange(value - 1);
            }
          }}
          aria-label={`减少${label}`}
          className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:bg-[var(--surface-2)] cursor-pointer transition-colors"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="tabular-nums text-sm font-medium text-[var(--ink-1)]">
          {value}
          <span className="text-[10px] text-[var(--ink-3)] ml-0.5">{unit}</span>
        </span>
        <button
          type="button"
          onClick={() => {
            if (value < max) {
              triggerTactile('detent');
              onChange(value + 1);
            }
          }}
          aria-label={`增加${label}`}
          className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:bg-[var(--surface-2)] cursor-pointer transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function SettingsView() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const theme = useSettingsStore((state) => state.theme);
  const clockFace = useSettingsStore((state) => state.clockFace);
  const ambientBackdrop = useSettingsStore((state) => state.ambientBackdrop);
  const ambientStyle = useSettingsStore((state) => state.ambientStyle);
  const setClockFace = useSettingsStore((state) => state.setClockFace);
  const setAmbientBackdrop = useSettingsStore((state) => state.setAmbientBackdrop);
  const setAmbientStyle = useSettingsStore((state) => state.setAmbientStyle);
  const customDurations = useSettingsStore((state) => state.customDurations);
  const autoStartBreak = useSettingsStore((state) => state.autoStartBreak);
  const autoStartNextFocus = useSettingsStore((state) => state.autoStartNextFocus);
  const soundChimeEnabled = useSettingsStore((state) => state.soundChimeEnabled);
  const tactileSoundEnabled = useSettingsStore((state) => state.tactileSoundEnabled);
  const wakeLockEnabled = useSettingsStore((state) => state.wakeLockEnabled);
  const notificationsEnabled = useSettingsStore((state) => state.notificationsEnabled);
  const setTheme = useSettingsStore((state) => state.setTheme);
  const updateCustomDurations = useSettingsStore((state) => state.updateCustomDurations);
  const toggleSetting = useSettingsStore((state) => state.toggleSetting);
  const hydrateSettings = useSettingsStore((state) => state.hydrate);
  const resetSettings = useSettingsStore((state) => state.resetDefaults);

  const syncCustomDurations = useFocusStore((state) => state.syncCustomDurations);
  const sessions = useFocusStore((state) => state.sessions);
  const replaceSessions = useFocusStore((state) => state.replaceSessions);
  const hydrateSound = useSoundStore((state) => state.hydrate);
  const resetSound = useSoundStore((state) => state.resetDefaults);
  const pushToast = useToastStore((state) => state.push);

  const caps = platform.getCapabilities();

  const handleToggleNotifications = async () => {
    if (!notificationsEnabled) {
      const permission = await platform.notifications.requestPermission();
      if (permission === 'denied') {
        pushToast('浏览器已拦截通知权限，请在系统设置中开启', 'warning');
      }
    }
    toggleSetting('notificationsEnabled');
  };

  const handleExportBackup = () => {
    const soundState = useSoundStore.getState();
    const settingsState = useSettingsStore.getState();
    const payload = buildBackupPayload({
      sessions,
      settings: {
        theme: settingsState.theme,
        clockFace: settingsState.clockFace,
        ambientBackdrop: settingsState.ambientBackdrop,
        ambientStyle: settingsState.ambientStyle,
        customDurations: settingsState.customDurations,
        autoStartBreak: settingsState.autoStartBreak,
        autoStartNextFocus: settingsState.autoStartNextFocus,
        soundChimeEnabled: settingsState.soundChimeEnabled,
        tactileSoundEnabled: settingsState.tactileSoundEnabled,
        wakeLockEnabled: settingsState.wakeLockEnabled,
        notificationsEnabled: settingsState.notificationsEnabled,
      },
      sound: {
        masterVolume: soundState.masterVolume,
        levels: soundState.levels,
        activePresetId: soundState.activePresetId,
      },
    });
    downloadBackupFile(payload);
    triggerTactile('complete');
    pushToast('已导出备份文件', 'success');
  };

  const handleImportChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupFile(text);
      if (!parsed) {
        pushToast('文件格式无效，请选择 Continue 备份 JSON', 'warning');
        return;
      }
      replaceSessions(parsed.sessions);
      if (parsed.settings && typeof parsed.settings === 'object') {
        hydrateSettings(parsed.settings as Parameters<typeof hydrateSettings>[0]);
      }
      if (parsed.sound && typeof parsed.sound === 'object') {
        hydrateSound(parsed.sound as Parameters<typeof hydrateSound>[0]);
      }
      syncCustomDurations();
      triggerTactile('complete');
      pushToast(`已恢复 ${parsed.sessions.length} 条记录`, 'success');
    } catch {
      pushToast('读取备份文件失败', 'warning');
    }
  };

  const handleConfirmReset = () => {
    clearAllStorage();
    replaceSessions([]);
    resetSettings();
    resetSound();
    syncCustomDurations();
    setConfirmResetOpen(false);
    triggerTactile('reset');
    pushToast('已恢复初始状态', 'info');
  };

  const envItems = [
    { label: '设备形态', value: platform.viewport.getFormFactorLabel(caps.formFactor), ok: true },
    {
      label: '系统与输入',
      value: `${caps.osHint.toUpperCase()} · ${caps.isTouch ? '触控' : '键鼠'}`,
      ok: true,
    },
    { label: '运行宿主', value: caps.runtime.toUpperCase(), ok: true },
    { label: 'Web Audio', value: caps.supportsWebAudio ? '就绪' : '不可用', ok: caps.supportsWebAudio },
    { label: '锁屏媒体控制', value: caps.supportsMediaSession ? '支持' : '不支持', ok: caps.supportsMediaSession },
    { label: '屏幕常亮', value: caps.supportsWakeLock ? '支持' : '降级', ok: caps.supportsWakeLock },
    { label: '通知权限', value: caps.notificationPermission, ok: caps.supportsNotifications },
    { label: '悬浮窗 PiP', value: caps.supportsDocumentPiP ? '支持' : '桌面增强', ok: caps.supportsDocumentPiP },
  ];

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--ink-1)]">
          设置
        </h1>
        <p className="text-xs text-[var(--ink-3)] mt-1">
          本地优先存储，可随时导出 JSON 备份。
        </p>
      </div>

      {/* 材质主题（带微缩界面示意图） */}
      <section className="space-y-3">
        <div className="text-[11px] font-medium tracking-wider uppercase text-[var(--ink-3)] px-0.5">
          外观材质
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {THEMES.map((item) => {
            const active = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  triggerTactile('press');
                  setTheme(item.id);
                }}
                className={cn(
                  'rounded-2xl p-3 border text-left cursor-pointer transition-all',
                  active
                    ? 'bg-[var(--surface-2)] border-[var(--accent)]'
                    : 'surface-card hover:border-[var(--hairline-strong)]',
                )}
              >
                {/* 微缩表盘预览图 */}
                <div
                  className="h-20 rounded-xl border border-black/10 p-3 flex items-center justify-between mb-3"
                  style={{ backgroundColor: item.surface }}
                >
                  <div className="space-y-1.5">
                    <span
                      className="block h-1.5 w-10 rounded-full opacity-80"
                      style={{ backgroundColor: item.ink }}
                    />
                    <span
                      className="block h-1.5 w-6 rounded-full opacity-35"
                      style={{ backgroundColor: item.ink }}
                    />
                    <span
                      className="inline-block h-3 w-8 rounded-md mt-1"
                      style={{ backgroundColor: item.accent }}
                    />
                  </div>
                  <div
                    className="h-12 w-12 rounded-full flex items-center justify-center border-2"
                    style={{
                      backgroundColor: item.card,
                      borderColor: `${item.ink}22`,
                    }}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: item.accent }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-medium text-[var(--ink-1)]">{item.name}</span>
                    <span className="text-[10px] text-[var(--ink-3)] ml-1.5">{item.english}</span>
                  </div>
                  {active && <Check className="h-4 w-4 text-[var(--accent)]" />}
                </div>
                <div className="text-[11px] text-[var(--ink-3)] mt-1">{item.description}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 动态背景风格与浓度控制 */}
      <GlassCard className="p-0 overflow-hidden divide-y divide-[var(--hairline)]">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-[var(--ink-1)]">动态背景风格</div>
            <div className="text-xs text-[var(--ink-3)] mt-0.5">
              保留「哑光丝绒流体」与经典「柔雾漫移光晕」两套渲染效果，随时自由切换。
            </div>
          </div>
          <SegmentedControl<AmbientStyleId>
            size="sm"
            disabled={ambientBackdrop === 'off'}
            options={[
              { id: 'silk', label: '哑光丝绒' },
              { id: 'glow', label: '柔雾光晕' },
            ]}
            value={ambientStyle}
            onChange={setAmbientStyle}
          />
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-[var(--ink-1)]">动态背景浓度</div>
            <div className="text-xs text-[var(--ink-3)] mt-0.5">
              色彩温度与流动节奏实时联动当前声景场景。
            </div>
          </div>
          <SegmentedControl<AmbientBackdropMode>
            size="sm"
            options={[
              { id: 'off', label: '关闭' },
              { id: 'subtle', label: '柔和' },
              { id: 'immersive', label: '沉浸' },
            ]}
            value={ambientBackdrop}
            onChange={setAmbientBackdrop}
          />
        </div>
      </GlassCard>

      {/* 钟表样式 */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[11px] font-medium tracking-wider uppercase text-[var(--ink-3)]">
            钟表样式
          </span>
          <span className="text-[11px] text-[var(--ink-3)]">快捷键 C 快速轮换</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {CLOCK_FACES.map((face) => {
            const active = clockFace === face.id;
            return (
              <button
                key={face.id}
                type="button"
                onClick={() => {
                  triggerTactile('press');
                  setClockFace(face.id);
                }}
                className={cn(
                  'rounded-2xl p-3 border text-left cursor-pointer transition-all',
                  active
                    ? 'bg-[var(--surface-2)] border-[var(--accent)]'
                    : 'surface-card hover:border-[var(--hairline-strong)]',
                )}
              >
                <div className="rounded-xl bg-[var(--surface-0)] border border-[var(--hairline)] px-2 py-2 mb-2.5">
                  <ClockFacePreview id={face.id} active={active} />
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-medium text-[var(--ink-1)]">{face.name}</span>
                  {active && <Check className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />}
                </div>
                <div className="text-[10px] text-[var(--ink-3)] mt-0.5">{face.english}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 自定义节奏步进器 */}
      <GlassCard>
        <h2 className="text-sm font-medium text-[var(--ink-1)] mb-4">自定义模式时长</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <StepperField
            label="专注"
            value={customDurations.focusMinutes}
            unit="m"
            min={1}
            max={180}
            onChange={(val) => {
              updateCustomDurations({ focusMinutes: val });
              syncCustomDurations();
            }}
          />
          <StepperField
            label="短休"
            value={customDurations.shortBreakMinutes}
            unit="m"
            min={1}
            max={60}
            onChange={(val) => {
              updateCustomDurations({ shortBreakMinutes: val });
              syncCustomDurations();
            }}
          />
          <StepperField
            label="长休"
            value={customDurations.longBreakMinutes}
            unit="m"
            min={1}
            max={90}
            onChange={(val) => {
              updateCustomDurations({ longBreakMinutes: val });
              syncCustomDurations();
            }}
          />
          <StepperField
            label="长休间隔"
            value={customDurations.cyclesBeforeLongBreak}
            unit="轮"
            min={1}
            max={12}
            onChange={(val) => {
              updateCustomDurations({ cyclesBeforeLongBreak: val });
              syncCustomDurations();
            }}
          />
        </div>
      </GlassCard>

      {/* 交互与行为 */}
      <GlassCard className="p-0 overflow-hidden divide-y divide-[var(--hairline)]">
        <ToggleRow
          title="交互微音效"
          description="拨动表盘、切换分段与勾选任务时的物理轻响"
          checked={tactileSoundEnabled}
          onToggle={() => toggleSetting('tactileSoundEnabled')}
        />
        <ToggleRow
          title="阶段提示音"
          description="专注开始与结束时的温润泛音"
          checked={soundChimeEnabled}
          onToggle={() => toggleSetting('soundChimeEnabled')}
        />
        <ToggleRow
          title="屏幕常亮"
          description="计时运行期间尝试保持屏幕不休眠"
          checked={wakeLockEnabled}
          onToggle={() => toggleSetting('wakeLockEnabled')}
        />
        <ToggleRow
          title="系统通知"
          description="后台完成时推送提醒（需 HTTPS）"
          checked={notificationsEnabled}
          onToggle={() => void handleToggleNotifications()}
        />
        <ToggleRow
          title="完成后默认进入休息"
          description="保存本轮记录后直接开始休息计时"
          checked={autoStartBreak}
          onToggle={() => toggleSetting('autoStartBreak')}
        />
        <ToggleRow
          title="休息后自动开始专注"
          description="保持连续工作节奏"
          checked={autoStartNextFocus}
          onToggle={() => toggleSetting('autoStartNextFocus')}
        />
      </GlassCard>

      {/* 数据管理 */}
      <GlassCard className="space-y-3.5">
        <h2 className="text-sm font-medium text-[var(--ink-1)]">数据与备份</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={handleExportBackup}>
            <Download className="h-3.5 w-3.5" />
            导出 JSON
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            导入恢复
          </Button>
          <Button
            variant="subtle"
            size="sm"
            onClick={() => {
              replaceSessions(generateDemoSessions());
              triggerTactile('press');
              pushToast('已载入 14 天示例数据', 'success');
            }}
          >
            载入示例数据
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              triggerTactile('detent');
              setConfirmResetOpen(true);
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            清空重置
          </Button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(event) => void handleImportChange(event)}
        />
      </GlassCard>

      {/* 环境与封装诊断 */}
      <GlassCard className="p-0 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--hairline)] flex items-center justify-between">
          <h2 className="text-sm font-medium text-[var(--ink-1)]">运行环境</h2>
          <span className="text-[11px] font-mono text-[var(--ink-3)]">com.continuefocus.app</span>
        </div>
        <div className="divide-y divide-[var(--hairline)]">
          {envItems.map((item) => (
            <div
              key={item.label}
              className="px-5 py-2.5 flex items-center justify-between text-xs"
            >
              <span className="text-[var(--ink-2)]">{item.label}</span>
              <span
                className={cn(
                  'font-mono text-[11px]',
                  item.ok ? 'text-[var(--accent-break)]' : 'text-[var(--ink-3)]',
                )}
              >
                {item.value}
              </span>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* 应用内重置确认 Sheet（取代浏览器原生 window.confirm） */}
      <Sheet
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="清空本地数据？"
        subtitle="所有专注记录与自定义设置将被恢复为初始状态，无法撤销。"
      >
        <div className="flex gap-2.5 pt-2">
          <Button variant="danger" className="flex-1" onClick={handleConfirmReset}>
            确认清空
          </Button>
          <Button variant="secondary" onClick={() => setConfirmResetOpen(false)}>
            取消
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
