import { useState, useEffect } from "react";
import { getConnectivity, subscribeConnectivity } from "../connectivity";

/** Effective connectivity (health-check based), not just navigator.onLine. */
export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(() => getConnectivity().reachability === "online");

  useEffect(() => {
    return subscribeConnectivity((s) => setIsOnline(s.reachability === "online"));
  }, []);

  return isOnline;
}
