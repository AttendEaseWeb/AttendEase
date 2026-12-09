import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, CloudOff, RefreshCw, Trash2 } from "lucide-react";
import {
  discardOp, listPendingOperations, retryFailed, retryOp, subscribeSyncState,
  type SyncQueueItemView,
} from "../../localfirst/sync";
import { discardLegacyQueueItem, retryLegacyQueue, retryLegacyQueueItem } from "../../utils/sync";
import { useNotification } from "../../context/NotificationContext";

/** "Sync status" screen: every queued/failed operation from both queues, with Retry/Discard. */
export const SyncStatusPanel: React.FC = () => {
  const { showToast } = useNotification();
  const [items, setItems] = useState<SyncQueueItemView[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setItems(await listPendingOperations().catch(() => []));
  }, []);

  useEffect(() => {
    void reload();
    return subscribeSyncState(() => void reload());
  }, [reload]);

  const act = async (id: string, fn: () => Promise<unknown>, doneMsg: string) => {
    setBusyId(id);
    try {
      await fn();
      showToast(doneMsg, "success");
    } catch {
      showToast("Action failed — the item is still queued.", "error");
    } finally {
      setBusyId(null);
      await reload();
    }
  };

  const onRetry = (item: SyncQueueItemView) =>
    act(item.id, async () => {
      if (item.source === "legacy") {
        if (!item.retryable) await retryLegacyQueueItem(item.id);
        else await retryLegacyQueue();
      } else {
        await retryOp(item.id);
      }
    }, "Sync retried.");

  const onDiscard = (item: SyncQueueItemView) => {
    if (!window.confirm(`Discard this item?\n\n${item.title}\n\nThis change will be lost and cannot be recovered.`)) return;
    void act(item.id, async () => {
      if (item.source === "legacy") await discardLegacyQueueItem(item.id);
      else await discardOp(item.id);
    }, "Item discarded.");
  };

  const onRetryAll = () =>
    act("__all", async () => {
      await retryFailed();
      await retryLegacyQueue();
    }, "Syncing pending items…");

  if (items.length === 0) {
    return (
      <div className="py-6 text-center" role="status">
        <CheckCircle2 className="w-8 h-8 mx-auto text-[var(--color-status-present)]" aria-hidden="true" />
        <p className="mt-2 font-semibold text-[var(--color-on-surface)]">All synced</p>
        <p className="text-[0.8125rem] text-[var(--color-text-muted)]">No pending or failed changes on this device.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[0.8125rem] text-[var(--color-text-muted)] tabular-nums" role="status">
          {items.length} item{items.length === 1 ? "" : "s"} waiting
        </p>
        <button
          type="button"
          disabled={busyId !== null}
          onClick={() => void onRetryAll()}
          className="press min-h-11 px-3 rounded-[var(--radius-pill)] accent-gradient text-[var(--color-on-primary)] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${busyId === "__all" ? "animate-spin" : ""}`} aria-hidden="true" />
          Retry all
        </button>
      </div>

      <ul className="space-y-2">
        {items.map((item) => (
          <li
            key={`${item.source}:${item.id}`}
            className="rounded-[var(--radius-md)] border border-[var(--color-outline-variant)] bg-[var(--color-surface-2)] p-3"
          >
            <div className="flex items-start gap-2">
              {item.statusLabel === "failed" ? (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[var(--color-status-absent)]" aria-hidden="true" />
              ) : (
                <CloudOff className="w-4 h-4 mt-0.5 shrink-0 text-[var(--color-status-late)]" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[0.875rem] text-[var(--color-on-surface)] truncate">{item.title}</p>
                <p className="text-[0.75rem] text-[var(--color-text-muted)] tabular-nums">
                  {item.statusLabel === "failed"
                    ? item.retryable ? "Failed — will retry" : "Failed — needs attention"
                    : item.statusLabel === "syncing" ? "Syncing…" : "Pending"}
                  {item.timestamp ? ` · ${new Date(item.timestamp).toLocaleString()}` : ""}
                </p>
                {item.errorText && (
                  <p className="mt-0.5 text-[0.75rem] text-[var(--color-status-absent)]">
                    {item.retryable ? `Last error: ${item.errorText}` : `This change can't be applied (${item.errorText}). Retry won't help unless the underlying problem is fixed — or discard it.`}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void onRetry(item)}
                className="press min-h-11 px-3 rounded-[var(--radius-pill)] border border-[var(--color-outline-variant)] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${busyId === item.id ? "animate-spin" : ""}`} aria-hidden="true" />
                Retry
              </button>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => onDiscard(item)}
                aria-label={`Discard: ${item.title}`}
                className="press min-h-11 px-3 rounded-[var(--radius-pill)] border border-[var(--color-danger-border)] text-[var(--color-status-absent)] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Discard
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};
