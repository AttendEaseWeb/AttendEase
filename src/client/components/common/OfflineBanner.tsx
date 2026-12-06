import React from "react";
import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-[var(--color-status-late-bg)] text-[var(--color-status-late)] border border-[var(--color-status-late)]/25 text-body-small">
      <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span><strong>Offline.</strong> Changes are saved on this device and will sync when reconnected.</span>
    </div>
  );
};
