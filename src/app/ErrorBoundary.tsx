import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Continue ErrorBoundary]', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-[var(--bg-base)] text-[var(--text-primary)]">
          <h1 className="text-xl font-semibold">页面遇到了一点小问题</h1>
          <p className="text-xs text-[var(--text-secondary)] mt-2 max-w-sm">
            {this.state.message || '请尝试刷新应用，你的本地数据依然安全。'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 h-10 px-5 rounded-full bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-sm font-medium cursor-pointer"
          >
            重新加载
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
