import {
  Bell,
  Check,
  ChevronDown,
  Cpu,
  Database,
  Download,
  LayoutGrid,
  Minus,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  Upload,
  Volume2,
  Watch,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { version } from '../../../../package.json';
import { CLOCK_FACES, SOUND_PROFILES, THEMES } from '@/domain/constants/presets';
import type { FocusGuardrailMode, SoundProfileId, SurfaceStyleId } from '@/domain/models/focus';
import { ClockFacePreview } from '@/features/focus/components/clocks/ClockStyleSheet';
import { LayoutStudioSheet } from '@/features/focus/components/LayoutStudioSheet';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import { DisplayPersonalization } from '@/features/settings/components/DisplayPersonalization';
import { WebDavSyncPanel } from '@/features/settings/components/WebDavSyncPanel';
import {
  EXPERIENCE_PRESETS,
  GUARDRAIL_MODES,
  UI_FONTS,
  type FontFamilyId,
} from '@/features/settings/preferences';
import {
  extractPersistedSettings,
  useSettingsStore,
} from '@/features/settings/store/useSettingsStore';
import { useUpdaterStore } from '@/features/settings/store/useUpdaterStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { playChime } from '@/infrastructure/audio/chimePlayer';
import { playTactileSound, triggerTactile } from '@/infrastructure/audio/tactileSound';
import {
  buildBackupPayload,
  clearAllStorage,
  downloadBackupFile,
  generateDemoSessions,
  parseBackupFile,
} from '@/infrastructure/storage/localRepository';
import {
  pickLocalDocumentsBackup,
  saveSnapshotToLocalVault,
} from '@/infrastructure/storage/localVault';
import { mergeFocusSessions } from '@/infrastructure/sync/webdavSync';
import { platform } from '@/platform';
import { RELEASES_LATEST_PAGE } from '@/platform/appUpdater';
import { Button } from '@/shared/components/Button';
import { GlassCard } from '@/shared/components/GlassCard';
import { MotionIcon } from '@/shared/components/MotionIcon';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { Sheet } from '@/shared/components/Sheet';
import { useToastStore } from '@/shared/store/useToastStore';
import { cn } from '@/shared/utils/cn';

function SettingsDisclosure({
  icon: Icon,
  title,
  description,
  badge,
  children,
}: {
  icon: typeof Watch;
  title: string;
  description: string;
  badge?: string;
  children: ReactNode;
}) {
  return (
    <details className="group surface-card rounded-[22px] overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 min-h-[66px] focus-visible:outline-2 focus-visible:outline-[var(--accent)] [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-3 min-w-0">
          <span className="h-9 w-9 rounded-xl surface-well inline-flex items-center justify-center text-[var(--ink-2)] group-open:text-[var(--accent)] transition-colors shrink-0">
            <Icon className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-[var(--ink-1)]">{title}</span>
            <span className="mt-0.5 block text-[11px] text-[var(--ink-3)] truncate">{description}</span>
          </span>
        </span>
        <span className="flex items-center gap-2 shrink-0">
          {badge && (
            <span className="rounded-full surface-well px-2.5 py-0.5 text-[10px] font-medium text-[var(--ink-2)] tabular-nums">
              {badge}
            </span>
          )}
          <ChevronDown
            aria-hidden="true"
            className="h-4 w-4 text-[var(--ink-3)] transition-transform duration-200 group-open:rotate-180"
          />
        </span>
      </summary>
      <div className="space-y-4 border-t border-[var(--hairline)] p-4">{children}</div>
    </details>
  );
}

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
    <div className="flex items-center justify-between gap-4 px-4 py-3.5">
      <div className="min-w-0">
        <div className="text-[13px] font-medium text-[var(--ink-1)]">{title}</div>
        <div className="text-[11px] text-[var(--ink-3)] mt-0.5">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-label={title}
        aria-checked={checked}
        onClick={() => {
          triggerTactile('toggle');
          onToggle();
        }}
        className={cn(
          'relative h-6 w-11 rounded-full shrink-0 cursor-pointer border transition-colors duration-200 active:scale-95',
          checked
            ? 'bg-[var(--accent)] border-[var(--accent)]'
            : 'surface-well border-[var(--hairline-strong)]',
        )}
      >
        <span
          className={cn(
            'absolute top-[2px] h-[18px] w-[18px] rounded-full shadow-sm transition-transform duration-250',
            checked
              ? 'translate-x-[21px] bg-[var(--accent-ink)]'
              : 'translate-x-[2px] bg-[var(--ink-2)]',
          )}
          style={{ transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)' }}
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
    <div className="space-y-1.5">
      <div className="text-[11px] font-medium text-[var(--ink-3)]">{label}</div>
      <div className="flex items-center justify-between h-9 px-1 rounded-full surface-well">
        <button
          type="button"
          onClick={() => {
            if (value > min) {
              triggerTactile('detent');
              onChange(value - 1);
            }
          }}
          aria-label={`减少${label}`}
          className="h-7 w-7 rounded-full inline-flex items-center justify-center text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:bg-white/10 cursor-pointer transition-all active:scale-90"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="tabular-nums text-xs font-semibold text-[var(--ink-1)]">
          {value}
          <span className="text-[10px] font-normal text-[var(--ink-3)] ml-0.5">{unit}</span>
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
          className="h-7 w-7 rounded-full inline-flex items-center justify-center text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:bg-white/10 cursor-pointer transition-all active:scale-90"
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
  const [layoutStudioOpen, setLayoutStudioOpen] = useState(false);
  const [previewBursts, setPreviewBursts] = useState<Partial<Record<SoundProfileId, number>>>({});

  const theme = useSettingsStore((state) => state.theme);
  const surfaceStyle = useSettingsStore((state) => state.surfaceStyle);
  const setSurfaceStyle = useSettingsStore((state) => state.setSurfaceStyle);
  const experiencePreset = useSettingsStore((state) => state.experiencePreset);
  const applyExperiencePreset = useSettingsStore((state) => state.applyExperiencePreset);
  const fontFamily = useSettingsStore((state) => state.fontFamily);
  const setFontFamily = useSettingsStore((state) => state.setFontFamily);
  const clockFace = useSettingsStore((state) => state.clockFace);
  const soundProfile = useSettingsStore((state) => state.soundProfile);
  const setClockFace = useSettingsStore((state) => state.setClockFace);
  const setSoundProfile = useSettingsStore((state) => state.setSoundProfile);
  const customDurations = useSettingsStore((state) => state.customDurations);
  const autoStartBreak = useSettingsStore((state) => state.autoStartBreak);
  const autoStartNextFocus = useSettingsStore((state) => state.autoStartNextFocus);
  const soundChimeEnabled = useSettingsStore((state) => state.soundChimeEnabled);
  const tactileSoundEnabled = useSettingsStore((state) => state.tactileSoundEnabled);
  const wakeLockEnabled = useSettingsStore((state) => state.wakeLockEnabled);
  const notificationsEnabled = useSettingsStore((state) => state.notificationsEnabled);
  const guardrailMode = useSettingsStore((state) => state.guardrailMode);
  const setGuardrailMode = useSettingsStore((state) => state.setGuardrailMode);
  const setTheme = useSettingsStore((state) => state.setTheme);
  const updateCustomDurations = useSettingsStore((state) => state.updateCustomDurations);
  const toggleSetting = useSettingsStore((state) => state.toggleSetting);
  const hydrateSettings = useSettingsStore((state) => state.hydrate);
  const resetSettings = useSettingsStore((state) => state.resetDefaults);

  const syncCustomDurations = useFocusStore((state) => state.syncCustomDurations);
  const resetTimerToDefault = useFocusStore((state) => state.resetTimerToDefault);
  const sessions = useFocusStore((state) => state.sessions);
  const replaceSessions = useFocusStore((state) => state.replaceSessions);
  const hydrateSound = useSoundStore((state) => state.hydrate);
  const resetSound = useSoundStore((state) => state.resetDefaults);
  const pushToast = useToastStore((state) => state.push);

  const updaterPhase = useUpdaterStore((state) => state.phase);
  const updaterRelease = useUpdaterStore((state) => state.release);
  const updaterProgress = useUpdaterStore((state) => state.progress);
  const checkForUpdates = useUpdaterStore((state) => state.checkForUpdates);
  const openUpdateSheet = useUpdaterStore((state) => state.openSheet);

  const caps = platform.getCapabilities();
  const isBackgroundDownloading =
    updaterPhase === 'downloading' || updaterPhase === 'installing';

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
      settings: extractPersistedSettings(settingsState),
      sound: {
        masterVolume: soundState.masterVolume,
        levels: soundState.levels,
        activePresetId: soundState.activePresetId,
        backdropPresetId: soundState.backdropPresetId,
      },
    });
    downloadBackupFile(payload);
    void saveSnapshotToLocalVault(payload);
    triggerTactile('complete');
    pushToast('已导出备份并写入本机保险库', 'success');
  };

  const handleSaveLocalVaultNow = async () => {
    const soundState = useSoundStore.getState();
    const settingsState = useSettingsStore.getState();
    const payload = buildBackupPayload({
      sessions,
      settings: extractPersistedSettings(settingsState),
      sound: {
        masterVolume: soundState.masterVolume,
        levels: soundState.levels,
        activePresetId: soundState.activePresetId,
        backdropPresetId: soundState.backdropPresetId,
      },
    });
    const res = await saveSnapshotToLocalVault(payload);
    triggerTactile(res.ok ? 'complete' : 'reset');
    pushToast(
      res.ok ? `已实时保存至 ${res.locationLabel}` : '本机保险库写入失败，请尝试导出 JSON',
      res.ok ? 'success' : 'warning',
    );
  };

  const handleRestoreFromLocalDocuments = async () => {
    triggerTactile('press');
    if (caps.runtime !== 'capacitor') {
      fileInputRef.current?.click();
      return;
    }
    try {
      const picked = await pickLocalDocumentsBackup();
      if (picked.cancelled) return;
      if (!picked.payload) {
        pushToast('所选文件不是有效的 Continue 备份', 'warning');
        return;
      }
      const merged = mergeFocusSessions(sessions, picked.payload.sessions);
      replaceSessions(merged);
      if (picked.payload.settings && typeof picked.payload.settings === 'object') {
        hydrateSettings(picked.payload.settings as Parameters<typeof hydrateSettings>[0]);
      }
      if (picked.payload.sound && typeof picked.payload.sound === 'object') {
        hydrateSound(picked.payload.sound as Parameters<typeof hydrateSound>[0]);
      }
      syncCustomDurations();
      triggerTactile('complete');
      pushToast(`已合并恢复，当前共 ${merged.length} 条专注记录`, 'success');
    } catch {
      pushToast('读取本机文档备份失败', 'warning');
    }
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
    resetTimerToDefault();
    setConfirmResetOpen(false);
    triggerTactile('reset');
    pushToast('已恢复初始状态', 'info');
  };

  const handleSelectAndPreviewProfile = (id: SoundProfileId) => {
    setSoundProfile(id);
    setPreviewBursts((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    playTactileSound('complete', id);
    window.setTimeout(() => {
      playChime('start', id);
    }, 240);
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

  const currentClockName = CLOCK_FACES.find((item) => item.id === clockFace)?.name ?? clockFace;
  const currentSoundProfileName =
    SOUND_PROFILES.find((item) => item.id === soundProfile)?.name ?? soundProfile;

  return (
    <div className="app-page-container space-y-7">
      <header className="app-page-header">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.02em] leading-tight text-[var(--ink-1)]">
            设置
          </h1>
          <p className="text-xs text-[var(--ink-3)] mt-1">
            本地优先工作台，所有偏好与专注记录仅留存于当前设备。
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            triggerTactile('toggle');
            setLayoutStudioOpen(true);
          }}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          布局与材质工坊
        </Button>
      </header>

      {/* 分组 1：外观、主题与排版 */}
      <section className="space-y-3" aria-labelledby="section-appearance">
        <div id="section-appearance" className="app-section-eyebrow px-0.5">
          外观与排版
        </div>

        <GlassCard className="p-0 overflow-hidden divide-y divide-[var(--hairline)]">
          {/* 1.1 体验预设 */}
          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id="experience-heading" className="text-sm font-semibold text-[var(--ink-1)]">
                体验预设
              </h2>
              <span className="text-[11px] text-[var(--ink-3)]">一键切换界面密度与风格</span>
            </div>
            <div
              role="group"
              aria-labelledby="experience-heading"
              className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
            >
              {EXPERIENCE_PRESETS.map(({ id, label, description }) => {
                const active = experiencePreset === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      triggerTactile('press');
                      applyExperiencePreset(id);
                    }}
                    className={cn(
                      'surface-well cursor-pointer rounded-2xl px-3.5 py-3 text-left transition-all hover:-translate-y-0.5 active:scale-[0.98]',
                      active && 'ring-1 ring-[var(--accent)]',
                    )}
                  >
                    <span className="flex items-center justify-between gap-2 text-[13px] font-semibold text-[var(--ink-1)]">
                      {label}
                      {active && <Check aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />}
                    </span>
                    <span className="mt-1 block text-[11px] leading-relaxed text-[var(--ink-3)]">
                      {description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1.2 界面材质 */}
          <div className="px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-semibold text-[var(--ink-1)]">界面材质</div>
              <p className="mt-0.5 text-[11px] text-[var(--ink-3)]">
                默认克制哑光表面，或切换为全局 iOS 液态玻璃折射
              </p>
            </div>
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

          {/* 1.3 全局字体（以精致字形胶囊替代原生下拉菜单） */}
          <div className="px-4 sm:px-5 py-4 space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span id="ui-font-label" className="text-[13px] font-semibold text-[var(--ink-1)]">
                全局字体
              </span>
              <span className="text-[11px] text-[var(--ink-3)]">
                调用本机系统字库，零联网延迟
              </span>
            </div>
            <div
              role="group"
              aria-labelledby="ui-font-label"
              className="grid grid-cols-2 sm:grid-cols-5 gap-2"
            >
              {(Object.entries(UI_FONTS) as Array<[FontFamilyId, (typeof UI_FONTS)[FontFamilyId]]>).map(
                ([id, { label, stack }]) => {
                  const active = fontFamily === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        triggerTactile('detent');
                        setFontFamily(id);
                      }}
                      style={{ fontFamily: stack }}
                      className={cn(
                        'h-9 px-3 rounded-xl text-xs font-medium inline-flex items-center justify-between gap-1.5 cursor-pointer transition-all active:scale-[0.97]',
                        active
                          ? 'surface-panel text-[var(--ink-1)] ring-1 ring-[var(--accent)]'
                          : 'surface-well text-[var(--ink-2)] hover:text-[var(--ink-1)]',
                      )}
                    >
                      <span className="truncate">{label}</span>
                      {active && <Check className="h-3 w-3 text-[var(--accent)] shrink-0" />}
                    </button>
                  );
                },
              )}
            </div>
          </div>

          {/* 1.4 基底色彩主题 */}
          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[var(--ink-1)]">基底色彩主题</span>
              <span className="text-[11px] text-[var(--ink-3)]">墨石 · 素纸 · 松烟</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {THEMES.map((item) => {
                const active = theme === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      triggerTactile('press');
                      setTheme(item.id);
                    }}
                    className={cn(
                      'rounded-[18px] p-3 text-left cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.97]',
                      active
                        ? 'surface-well ring-1 ring-[var(--accent)]'
                        : 'surface-well hover:brightness-105',
                    )}
                  >
                    <div
                      className="h-14 rounded-xl border border-black/10 px-3 py-2 flex items-center justify-between mb-2.5"
                      style={{ backgroundColor: item.surface }}
                    >
                      <div className="space-y-1.5">
                        <span
                          className="block h-1.5 w-9 rounded-full opacity-80"
                          style={{ backgroundColor: item.ink }}
                        />
                        <span
                          className="inline-block h-2 w-7 rounded-full"
                          style={{ backgroundColor: item.accent }}
                        />
                      </div>
                      <div
                        className="h-9 w-9 rounded-full flex items-center justify-center border"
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

                    <div className="flex items-center justify-between gap-1">
                      <div className="min-w-0 truncate">
                        <span className="text-xs font-semibold text-[var(--ink-1)]">{item.name}</span>
                        <span className="text-[10px] text-[var(--ink-3)] ml-1.5">{item.english}</span>
                      </div>
                      {active && <Check className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />}
                    </div>
                    <div className="text-[11px] text-[var(--ink-3)] mt-0.5 truncate">{item.description}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </GlassCard>
      </section>

      {/* 分组 2：时钟数字与动态背景 */}
      <section className="space-y-3" aria-labelledby="section-clock-backdrop">
        <div id="section-clock-backdrop" className="app-section-eyebrow px-0.5">
          时钟与动态背景
        </div>
        <DisplayPersonalization />
      </section>

      {/* 分组 3：计时、声音与系统偏好（6 项默认收起的双栏图标折叠卡片） */}
      <section className="space-y-3" aria-labelledby="section-system">
        <div id="section-system" className="app-section-eyebrow px-0.5">
          计时、声音与系统偏好
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
          <SettingsDisclosure
            icon={Volume2}
            title="交互与钟磬声学主题"
            description="切换三套声学反馈主题，点击试听"
            badge={currentSoundProfileName}
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {SOUND_PROFILES.map((item) => {
                const active = soundProfile === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectAndPreviewProfile(item.id)}
                    className={cn(
                      'group rounded-2xl p-3.5 text-left cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.96]',
                      active
                        ? 'surface-well ring-1 ring-[var(--accent)]'
                        : 'surface-well',
                    )}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="h-8 w-8 rounded-xl surface-panel inline-flex items-center justify-center text-[var(--accent)]">
                        <MotionIcon burstKey={previewBursts[item.id]} variant="wave" showHalo>
                          <Volume2 className="h-3.5 w-3.5" />
                        </MotionIcon>
                      </span>
                      <span className="text-[10px] font-medium text-[var(--ink-3)]">
                        {active ? '使用中' : '试听'}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[var(--ink-1)]">{item.name}</div>
                    <div className="text-[10px] text-[var(--ink-3)] mt-1 leading-relaxed">
                      {item.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </SettingsDisclosure>

          <SettingsDisclosure
            icon={Watch}
            title="钟表样式"
            description="预览切换 7 款表盘，快捷键 C 轮换"
            badge={currentClockName}
          >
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
                      'rounded-2xl p-2.5 text-left cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.97]',
                      active
                        ? 'surface-well ring-1 ring-[var(--accent)]'
                        : 'surface-well',
                    )}
                  >
                    <div className="rounded-xl bg-[var(--surface-0)]/60 px-2 py-1.5 mb-2">
                      <ClockFacePreview id={face.id} active={active} />
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-[var(--ink-1)] truncate">{face.name}</span>
                      {active && <Check className="h-3 w-3 text-[var(--accent)] shrink-0" />}
                    </div>
                    <div className="text-[10px] text-[var(--ink-3)] mt-0.5 truncate">{face.english}</div>
                  </button>
                );
              })}
            </div>
          </SettingsDisclosure>

          <SettingsDisclosure
            icon={SlidersHorizontal}
            title="自定义模式时长"
            description="调整专注、短休、长休与长休间隔"
            badge={`${customDurations.focusMinutes}m · ${customDurations.shortBreakMinutes}m`}
          >
            <div className="grid grid-cols-2 gap-3">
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
          </SettingsDisclosure>

          <SettingsDisclosure
            icon={Bell}
            title="计时与提醒"
            description="专注护栏、音效、常亮与通知控制"
            badge={GUARDRAIL_MODES.find((m) => m.id === guardrailMode)?.label}
          >
            <div className="surface-well overflow-hidden rounded-2xl divide-y divide-[var(--hairline)]">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[var(--ink-1)]">专注护栏</div>
                  <div className="text-[11px] text-[var(--ink-3)] mt-0.5">
                    {GUARDRAIL_MODES.find((m) => m.id === guardrailMode)?.description}
                  </div>
                </div>
                <SegmentedControl<FocusGuardrailMode>
                  size="sm"
                  options={GUARDRAIL_MODES.map((m) => ({ id: m.id, label: m.label }))}
                  value={guardrailMode}
                  onChange={setGuardrailMode}
                />
              </div>
              <ToggleRow
                title="交互微音效"
                description="拨动表盘、切换分段与点击图标时的声学回响"
                checked={tactileSoundEnabled}
                onToggle={() => toggleSetting('tactileSoundEnabled')}
              />
              <ToggleRow
                title="阶段提示音"
                description="专注开始与结束时的空间钟磬泛音"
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
                title="系统通知与锁屏倒计时"
                description="在后台完成时推送提醒并在锁屏显示实时倒计时"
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
            </div>
          </SettingsDisclosure>

          <SettingsDisclosure
            icon={Database}
            title="数据与备份"
            description="本机持久化防丢失、JSON 导入导出与 WebDAV"
            badge={`${sessions.length} 条记录`}
          >
            <div className="rounded-2xl surface-well px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5 text-[11px]">
              <div className="min-w-0">
                <div className="font-semibold text-[var(--ink-1)]">本机持久化保险库（自动开启）</div>
                <div className="text-[var(--ink-3)] mt-0.5 leading-relaxed">
                  {caps.runtime === 'capacitor'
                    ? '每次专注自动双写至私有存储与 Documents/Continue，覆盖或重装不丢记录。'
                    : '自动镜像至本地 IndexedDB，并支持随时导出 JSON 文件留存。'}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 shrink-0">
                <Button variant="secondary" size="sm" onClick={() => void handleSaveLocalVaultNow()}>
                  立即存入本机
                </Button>
                <Button variant="subtle" size="sm" onClick={() => void handleRestoreFromLocalDocuments()}>
                  {caps.runtime === 'capacitor' ? '从 Documents 恢复' : '选择文件恢复'}
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={handleExportBackup}>
                <Download className="h-3.5 w-3.5" />
                导出 JSON
              </Button>
              <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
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
            <WebDavSyncPanel />
          </SettingsDisclosure>

          <SettingsDisclosure
            icon={Cpu}
            title="运行环境"
            description="查看设备形态、权限与平台能力"
            badge={caps.runtime.toUpperCase()}
          >
            <div className="surface-well overflow-hidden rounded-2xl divide-y divide-[var(--hairline)]">
              {envItems.map((item) => (
                <div
                  key={item.label}
                  className="px-4 py-2.5 flex items-center justify-between text-xs"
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
          </SettingsDisclosure>
        </div>
      </section>

      {/* 分组 4：关于与软件更新 */}
      <section className="space-y-3" aria-labelledby="about-heading">
        <div className="app-section-eyebrow px-0.5">关于与软件更新</div>
        <GlassCard className="p-5 space-y-4 text-xs text-[var(--ink-3)]">
          <footer className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src="/icons/icon-192.png"
                  alt=""
                  className="h-11 w-11 rounded-2xl border border-[var(--hairline-strong)] shrink-0"
                />
                <div className="min-w-0">
                  <h2 id="about-heading" className="text-sm font-semibold text-[var(--ink-1)]">
                    Continue（专注） · v{version}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[var(--ink-3)]">
                    本地优先的专注计时与声景工作台，记录与偏好仅保存在此设备。
                  </p>
                </div>
              </div>

              <Button
                variant={isBackgroundDownloading ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => {
                  triggerTactile('press');
                  if (isBackgroundDownloading) {
                    openUpdateSheet();
                  } else {
                    void checkForUpdates();
                  }
                }}
              >
                <RefreshCw className={cn('h-3.5 w-3.5', isBackgroundDownloading && 'animate-spin')} />
                {isBackgroundDownloading
                  ? `下载中 ${updaterProgress.percent >= 0 ? `${updaterProgress.percent}%` : '…'}`
                  : '查看版本'}
              </Button>
            </div>

            {isBackgroundDownloading && updaterRelease && (
              <button
                type="button"
                onClick={() => {
                  triggerTactile('detent');
                  openUpdateSheet();
                }}
                className="w-full rounded-2xl surface-well px-4 py-3 text-left space-y-2 cursor-pointer transition-all hover:brightness-105"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-[var(--ink-1)]">
                    正在后台下载 {updaterRelease.tagName} · 点击查看详情
                  </span>
                  <span className="tabular-nums font-semibold text-[var(--accent)]">
                    {updaterProgress.percent >= 0 ? `${updaterProgress.percent}%` : '连接中…'}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--surface-3)]/80 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-200 ease-out"
                    style={{
                      width: `${updaterProgress.percent >= 0 ? Math.max(4, updaterProgress.percent) : 30}%`,
                    }}
                  />
                </div>
              </button>
            )}

            <div className="flex flex-wrap items-center gap-4 border-t border-[var(--hairline)] pt-3 text-[11px]">
              <a
                className="hover:text-[var(--ink-1)] transition-colors"
                href="https://github.com/Continue-Qiu/Continue"
                target="_blank"
                rel="noreferrer"
              >
                项目主页
              </a>
              <a
                className="hover:text-[var(--ink-1)] transition-colors"
                href={RELEASES_LATEST_PAGE}
                target="_blank"
                rel="noreferrer"
              >
                发行版本
              </a>
              <a
                className="hover:text-[var(--ink-1)] transition-colors"
                href="https://github.com/Continue-Qiu/Continue/issues"
                target="_blank"
                rel="noreferrer"
              >
                反馈问题
              </a>
            </div>
          </footer>
        </GlassCard>
      </section>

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

      <LayoutStudioSheet open={layoutStudioOpen} onClose={() => setLayoutStudioOpen(false)} />
    </div>
  );
}
