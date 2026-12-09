import React, { useEffect, useState } from "react";
import { CloudOff, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { getSyncState, subscribeSyncState, type SyncState, retryFailed } from "../../localfirst/sync";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";
import { MenuSheet } from "./MenuSheet";

const phaseMeta = (state: SyncState) =>
  ({
    "saved-on-device": {
      icon: CloudOff,
      label: "Saved on this device",
      short: "Saved",
      tone: "var(--color-status-late)",
      tint: "var(--color-warning-tint)",
      border: "var(--color-warning-border)",
    },
    syncing: {
      icon: RefreshCw,
      label: "Syncing",
      short: "Syncing",
      tone: "var(--color-primary)",
      tint: "var(--color-accent-tint)",
      border: "var(--color-accent-border)",
    },
    synced: {
      icon: CheckCircle2,
      label: "Synced",
      short: "Synced",
      tone: "var(--color-status-present)",
      tint: "var(--color-success-tint)",
      border: "var(--color-success-border)",
    },
    failed: {
      icon: AlertCircle,
      label: "Failed to sync",
      short: "Failed",
      tone: "var(--color-status-absent)",
      tint: "var(--color-danger-tint)",
      border: "var(--color-danger-border)",
    },
  })[state.phase];

/** Top-bar sync icon. Opens a bottom sheet on mobile or glass popover on desktop. */
export const SyncStatus: React.FC = () => {
  const [state, setState] = useState<SyncState>(getSyncState());
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => subscribeSyncState(setState), []);

  const meta = phaseMeta(state);
  const Icon = meta.icon;

  const details = (
    <>
      <div className="flex items-center gap-3">
        <span
          className="w-10 h-10 rounded-[var(--radius-sm)] border inline-flex items-center justify-center shrink-0"
          style={{ backgroundColor: meta.tint, borderColor: meta.border, color: meta.tone }}
        >
          <Icon className="w-5 h-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="font-bold text-[1rem] text-[var(--color-on-surface)]">{meta.label}</div>
          <div className="text-[0.8125rem] text-[var(--color-text-muted)] tabular-nums">
            {state.lastSyncedAt ? `Last synced ${new Date(state.lastSyncedAt).toLocaleTimeString()}` : "No sync yet"}
          </div>
        </div>
      </div>
      <p className="mt-3 text-[0.8125rem] text-[var(--color-text-muted)]">
        Attendance changes are kept on this device and sent when a connection is available.
      </p>
      {state.phase === "failed" && (
        <button
          type="button"
          onClick={() => void retryFailed()}
          className="mt-3 w-full min-h-12 rounded-[var(--radius-md)] accent-gradient text-[var(--color-on-primary)] font-semibold shadow-[var(--elevation-1)] press"
        >
          Retry sync
        </button>
      )}
    </>
  );

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label={`Sync status: ${meta.label}`}
        title={`Sync status: ${meta.label}`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="press relative min-h-11 min-w-11 px-2.5 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-pill)] text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-2)] transition-[transform,opacity,background-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
      >
        <Icon className={`w-5 h-5 ${state.phase === "syncing" ? "animate-spin" : ""}`} style={{ color: meta.tone }} aria-hidden="true" />
        <span className="hidden md:inline text-[0.8125rem] font-semibold" style={{ color: meta.tone }} aria-hidden="true">{meta.short}</span>
        {state.phase === "failed" && <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[var(--color-status-absent)]" aria-hidden="true" />}
      </button>

      {/* Desktop popover */}
      {isOpen && (
        <div className="hidden sm:block">
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} aria-hidden="true" />
          <div
            role="dialog"
            aria-label="Sync status"
            className="absolute right-0 mt-2 w-72 z-50 rounded-[var(--radius-lg)] glass-strong p-4 shadow-[var(--shadow-float)]"
          >
            {details}
          </div>
        </div>
      )}

      {/* Mobile bottom sheet */}
      <MenuSheet open={isOpen} onClose={() => setIsOpen(false)} title="Sync status">
        {details}
      </MenuSheet>
    </div>
  );
};

/** Slim translucent pill banner, shown only when offline or when sync failed. */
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
      className="min-h-8 flex items-center gap-2 rounded-[var(--radius-pill)] border px-3.5 py-1 text-[0.8125rem] font-semibold glass"
      style={{
        backgroundColor: failed ? "var(--color-danger-tint)" : "var(--color-warning-tint)",
        borderColor: failed ? "var(--color-danger-border)" : "var(--color-warning-border)",
        color: failed ? "var(--color-status-absent)" : "var(--color-status-late)",
      }}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{failed ? "Sync failed. Changes saved on device." : "Offline. Changes saved on device."}</span>
      {failed && (
        <button type="button" onClick={() => void retryFailed()} className="ml-auto underline shrink-0 min-h-0">
          Retry
        </button>
      )}
    </div>
  );
};
