import type { PiPSessionCallbacks, PiPUpdatePayload } from '@/platform/types';

interface WindowWithPiP extends Window {
  documentPictureInPicture?: {
    requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
  };
}

let pipWindow: Window | null = null;

export function isPiPOpen(): boolean {
  return Boolean(pipWindow && !pipWindow.closed);
}

export function closePiPWindow(): void {
  if (pipWindow && !pipWindow.closed) {
    pipWindow.close();
  }
  pipWindow = null;
}

export async function openPiPWindow(
  initial: PiPUpdatePayload,
  callbacks: PiPSessionCallbacks,
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const win = window as WindowWithPiP;
  if (!win.documentPictureInPicture?.requestWindow) return false;

  if (pipWindow && !pipWindow.closed) {
    pipWindow.focus();
    updatePiPWindow(initial);
    return true;
  }

  try {
    const child = await win.documentPictureInPicture.requestWindow({
      width: 280,
      height: 158,
    });
    pipWindow = child;

    const doc = child.document;
    doc.title = 'Continue 悬浮专注';
    doc.body.innerHTML = `
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif;
          background: radial-gradient(circle at 20% 0%, #1a2638 0%, #090c12 100%);
          color: #eef3fb;
          height: 100vh;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 14px 16px;
          user-select: none;
        }
        .meta { display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: #9ab0cc; }
        .task { max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .time {
          font-size: 40px;
          font-weight: 500;
          letter-spacing: 0.04em;
          font-variant-numeric: tabular-nums;
          line-height: 1.05;
          text-align: center;
        }
        .actions { display: flex; justify-content: center; gap: 10px; }
        button {
          border: 1px solid rgba(255,255,255,0.14);
          background: rgba(255,255,255,0.08);
          color: #eef3fb;
          border-radius: 999px;
          padding: 6px 16px;
          font-size: 12px;
          cursor: pointer;
          transition: background 0.15s ease;
        }
        button:hover { background: rgba(255,255,255,0.16); }
        button.primary {
          background: linear-gradient(135deg, #58b4e3, #7c8cff);
          border: none;
          color: #08101a;
          font-weight: 600;
        }
      </style>
      <div class="meta">
        <span id="pip-phase"></span>
        <span class="task" id="pip-task"></span>
      </div>
      <div class="time" id="pip-time"></div>
      <div class="actions">
        <button class="primary" id="pip-toggle"></button>
        <button id="pip-reset">重置</button>
      </div>
    `;

    doc.getElementById('pip-toggle')?.addEventListener('click', () => callbacks.onToggle());
    doc.getElementById('pip-reset')?.addEventListener('click', () => callbacks.onReset());
    child.addEventListener('pagehide', () => {
      pipWindow = null;
      callbacks.onClose();
    });

    updatePiPWindow(initial);
    return true;
  } catch {
    pipWindow = null;
    return false;
  }
}

export function updatePiPWindow(payload: PiPUpdatePayload): void {
  if (!pipWindow || pipWindow.closed) return;
  const doc = pipWindow.document;
  const phaseEl = doc.getElementById('pip-phase');
  const taskEl = doc.getElementById('pip-task');
  const timeEl = doc.getElementById('pip-time');
  const toggleEl = doc.getElementById('pip-toggle');

  if (phaseEl) phaseEl.textContent = payload.phaseLabel;
  if (taskEl) taskEl.textContent = payload.taskTitle;
  if (timeEl) timeEl.textContent = payload.timeText;
  if (toggleEl) toggleEl.textContent = payload.isRunning ? '暂停' : '继续';
}
