import React, { useEffect, useState } from "react";
import { getSyncState, subscribeSyncState, type SyncState, retryFailed } from "../../localfirst/sync";

// Saved on device / syncing / synced / failed + last-synced time.
export const SyncStatus: React.FC = () => {
  const [state, setState] = useState<SyncState>(getSyncState());
  useEffect(() => subscribeSyncState(setState), []);
  const label =
    state.phase === "saved-on-device" ? "Saved on device" :
    state.phase === "syncing" ? "Syncing…" :
    state.phase === "synced" ? "Synced" : `Failed (${state.failed})`;
  return (
    <div role="status" aria-live="polite" className="text-body-small text-m3-sys-light-on-surface-variant">
      <span>{label}</span>
      {state.lastSyncedAt && <span> · Last synced {new Date(state.lastSyncedAt).toLocaleString()}</span>}
      {state.phase === "failed" && (
        <button type="button" className="ml-2 underline" onClick={() => void retryFailed()}>Retry</button>
      )}
    </div>
  );
};
