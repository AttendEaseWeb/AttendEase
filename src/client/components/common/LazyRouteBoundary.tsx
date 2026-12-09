import React from "react";
import { WifiOff } from "lucide-react";

interface Props {
  children: React.ReactNode;
}

interface State {
  failed: boolean;
}

/**
 * Catches lazy-chunk load failures (e.g. opening a tab offline whose chunk
 * was never precached) and shows a recoverable message instead of an
 * infinite Suspense spinner. Keyed by tab in App.tsx so switching tabs resets.
 */
export class LazyRouteBoundary extends React.Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex flex-col items-center justify-center text-center py-16 px-4 space-y-3" role="alert">
        <WifiOff className="w-10 h-10 text-[var(--color-status-late)]" aria-hidden="true" />
        <p className="font-semibold text-[var(--color-on-surface)]">Not available offline</p>
        <p className="text-[0.8125rem] text-[var(--color-text-muted)] max-w-sm">
          This page hasn't been saved to this device yet. Reconnect to open it — it will be available offline next time.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="press min-h-11 px-4 rounded-[var(--radius-pill)] accent-gradient text-[var(--color-on-primary)] font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }
}
