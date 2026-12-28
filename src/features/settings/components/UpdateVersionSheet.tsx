import { Download, Minimize2, RefreshCw, XCircle } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import { version as APP_VERSION } from '../../../../package.json';
import { useUpdaterStore } from '@/features/settings/store/useUpdaterStore';
import { triggerTactile } from '@/infrastructure/audio/tactileSound';
import {
  RELEASES_LATEST_PAGE,
  formatTransferSize,
  formatTransferSpeed,
} from '@/platform/appUpdater';
import { detectRuntimePlatform } from '@/platform/detector';
import { Button } from '@/shared/components/Button';
import { Sheet } from '@/shared/components/Sheet';

type ParsedReleaseBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'bullet'; text: string }
  | { kind: 'paragraph'; text: string };

function renderInlineMarkdown(text: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--ink-1)]">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[var(--surface-3)]/70 px-1 py-0.5 font-mono text-[10.5px] text-[var(--ink-1)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{token}</Fragment>;
  });
}

function parseReleaseNotes(raw: string): ParsedReleaseBlock[] {
  const blocks: ParsedReleaseBlock[] = [];
  for (const rawLine of raw.replace(/\r\n/g, '\n').split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    // 跳过顶部重复的版本/标签/体积元数据行，保持更新说明聚焦真实变动
    if (/^#\s+/.test(line)) continue;
    if (/^[-*]\s+\*\*(版本|标签|包名|APK\s*体积|SHA-256)\*\*/i.test(line)) continue;
    if (/^#{2,3}\s+/.test(line)) {
      blocks.push({ kind: 'heading', text: line.replace(/^#{2,3}\s+/, '').trim() });
      continue;
    }
    if (/^[-*•]\s+/.test(line)) {
      blocks.push({ kind: 'bullet', text: line.replace(/^[-*•]\s+/, '').trim() });
      continue;
    }
    blocks.push({ kind: 'paragraph', text: line });
  }
  return blocks;
}

/**
 * 全局版本更新抽屉（挂载于 AppShell，跨页面不中断后台下载）
 */
export function UpdateVersionSheet() {
  const sheetOpen = useUpdaterStore((s) => s.sheetOpen);
  const phase = useUpdaterStore((s) => s.phase);
  const release = useUpdaterStore((s) => s.release);
  const hasNewer = useUpdaterStore((s) => s.hasNewer);
  const progress = useUpdaterStore((s) => s.progress);
  const hint = useUpdaterStore((s) => s.hint);
  const errorMessage = useUpdaterStore((s) => s.errorMessage);
  const closeSheet = useUpdaterStore((s) => s.closeSheet);
  const startDownload = useUpdaterStore((s) => s.startDownload);
  const switchToBackground = useUpdaterStore((s) => s.switchToBackground);
  const cancelDownload = useUpdaterStore((s) => s.cancelDownload);

  const isNative = detectRuntimePlatform() === 'capacitor';
  const isTransferring = phase === 'downloading' || phase === 'installing';
  const determinate = progress.percent >= 0;
  const barPercent = determinate ? Math.max(2, Math.min(100, progress.percent)) : 35;
  const speedText = formatTransferSpeed(progress.speedBps);
  const parsedNotes = release?.notes ? parseReleaseNotes(release.notes) : [];

  return (
    <Sheet
      open={sheetOpen}
      onClose={closeSheet}
      title="软件更新"
      subtitle={`当前安装版本：v${APP_VERSION}`}
    >
      <div className="space-y-4">
        {phase === 'checking' && (
          <div className="rounded-2xl surface-well p-4 text-xs text-[var(--ink-2)] flex items-center gap-3">
            <RefreshCw className="h-4 w-4 animate-spin text-[var(--accent)] shrink-0" />
            <span>正在连接 GitHub 检查最新版本…</span>
          </div>
        )}

        {isTransferring && release && (
          <div className="space-y-4">
            <div className="rounded-2xl surface-well p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Download className="h-4 w-4 text-[var(--accent)] shrink-0 animate-pulse" />
                  <span className="text-sm font-semibold text-[var(--ink-1)] truncate">
                    {phase === 'installing'
                      ? `正在拉起 ${release.tagName} 安装程序`
                      : progress.phase === 'connecting'
                        ? `正在连接下载 ${release.tagName}`
                        : `正在下载 ${release.tagName}`}
                  </span>
                </div>
                <span className="text-xs font-semibold tabular-nums text-[var(--ink-1)] shrink-0">
                  {determinate ? `${progress.percent}%` : '下载中…'}
                </span>
              </div>

              {/* 实时平滑下载进度条 */}
              <div
                role="progressbar"
                aria-label="版本更新下载进度"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={determinate ? progress.percent : undefined}
                className="relative h-2 w-full rounded-full bg-[var(--surface-3)]/80 overflow-hidden"
              >
                <div
                  className={
                    determinate
                      ? 'h-full rounded-full bg-[var(--accent)] transition-[width] duration-200 ease-out'
                      : 'h-full w-1/3 rounded-full bg-[var(--accent)] animate-pulse'
                  }
                  style={determinate ? { width: `${barPercent}%` } : undefined}
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-3)] tabular-nums">
                <span>
                  {progress.totalBytes > 0
                    ? `${formatTransferSize(progress.downloadedBytes)} / ${formatTransferSize(progress.totalBytes)}`
                    : progress.downloadedBytes > 0
                      ? `已下载 ${formatTransferSize(progress.downloadedBytes)}`
                      : '等待服务器响应…'}
                </span>
                <span>{speedText || (phase === 'installing' ? '校验就绪' : '稳定通道')}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                className="flex-1"
                onClick={() => {
                  triggerTactile('detent');
                  void switchToBackground();
                }}
              >
                <Minimize2 className="h-3.5 w-3.5" />
                转入后台更新
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  triggerTactile('reset');
                  void cancelDownload();
                }}
              >
                <XCircle className="h-3.5 w-3.5" />
                取消
              </Button>
            </div>
          </div>
        )}

        {phase === 'error' && (
          <div className="space-y-3">
            <div className="rounded-2xl surface-well p-4 text-xs text-[var(--danger)] leading-relaxed">
              {errorMessage}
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

        {phase === 'ready' && release && (
          <div className="space-y-3">
            <div className="rounded-2xl surface-well p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--ink-1)]">{release.name}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {release.apkSizeBytes ? (
                    <span className="text-[10px] font-mono text-[var(--ink-3)]">
                      {formatTransferSize(release.apkSizeBytes)}
                    </span>
                  ) : null}
                  <span className="rounded-full surface-panel px-2 py-0.5 text-[10px] font-medium text-[var(--ink-2)]">
                    {hasNewer ? '发现新版本' : '已是最新'}
                  </span>
                </div>
              </div>
              {hint && <p className="text-xs text-[var(--accent-break)]">{hint}</p>}
              {parsedNotes.length > 0 && (
                <div className="max-h-[32dvh] calm-scroll border-t border-[var(--hairline)] pt-2.5 pr-1 space-y-1.5 text-xs text-[var(--ink-2)] leading-relaxed">
                  {parsedNotes.map((block, idx) => {
                    if (block.kind === 'heading') {
                      return (
                        <div
                          key={idx}
                          className="pt-1 text-[11px] font-semibold tracking-wide text-[var(--ink-1)]"
                        >
                          {renderInlineMarkdown(block.text)}
                        </div>
                      );
                    }
                    if (block.kind === 'bullet') {
                      return (
                        <div key={idx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1 w-1 rounded-full bg-[var(--accent)] shrink-0" />
                          <span className="min-w-0">{renderInlineMarkdown(block.text)}</span>
                        </div>
                      );
                    }
                    return <p key={idx}>{renderInlineMarkdown(block.text)}</p>;
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {release.apkUrl && (
                <Button
                  variant={hasNewer ? 'primary' : 'secondary'}
                  className="flex-1"
                  onClick={() => {
                    triggerTactile('press');
                    void startDownload(release);
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  {hasNewer
                    ? isNative
                      ? `立即下载安装 ${release.tagName}`
                      : `下载 Android 安装包 ${release.tagName}`
                    : isNative
                      ? `重新下载 ${release.tagName}`
                      : `下载 Android 安装包 ${release.tagName}`}
                </Button>
              )}
              <Button
                variant="ghost"
                onClick={() =>
                  window.open(release.htmlUrl || RELEASES_LATEST_PAGE, '_blank', 'noopener,noreferrer')
                }
              >
                发布页
              </Button>
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}
