import React, { useEffect, useState } from "react";
import { CloudOff, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { getSyncState, subscribeSyncState, type SyncState, retryFailed } from "../../localfirst/sync";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";
import { MenuSheet } from "./MenuSheet";

const phaseMeta = (state: SyncState, isOnline: boolean) => {
  const effectivePhase = !isOnline && state.phase !== "failed" ? "saved-on-device" : state.phase;
  return ({
    "saved-on-device": {
      icon: CloudOff,
      label: isOnline ? "Pending sync on this device" : "Offline · Saved on device",
      short: isOnline ? "Pending" : "Offline",
      tone: "var(--color-status-late)",
      tint: "var(--color-warning-tint)",
      border: "var(--color-warning-border)",
    },
    syncing: {
      icon: RefreshCw,
      label: "Syncing changes",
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
  })[effectivePhase];
};

/** Top-bar sync icon. Opens a bottom sheet on mobile or glass popover on desktop. */
export const SyncStatus: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [state, setState] = useState<SyncState>(getSyncState());
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => subscribeSyncState(setState), []);

  const pendingCount = state.pendingCount ?? 0;
  const meta = phaseMeta(state, isOnline);
  const Icon = meta.icon;
  const showAction =
    (state.phase === "failed" || (isOnline && pendingCount > 0)) && state.phase !== "syncing";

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
            {pendingCount > 0
              ? `${pendingCount} ${pendingCount === 1 ? "change" : "changes"} queued for sync`
              : state.lastSyncedAt
                ? `Last synced ${new Date(state.lastSyncedAt).toLocaleTimeString()}`
                : isOnline
                  ? "All caught up"
                  : "Viewing cached data"}
          </div>
        </div>
      </div>
      <p className="mt-3 text-[0.8125rem] text-[var(--color-text-muted)]">
        {state.lastError
          ? state.lastError
          : "Cached data stays available offline, and any changes made offline automatically sync when reconnected."}
      </p>
      {showAction && (
        <button
          type="button"
          onClick={() => void retryFailed()}
          className="mt-3 w-full min-h-12 rounded-[var(--radius-md)] accent-gradient text-[var(--color-on-primary)] font-semibold shadow-[var(--elevation-1)] press cursor-pointer"
        >
          {state.phase === "failed" ? "Retry sync" : "Sync now"}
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
        {(state.phase === "failed" || pendingCount > 0) && (
          <span
            className={`absolute top-2 right-2 w-2 h-2 rounded-full ${
              state.phase === "failed" ? "bg-[var(--color-status-absent)]" : "bg-[var(--color-status-late)]"
            }`}
            aria-hidden="true"
          />
        )}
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

/** Slim translucent pill banner, shown only when offline, syncing pending edits, or when sync failed. */
export const SyncBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [state, setState] = useState<SyncState>(getSyncState());
  useEffect(() => subscribeSyncState(setState), []);

  const failed = state.phase === "failed";
  const pendingCount = state.pendingCount ?? 0;
  const syncing = isOnline && state.phase === "syncing";

  if (isOnline && !failed && !syncing && pendingCount === 0) return null;

  const Icon = failed ? AlertCircle : syncing ? RefreshCw : CloudOff;
  const message = failed
    ? `Sync failed (${pendingCount || state.failed} pending). Saved on device.`
    : syncing
      ? `Syncing ${pendingCount > 0 ? `${pendingCount} ` : ""}offline ${pendingCount === 1 ? "change" : "changes"}…`
      : isOnline && pendingCount > 0
        ? `${pendingCount} ${pendingCount === 1 ? "change" : "changes"} saved on device, ready to sync.`
        : pendingCount > 0
          ? `Offline · ${pendingCount} ${pendingCount === 1 ? "change" : "changes"} saved on device.`
          : "Offline · Viewing cached content.";

  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-8 flex items-center gap-2 rounded-[var(--radius-pill)] border px-3.5 py-1 text-[0.8125rem] font-semibold glass"
      style={{
        backgroundColor: failed
          ? "var(--color-danger-tint)"
          : syncing
            ? "var(--color-accent-tint)"
            : "var(--color-warning-tint)",
        borderColor: failed
          ? "var(--color-danger-border)"
          : syncing
            ? "var(--color-accent-border)"
            : "var(--color-warning-border)",
        color: failed
          ? "var(--color-status-absent)"
          : syncing
            ? "var(--color-primary)"
            : "var(--color-status-late)",
      }}
    >
      <Icon className={`w-3.5 h-3.5 shrink-0 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
      <span className="truncate">{message}</span>
      {(failed || (isOnline && pendingCount > 0 && !syncing)) && (
        <button type="button" onClick={() => void retryFailed()} className="ml-auto underline shrink-0 min-h-0 cursor-pointer">
          {failed ? "Retry" : "Sync now"}
        </button>
      )}
    </div>
  );
};
