import React, { useEffect, useState } from "react";
import { Cloud, CloudOff, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { getSyncState, subscribeSyncState, type SyncState, retryFailed } from "../../localfirst/sync";

export const SyncStatus: React.FC = () => {
  const [state, setState] = useState<SyncState>(getSyncState());
  useEffect(() => subscribeSyncState(setState), []);

  const meta = {
    "saved-on-device": { icon: CloudOff, label: "Saved on device", tone: "var(--color-status-late)" },
    syncing: { icon: RefreshCw, label: "Syncing…", tone: "var(--color-primary)" },
    synced: { icon: CheckCircle2, label: "Synced", tone: "var(--color-status-present)" },
    failed: { icon: AlertCircle, label: `Failed (${state.failed})`, tone: "var(--color-status-absent)" },
  }[state.phase];
  const Icon = meta.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-3 z-30 flex items-center gap-2 px-3 py-2 rounded-full border border-[var(--color-outline-variant)] bg-[var(--color-surface)] shadow-[var(--elevation-1)] text-[var(--type-caption)]"
      style={{ color: "var(--color-on-surface-variant)" }}
    >
      <Icon className={`w-4 h-4 shrink-0 ${state.phase === "syncing" ? "animate-spin" : ""}`} style={{ color: meta.tone }} aria-hidden="true" />
      <span style={{ color: meta.tone, fontWeight: 600 }}>{meta.label}</span>
      {state.lastSyncedAt && <span className="hidden sm:inline">· Last synced {new Date(state.lastSyncedAt).toLocaleTimeString()}</span>}
      {state.phase === "failed" && (
        <button type="button" className="ml-1 underline font-medium min-h-11 px-1" style={{ color: "var(--color-primary)" }} onClick={() => void retryFailed()}>
          Retry
        </button>
      )}
    </div>
  );
};
