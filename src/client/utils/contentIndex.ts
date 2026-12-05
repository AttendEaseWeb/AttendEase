// Content Indexing API. Lets the browser surface offline content
// (`registration.index`). Feature-detected; no-op where unsupported.
export interface ContentIndexEntry {
  id: string;
  title: string;
  description: string;
  url: string;
  category?: string;
  icons?: { src: string; sizes?: string; type?: string }[];
}

interface ContentIndex {
  add(entry: ContentIndexEntry): Promise<void>;
  delete(id: string): Promise<void>;
  getAll(): Promise<ContentIndexEntry[]>;
}

interface RegistrationWithIndex extends ServiceWorkerRegistration {
  index?: ContentIndex;
}

async function getIndex(): Promise<ContentIndex | null> {
  if (typeof navigator === "undefined" || !navigator.serviceWorker) return null;
  try {
    const registration = (await navigator.serviceWorker.ready) as RegistrationWithIndex;
    return registration.index ?? null;
  } catch {
    return null;
  }
}

export async function addContentIndexEntry(entry: ContentIndexEntry): Promise<void> {
  const index = await getIndex();
  if (!index) return;
  try {
    await index.add({ category: "page", ...entry });
  } catch {
    // ignore
  }
}

export async function removeContentIndexEntry(id: string): Promise<void> {
  const index = await getIndex();
  if (!index) return;
  try {
    await index.delete(id);
  } catch {
    // ignore
  }
}

export async function listContentIndexEntries(): Promise<ContentIndexEntry[]> {
  const index = await getIndex();
  if (!index) return [];
  try {
    return await index.getAll();
  } catch {
    return [];
  }
}
