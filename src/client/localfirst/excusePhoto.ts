// Excuse photos stay out of sync. Separate retrying upload; sync only the
// reference. Requires a `excuse-photos` Supabase Storage bucket + server key.
export async function uploadExcusePhoto(
  dataUrl: string,
  attempts = 3,
): Promise<string> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const token = typeof localStorage !== "undefined" ? localStorage.getItem("attendease_token") : null;
      const res = await fetch("/api/excuses/photo", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ dataUrl }),
      });
      if (!res.ok) throw new Error(`photo upload failed ${res.status}`);
      const body = await res.json();
      if (!body?.reference) throw new Error("no reference returned");
      return String(body.reference); // sync only the reference, not bytes
    } catch (error) {
      lastError = error;
      await new Promise((r) => setTimeout(r, 250 * (i + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("photo upload failed");
}
