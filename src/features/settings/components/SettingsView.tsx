import {
  Check,
  ChevronDown,
  Download,
  LayoutGrid,
  Minus,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { version } from '../../../../package.json';
import { CLOCK_FACES, SOUND_PROFILES, THEMES } from '@/domain/constants/presets';
import type { FocusGuardrailMode, SoundProfileId, SurfaceStyleId } from '@/domain/models/focus';
import { ClockFacePreview } from '@/features/focus/components/clocks/ClockStyleSheet';
import { LayoutStudioSheet } from '@/features/focus/components/LayoutStudioSheet';
import { DisplayPersonalization } from '@/features/settings/components/DisplayPersonalization';
import { WebDavSyncPanel } from '@/features/settings/components/WebDavSyncPanel';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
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
import { platform } from '@/platform';
import {
  RELEASES_LATEST_PAGE,
  compareSemver,
  fetchLatestRelease,
  triggerLatestInstall,
  type LatestReleaseInfo,
} from '@/platform/appUpdater';
import { Button } from '@/shared/components/Button';
import { GlassCard } from '@/shared/components/GlassCard';
import { MotionIcon } from '@/shared/components/MotionIcon';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { Sheet } from '@/shared/components/Sheet';
import { useToastStore } from '@/shared/store/useToastStore';
import { cn } from '@/shared/utils/cn';

function SettingsDisclosure({ title, description, badge, children }: {
  title: string;
  description: string;
  badge?: string;
  children: ReactNode;
}) {
  return (
    <details className="group surface-card rounded-[22px]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-[22px] p-4 focus-visible:outline-2 focus-visible:outline-[var(--accent)] [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-[var(--ink-1)]">{title}</span>
          <span className="mt-0.5 block text-xs text-[var(--ink-3)] truncate">{description}</span>
        </span>
        <span className="flex items-center gap-2 shrink-0">
          {badge && (
            <span className="rounded-full surface-well px-2.5 py-0.5 text-[10px] font-medium text-[var(--ink-2)] tabular-nums">
              {badge}
            </span>
          )}
          <ChevronDown aria-hidden="true" className="h-4 w-4 text-[var(--ink-3)] transition-transform group-open:rotate-180" />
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
    <div className="flex items-center justify-between gap-4 px-5 py-3.5">
      <div className="min-w-0">
        <div className="text-sm font-medium text-[var(--ink-1)]">{title}</div>
        <div className="text-xs text-[var(--ink-3)] mt-0.5">{description}</div>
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
    <div className="space-y-2">
      <div className="text-[11px] text-[var(--ink-3)]">{label}</div>
      <div className="flex items-center justify-between h-10 px-1.5 rounded-full surface-well">
        <button
          type="button"
          onClick={() => {
            if (value > min) {
              triggerTactile('detent');
              onChange(value - 1);
            }
          }}
          aria-label={`减少${label}`}
          className="h-7 w-7 rounded-full inline-flex items-center justify-center text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:bg-white/10 cursor-pointer transition-all active:scale-88"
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
          className="h-7 w-7 rounded-full inline-flex items-center justify-center text-[var(--ink-2)] hover:text-[var(--ink-1)] hover:bg-white/10 cursor-pointer transition-all active:scale-88"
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
  const [versionSheetOpen, setVersionSheetOpen] = useState(false);
  const [updateState, setUpdateState] = useState<
    | { phase: 'idle' }
    | { phase: 'checking' }
    | { phase: 'installing'; release: LatestReleaseInfo }
    | { phase: 'ready'; release: LatestReleaseInfo; hasNewer: boolean; hint?: string }
    | { phase: 'error'; message: string }
  >({ phase: 'idle' });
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
      settings: extractPersistedSettings(settingsState),
      sound: {
        masterVolume: soundState.masterVolume,
        levels: soundState.levels,
        activePresetId: soundState.activePresetId,
        backdropPresetId: soundState.backdropPresetId,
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

  const handleSelectAndPreviewProfile = (id: SoundProfileId) => {
    setSoundProfile(id);
    setPreviewBursts((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    playTactileSound('complete', id);
    window.setTimeout(() => {
      playChime('start', id);
    }, 240);
  };

  const launchLatestInstall = async (release: LatestReleaseInfo) => {
    setUpdateState({ phase: 'installing', release });
    try {
      const outcome = await triggerLatestInstall(release);
      if (outcome === 'permission_required') {
        setUpdateState({
          phase: 'ready',
          release,
          hasNewer: compareSemver(release.version, version) > 0,
          hint: '请在系统设置中允许「安装未知应用」后，再次点击立即安装。',
        });
        return;
      }
      if (outcome === 'launched') {
        setUpdateState({
          phase: 'ready',
          release,
          hasNewer: compareSemver(release.version, version) > 0,
          hint: '已拉起系统安装程序。',
        });
        return;
      }
      if (outcome === 'browser_download') {
        setUpdateState({
          phase: 'ready',
          release,
          hasNewer: compareSemver(release.version, version) > 0,
          hint: '已自动开始下载最新安装包，请在浏览器下载完成后点击安装。',
        });
        return;
      }
      setUpdateState({
        phase: 'ready',
        release,
        hasNewer: compareSemver(release.version, version) > 0,
        hint: '已打开发行页面，可手动下载最新版安装包。',
      });
    } catch {
      setUpdateState({
        phase: 'ready',
        release,
        hasNewer: compareSemver(release.version, version) > 0,
        hint: '自动拉起安装失败，请点击下方按钮前往发布页下载。',
      });
    }
  };

  const handleCheckAndInstallVersion = async () => {
    triggerTactile('press');
    setVersionSheetOpen(true);
    setUpdateState({ phase: 'checking' });
    try {
      const release = await fetchLatestRelease();
      const hasNewer = compareSemver(release.version, version) > 0;
      if (hasNewer && release.apkUrl) {
        await launchLatestInstall(release);
        return;
      }
      setUpdateState({
        phase: 'ready',
        release,
        hasNewer,
        hint: hasNewer ? undefined : '当前已是最新版本，无需重新下载安装。',
      });
    } catch {
      setUpdateState({
        phase: 'error',
        message: '获取最新版本信息失败，请检查网络连接或前往 GitHub 发布页查看。',
      });
    }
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
    <div className="app-page-container space-y-6 sm:space-y-7">
      <header className="app-page-header">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.02em] leading-tight text-[var(--ink-1)]">
            设置
          </h1>
          <p className="text-xs text-[var(--ink-3)] mt-1">
            所有偏好与专注记录均保存在本地设备。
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
          打开布局工坊
        </Button>
      </header>

      {/* 体验预设、界面材质与全局字体统一卡片 */}
      <GlassCard className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="experience-heading" className="text-sm font-semibold text-[var(--ink-1)]">体验预设</h2>
          <span className="text-[11px] text-[var(--ink-3)]">一键切换舞台密度与风格</span>
        </div>
        <div role="group" aria-labelledby="experience-heading" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {EXPERIENCE_PRESETS.map(({ id, label, description }) => (
            <button
              key={id}
              type="button"
              aria-pressed={experiencePreset === id}
              onClick={() => {
                triggerTactile('press');
                applyExperiencePreset(id);
              }}
              className={cn(
                'surface-well cursor-pointer rounded-2xl px-3.5 py-3 text-left transition-all hover:-translate-y-0.5 active:scale-[0.98]',
                experiencePreset === id && 'ring-1 ring-[var(--accent)]',
              )}
            >
              <span className="flex items-center justify-between gap-2 text-sm font-medium text-[var(--ink-1)]">
                {label}
                {experiencePreset === id && <Check aria-hidden="true" className="h-4 w-4 text-[var(--accent)]" />}
              </span>
              <span className="mt-1 block text-[11px] leading-relaxed text-[var(--ink-3)]">{description}</span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[var(--hairline)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[var(--ink-1)]">界面材质</div>
              <p className="mt-0.5 text-xs text-[var(--ink-3)]">低干扰哑光或全局液态玻璃</p>
            </div>
            <SegmentedControl<SurfaceStyleId>
              size="sm"
              options={[
                { id: 'default', label: '默认' },
                { id: 'glass', label: '液态玻璃' },
              ]}
              value={surfaceStyle}
              onChange={setSurfaceStyle}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 md:border-l md:border-[var(--hairline)] md:pl-4">
            <div>
              <label htmlFor="ui-font" className="text-sm font-medium text-[var(--ink-1)]">全局字体</label>
              <p id="ui-font-hint" className="mt-0.5 text-xs text-[var(--ink-3)]">使用本地字体，未安装自动回退</p>
            </div>
            <select
              id="ui-font"
              aria-describedby="ui-font-hint"
              className="surface-well cursor-pointer rounded-xl px-3 py-2 text-xs font-medium text-[var(--ink-1)]"
              style={{ colorScheme: theme === 'paper' ? 'light' : 'dark' }}
              value={fontFamily}
              onChange={(event) => {
                triggerTactile('detent');
                setFontFamily(event.currentTarget.value as FontFamilyId);
              }}
            >
              {Object.entries(UI_FONTS).map(([id, { label }]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </div>
        </div>
      </GlassCard>

      {/* 基底色彩主题 */}
      <GlassCard className="space-y-3.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-[var(--ink-1)]">基底色彩主题</span>
          <span className="text-[11px] text-[var(--ink-3)]">适配墨石 / 素纸 / 松烟</span>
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
                  'rounded-[20px] p-3.5 text-left cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.97]',
                  active
                    ? 'surface-well ring-1 ring-[var(--accent)] border-[var(--accent)]'
                    : 'surface-well hover:brightness-105',
                )}
              >
                <div
                  className="h-18 rounded-xl border border-black/10 p-3 flex items-center justify-between mb-2.5"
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
                      className="inline-block h-2.5 w-8 rounded-full mt-1"
                      style={{ backgroundColor: item.accent }}
                    />
                  </div>
                  <div
                    className="h-11 w-11 rounded-full flex items-center justify-center border-2"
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
                    <span className="text-sm font-semibold text-[var(--ink-1)]">{item.name}</span>
                    <span className="text-[10px] text-[var(--ink-3)] ml-1.5">{item.english}</span>
                  </div>
                  {active && <Check className="h-4 w-4 text-[var(--accent)]" />}
                </div>
                <div className="text-[11px] text-[var(--ink-3)] mt-1">{item.description}</div>
              </button>
            );
          })}
        </div>
      </GlassCard>

      <DisplayPersonalization />

      {/* 进阶偏好与系统能力（平铺双栏折叠卡片，保持默认收起） */}
      <section className="space-y-3">
        <div className="app-section-eyebrow px-0.5">计时、声音与系统偏好</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
      <SettingsDisclosure
        title="交互与钟磬声学主题"
        description="切换三套声学反馈主题，点击即可试听"
        badge={currentSoundProfileName}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {SOUND_PROFILES.map((item) => {
            const active = soundProfile === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectAndPreviewProfile(item.id)}
                className={cn(
                  'group rounded-[22px] p-4 text-left cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.96]',
                  active
                    ? 'surface-card ring-1 ring-[var(--accent)] border-[var(--accent)]'
                    : 'surface-card',
                )}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="h-9 w-9 rounded-xl surface-panel inline-flex items-center justify-center text-[var(--accent)]">
                    <MotionIcon burstKey={previewBursts[item.id]} variant="wave" showHalo>
                      <Volume2 className="h-4 w-4" />
                    </MotionIcon>
                  </span>
                  {active ? (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                      使用中
                    </span>
                  ) : (
                    <span className="text-[10px] text-[var(--ink-3)] group-hover:text-[var(--ink-1)]">
                      试听
                    </span>
                  )}
                </div>
                <div className="text-sm font-semibold text-[var(--ink-1)]">{item.name}</div>
                <div className="text-[10px] font-mono text-[var(--ink-3)] mt-0.5">
                  {item.english}
                </div>
                <div className="text-[11px] text-[var(--ink-2)] mt-1.5 leading-relaxed">
                  {item.description}
                </div>
              </button>
            );
          })}
        </div>
      </SettingsDisclosure>

      {/* 钟表样式 */}
      <SettingsDisclosure
        title="钟表样式"
        description="预览和切换表盘，也可按快捷键 C 快速轮换"
        badge={currentClockName}
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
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
                  'rounded-[22px] p-3 text-left cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.97]',
                  active
                    ? 'surface-card ring-1 ring-[var(--accent)] border-[var(--accent)]'
                    : 'surface-card',
                )}
              >
                <div className="rounded-2xl surface-well px-2 py-2 mb-2.5">
                  <ClockFacePreview id={face.id} active={active} />
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-[var(--ink-1)]">{face.name}</span>
                  {active && <Check className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />}
                </div>
                <div className="text-[10px] text-[var(--ink-3)] mt-0.5">{face.english}</div>
              </button>
            );
          })}
        </div>
      </SettingsDisclosure>

      {/* 自定义节奏步进器 */}
      <SettingsDisclosure
        title="自定义模式时长"
        description="调整专注、短休、长休与长休间隔"
        badge={`${customDurations.focusMinutes}m · ${customDurations.shortBreakMinutes}m`}
      >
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
      </SettingsDisclosure>

      {/* 交互与行为 */}
      <SettingsDisclosure
        title="计时与提醒"
        description="专注护栏、音效、屏幕常亮、锁屏通知与自动计时"
        badge={GUARDRAIL_MODES.find((m) => m.id === guardrailMode)?.label}
      >
      <div className="surface-well overflow-hidden rounded-2xl divide-y divide-[var(--hairline)]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="min-w-0">
            <div className="text-sm font-medium text-[var(--ink-1)]">专注护栏</div>
            <div className="text-xs text-[var(--ink-3)] mt-0.5">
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
          title="系统通知"
          description="后台完成时推送提醒（需 HTTPS 或原生权限）"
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

      {/* 数据管理 */}
      <SettingsDisclosure
        title="数据与备份"
        description="JSON 导入导出、WebDAV 无账号同步与跨端快照"
        badge={`${sessions.length} 条记录`}
      >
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

      {/* 环境与封装诊断 */}
      <SettingsDisclosure
        title="运行环境"
        description="查看设备、权限与平台能力"
        badge={caps.runtime.toUpperCase()}
      >
        <div className="surface-well overflow-hidden rounded-2xl divide-y divide-[var(--hairline)]">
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
      </SettingsDisclosure>
        </div>
      </section>

      <GlassCard className="p-5 text-xs text-[var(--ink-3)]">
        <footer aria-labelledby="about-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="about-heading" className="text-sm font-semibold text-[var(--ink-1)]">关于</h2>
              <p className="mt-1">Continue（专注） · v{version}</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleCheckAndInstallVersion()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              查看版本
            </Button>
          </div>
          <p className="mt-2 leading-relaxed">本地优先的专注计时与声景工作台，记录与偏好仅保存在此设备。</p>
          <div className="mt-3 flex flex-wrap gap-4 border-t border-[var(--hairline)] pt-3">
            <a className="underline hover:text-[var(--ink-1)]" href="https://github.com/Continue-Qiu/Continue" target="_blank" rel="noreferrer">项目主页</a>
            <a className="underline hover:text-[var(--ink-1)]" href={RELEASES_LATEST_PAGE} target="_blank" rel="noreferrer">发行版本</a>
            <a className="underline hover:text-[var(--ink-1)]" href="https://github.com/Continue-Qiu/Continue/issues" target="_blank" rel="noreferrer">反馈问题</a>
          </div>
        </footer>
      </GlassCard>

      <Sheet
        open={versionSheetOpen}
        onClose={() => setVersionSheetOpen(false)}
        title="版本与更新"
        subtitle={`当前安装版本：v${version}`}
      >
        <div className="space-y-4">
          {updateState.phase === 'checking' && (
            <div className="rounded-xl surface-well p-4 text-xs text-[var(--ink-2)] flex items-center gap-2.5">
              <RefreshCw className="h-4 w-4 animate-spin text-[var(--accent)] shrink-0" />
              <span>正在查询最新版本并准备安装…</span>
            </div>
          )}

          {updateState.phase === 'installing' && (
            <div className="rounded-xl surface-well p-4 text-xs text-[var(--ink-1)] flex items-center gap-2.5">
              <Download className="h-4 w-4 animate-pulse text-[var(--accent)] shrink-0" />
              <span>正在拉起 {updateState.release.tagName} 安装程序，请稍候…</span>
            </div>
          )}

          {updateState.phase === 'error' && (
            <div className="space-y-3">
              <div className="rounded-xl surface-well p-4 text-xs text-[var(--danger)]">
                {updateState.message}
              </div>
              <Button
                variant="primary"
                className="w-full"
                onClick={() => window.open(RELEASES_LATEST_PAGE, '_blank', 'noopener,noreferrer')}
              >
                前往打开发布页
              </Button>
            </div>
          )}

          {updateState.phase === 'ready' && (
            <div className="space-y-3">
              <div className="rounded-xl surface-well p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[var(--ink-1)]">
                    {updateState.release.name}
                  </span>
                  <span className="text-[11px] font-mono text-[var(--ink-2)]">
                    {updateState.hasNewer ? '发现新版本' : '已是最新'}
                  </span>
                </div>
                {updateState.hint && (
                  <p className="text-xs text-[var(--accent-break)]">{updateState.hint}</p>
                )}
                {updateState.release.notes && (
                  <p className="text-xs text-[var(--ink-3)] whitespace-pre-line line-clamp-6 leading-relaxed">
                    {updateState.release.notes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {updateState.release.apkUrl && (
                  <Button
                    variant={updateState.hasNewer ? 'primary' : 'secondary'}
                    className="flex-1"
                    onClick={() => void launchLatestInstall(updateState.release)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    {updateState.hasNewer
                      ? `立即安装 ${updateState.release.tagName}`
                      : `重新安装 ${updateState.release.tagName}`}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  onClick={() =>
                    window.open(updateState.release.htmlUrl || RELEASES_LATEST_PAGE, '_blank', 'noopener,noreferrer')
                  }
                >
                  打开发布页
                </Button>
              </div>
            </div>
          )}
        </div>
      </Sheet>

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
