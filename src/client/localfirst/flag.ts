// Feature flag. Old offlineCapableFetch + /api/sync path stays when off.
export function isLocalFirstEnabled(): boolean {
  return (
    typeof import.meta !== "undefined" &&
    (import.meta as { env?: Record<string, string> }).env?.VITE_LOCAL_FIRST === "true"
  );
}
