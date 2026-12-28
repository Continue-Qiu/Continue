import { create } from 'zustand';
import { version as APP_VERSION } from '../../../../package.json';
import { useFocusStore } from '@/features/focus/store/useFocusStore';
import {
  extractPersistedSettings,
  useSettingsStore,
} from '@/features/settings/store/useSettingsStore';
import { useSoundStore } from '@/features/soundscape/store/useSoundStore';
import { buildBackupPayload } from '@/infrastructure/storage/localRepository';
import { saveSnapshotToLocalVault } from '@/infrastructure/storage/localVault';
import {
  cancelNativeUpdateDownload,
  compareSemver,
  fetchLatestRelease,
  moveNativeUpdateToBackground,
  subscribeNativeInstallResult,
  triggerLatestInstall,
  type LatestReleaseInfo,
  type UpdateDownloadProgress,
} from '@/platform/appUpdater';
import { useToastStore } from '@/shared/store/useToastStore';

export type UpdaterPhase =
  | 'idle'
  | 'checking'
  | 'ready'
  | 'downloading'
  | 'installing'
  | 'error';

interface UpdaterState {
  sheetOpen: boolean;
  phase: UpdaterPhase;
  release: LatestReleaseInfo | null;
  hasNewer: boolean;
  inBackground: boolean;
  progress: UpdateDownloadProgress;
  hint: string | null;
  errorMessage: string | null;
  openSheet: () => void;
  closeSheet: () => void;
  checkForUpdates: () => Promise<void>;
  startDownload: (release: LatestReleaseInfo) => Promise<void>;
  switchToBackground: () => Promise<void>;
  cancelDownload: () => Promise<void>;
}

const INITIAL_PROGRESS: UpdateDownloadProgress = {
  phase: 'connecting',
  percent: 0,
  downloadedBytes: 0,
  totalBytes: 0,
  speedBps: 0,
};

let activeAbortController: AbortController | null = null;

export const useUpdaterStore = create<UpdaterState>((set, get) => ({
  sheetOpen: false,
  phase: 'idle',
  release: null,
  hasNewer: false,
  inBackground: false,
  progress: INITIAL_PROGRESS,
  hint: null,
  errorMessage: null,

  openSheet: () => set({ sheetOpen: true }),

  closeSheet: () => {
    const state = get();
    if (state.phase === 'downloading') {
      // 关闭下载中弹窗自动视为转入后台继续，不中断下载
      void state.switchToBackground();
      return;
    }
    set({ sheetOpen: false });
  },

  checkForUpdates: async () => {
    const current = get();
    // 若已有后台下载正在进行，直接重新展开实时进度弹窗
    if (current.phase === 'downloading' || current.phase === 'installing') {
      set({ sheetOpen: true, inBackground: false });
      return;
    }

    set({
      sheetOpen: true,
      phase: 'checking',
      hint: null,
      errorMessage: null,
      inBackground: false,
    });

    try {
      const release = await fetchLatestRelease();
      const hasNewer = compareSemver(release.version, APP_VERSION) > 0;
      set({
        release,
        hasNewer,
        phase: 'ready',
        hint: hasNewer ? null : '当前已是最新版本，无需重新下载安装。',
      });
      if (hasNewer && release.apkUrl) {
        await get().startDownload(release);
      }
    } catch {
      set({
        phase: 'error',
        errorMessage: '获取最新版本信息失败，请检查网络连接或前往 GitHub 发布页查看。',
      });
    }
  },

  startDownload: async (release) => {
    if (get().phase === 'downloading') return;

    activeAbortController?.abort();
    activeAbortController = new AbortController();

    const totalHint = release.apkSizeBytes ?? 0;
    // 更新拉起前强制落盘至本机持久化保险库（含 Documents/Continue），确保任何更新或重装场景零数据丢失
    const focusState = useFocusStore.getState();
    const settingsState = useSettingsStore.getState();
    const soundState = useSoundStore.getState();
    void saveSnapshotToLocalVault(
      buildBackupPayload({
        sessions: focusState.sessions,
        settings: extractPersistedSettings(settingsState),
        sound: {
          masterVolume: soundState.masterVolume,
          levels: soundState.levels,
          activePresetId: soundState.activePresetId,
          backdropPresetId: soundState.backdropPresetId,
        },
      }),
    );

    const unsubscribeInstallResult = subscribeNativeInstallResult((ev) => {
      if (ev.status === 'signature_conflict' || ev.status === 'failed' || ev.status === 'storage_full') {
        set({
          phase: 'ready',
          inBackground: false,
          sheetOpen: true,
          hint: ev.message,
        });
        useToastStore.getState().push(ev.message, 'warning');
      } else if (ev.status === 'aborted') {
        set({ phase: 'ready', inBackground: false, hint: ev.message });
      }
    });

    set({
      release,
      hasNewer: compareSemver(release.version, APP_VERSION) > 0,
      phase: 'downloading',
      hint: null,
      errorMessage: null,
      progress: {
        phase: 'connecting',
        percent: 0,
        downloadedBytes: 0,
        totalBytes: totalHint,
        speedBps: 0,
      },
    });

    try {
      const outcome = await triggerLatestInstall(release, {
        background: get().inBackground,
        signal: activeAbortController.signal,
        onProgress: (progress) => {
          if (progress.phase === 'cancelled') return;
          set({
            phase: progress.phase === 'installing' ? 'installing' : 'downloading',
            progress,
          });
        },
      });

      const wasBackground = get().inBackground;
      if (outcome === 'cancelled') {
        set({
          phase: 'ready',
          inBackground: false,
          hint: '已取消下载，随时可重新开始。',
          progress: INITIAL_PROGRESS,
        });
        return;
      }

      if (outcome === 'permission_required') {
        set({
          phase: 'ready',
          inBackground: false,
          sheetOpen: true,
          hint: '请在系统设置中允许「安装未知应用」后，再次点击立即安装。',
        });
        return;
      }

      const hint =
        outcome === 'launched'
          ? '安装包下载完成，已拉起系统安装程序。'
          : outcome === 'browser_download'
            ? '安装包已开始下载，完成后请在浏览器下载栏点击安装。'
            : '已打开发行页面，可手动下载最新版安装包。';

      set({
        phase: 'ready',
        inBackground: false,
        hint,
        progress: {
          phase: 'installing',
          percent: 100,
          downloadedBytes: release.apkSizeBytes ?? get().progress.downloadedBytes,
          totalBytes: release.apkSizeBytes ?? get().progress.totalBytes,
          speedBps: 0,
        },
      });

      if (wasBackground) {
        useToastStore.getState().push(
          outcome === 'launched'
            ? `Continue ${release.tagName} 后台下载完成，已拉起安装`
            : `Continue ${release.tagName} 下载已就绪`,
          'success',
        );
      }
    } catch {
      const wasBackground = get().inBackground;
      set({
        phase: 'ready',
        inBackground: false,
        hint: '自动下载安装失败，可重试或点击下方按钮前往发布页下载。',
      });
      if (wasBackground) {
        useToastStore.getState().push('后台更新下载失败，请前往「设置 → 关于」重试', 'warning');
      }
    } finally {
      activeAbortController = null;
      window.setTimeout(unsubscribeInstallResult, 60_000);
    }
  },

  switchToBackground: async () => {
    set({ inBackground: true, sheetOpen: false });
    await moveNativeUpdateToBackground();
    useToastStore.getState().push('已转入后台更新，可继续专注，完成后自动提示安装', 'info');
  },

  cancelDownload: async () => {
    activeAbortController?.abort();
    activeAbortController = null;
    await cancelNativeUpdateDownload();
    set({
      phase: 'ready',
      inBackground: false,
      hint: '已取消本次下载。',
      progress: INITIAL_PROGRESS,
    });
    useToastStore.getState().push('已取消版本下载', 'info');
  },
}));
