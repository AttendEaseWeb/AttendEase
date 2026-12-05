// Persistent storage (Storage API). Asks the browser not to evict the
// service-worker caches + IndexedDB offline queue under storage pressure.
export async function requestPersistentStorage(): Promise<{
  persisted: boolean;
  quota?: number;
  usage?: number;
}> {
  if (typeof navigator === "undefined" || !navigator.storage) {
    return { persisted: false };
  }

  let persisted = false;
  try {
    persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    if (!persisted && navigator.storage.persist) {
      persisted = await navigator.storage.persist();
    }
  } catch {
    persisted = false;
  }

  let quota: number | undefined;
  let usage: number | undefined;
  try {
    if (navigator.storage.estimate) {
      const estimate = await navigator.storage.estimate();
      quota = estimate.quota;
      usage = estimate.usage;
    }
  } catch {
    // ignore
  }

  return { persisted, quota, usage };
}
