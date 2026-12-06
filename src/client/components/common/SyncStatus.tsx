import React, { useEffect, useState } from "react";
import { CloudOff, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { getSyncState, subscribeSyncState, type SyncState, retryFailed } from "../../localfirst/sync";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";

const phaseMeta = (state: SyncState) =>
  ({
    "saved-on-device": { icon: CloudOff, label: "Saved on this device", short: "Saved", tone: "var(--color-status-late)" },
    syncing: { icon: RefreshCw, label: "Syncing", short: "Syncing", tone: "var(--color-primary)" },
    synced: { icon: CheckCircle2, label: "Synced", short: "Synced", tone: "var(--color-status-present)" },
    failed: { icon: AlertCircle, label: "Failed to sync", short: "Failed", tone: "var(--color-status-absent)" },
  })[state.phase];

/** Top-bar sync icon. Opens a small sheet with details; no floating pill. */
export const SyncStatus: React.FC = () => {
  const [state, setState] = useState<SyncState>(getSyncState());
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => subscribeSyncState(setState), []);

  const meta = phaseMeta(state);
  const Icon = meta.icon;

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label={`Sync status: ${meta.label}`}
        title={`Sync status: ${meta.label}`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="relative min-h-11 px-2 inline-flex items-center gap-1.5 rounded-full text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-variant)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
      >
        <Icon className={`w-5 h-5 ${state.phase === "syncing" ? "animate-spin" : ""}`} style={{ color: meta.tone }} aria-hidden="true" />
        <span className="hidden md:inline text-[0.8125rem] font-semibold" style={{ color: meta.tone }} aria-hidden="true">{meta.short}</span>
        {state.phase === "failed" && <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[var(--color-status-absent)]" aria-hidden="true" />}
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} aria-hidden="true" />
          <div
            role="dialog"
            aria-label="Sync status"
            className="absolute right-0 mt-2 w-72 z-50 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--card-highlight),var(--elevation-3)]"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0" style={{ backgroundColor: "var(--color-surface-2)", color: meta.tone }}>
                <Icon className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-title-small text-[var(--color-on-surface)]">{meta.label}</div>
                <div className="text-body-small text-[var(--color-text-muted)]">
                  {state.lastSyncedAt ? `Last synced ${new Date(state.lastSyncedAt).toLocaleTimeString()}` : "No sync yet"}
                </div>
              </div>
            </div>
            <p className="mt-3 text-body-small text-[var(--color-text-muted)]">
              Attendance changes are kept on this device and sent when a connection is available.
            </p>
            {state.phase === "failed" && (
              <button
                type="button"
                onClick={() => void retryFailed()}
                className="mt-3 w-full min-h-12 rounded-2xl gradient-primary text-[var(--color-on-primary)] font-semibold active:scale-[0.98] transition-transform"
              >
                Retry sync
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};

/** Slim 28px banner, shown only when offline or when sync failed. */
export const SyncBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [state, setState] = useState<SyncState>(getSyncState());
  useEffect(() => subscribeSyncState(setState), []);

  const failed = state.phase === "failed";
  if (isOnline && !failed) return null;

  const Icon = failed ? AlertCircle : CloudOff;
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-7 h-7 flex items-center gap-2 rounded-full px-3 text-[0.8125rem] font-semibold bg-[var(--color-status-late-bg)] text-[var(--color-status-late)]"
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{failed ? "Sync failed. Changes saved on device." : "Offline. Changes saved on device."}</span>
      {failed && (
        <button type="button" onClick={() => void retryFailed()} className="ml-auto underline shrink-0">
          Retry
        </button>
      )}
    </div>
  );
};
