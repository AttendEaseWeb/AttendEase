// Shared IndexedDB handle for offline queue, user-scoped read snapshots, and sync metadata.

export const OFFLINE_DB_NAME = "AttendEaseOfflineDB";
export const OFFLINE_DB_VERSION = 2;

export const SYNC_QUEUE_STORE = "sync-queue";
export const READ_CACHE_STORE = "read-cache";
export const SYNC_META_STORE = "sync-meta";

let openPromise: Promise<IDBDatabase> | null = null;
let openDbInstance: IDBDatabase | null = null;

export function ensureOfflineStores(db: IDBDatabase): void {
  if (!db.objectStoreNames.contains(SYNC_QUEUE_STORE)) {
    db.createObjectStore(SYNC_QUEUE_STORE, { keyPath: "id" });
  }
  if (!db.objectStoreNames.contains(READ_CACHE_STORE)) {
    db.createObjectStore(READ_CACHE_STORE, { keyPath: "key" });
  }
  if (!db.objectStoreNames.contains(SYNC_META_STORE)) {
    db.createObjectStore(SYNC_META_STORE, { keyPath: "key" });
  }
}

export function closeOfflineDB(): void {
  if (openDbInstance) {
    try {
      openDbInstance.close();
    } catch {
      // Ignore close errors
    }
    openDbInstance = null;
  }
  openPromise = null;
}

export function openOfflineDB(): Promise<IDBDatabase> {
  if (openDbInstance) return Promise.resolve(openDbInstance);
  if (openPromise) return openPromise;

  openPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);
    request.onerror = () => {
      openPromise = null;
      reject(request.error);
    };
    request.onsuccess = () => {
      const db = request.result;
      openDbInstance = db;
      db.onversionchange = () => {
        closeOfflineDB();
      };
      db.onclose = () => {
        if (openDbInstance === db) {
          openDbInstance = null;
          openPromise = null;
        }
      };
      resolve(db);
    };
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      ensureOfflineStores(db);
    };
  });

  return openPromise;
}
