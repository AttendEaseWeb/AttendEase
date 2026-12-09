import { AttendanceRecord } from "../../shared/types/attendance";
import { UserRole } from "../../shared/types/auth";
import { offlineCapableFetch, serveCachedOfflineRead } from "./sync";

export type AsyncViewStatus =
  | "loading"
  | "error"
  | "empty"
  | "no-results"
  | "ready";

export const DEFAULT_FETCH_TIMEOUT_MS = 8000;

export interface ResolveCollectionViewStateInput {
  isLoading: boolean;
  error: string | null;
  totalCount: number;
  filteredCount?: number;
}

export function resolveCollectionViewState({
  isLoading,
  error,
  totalCount,
  filteredCount = totalCount,
}: ResolveCollectionViewStateInput): AsyncViewStatus {
  if (isLoading) return "loading";
  if (error) return "error";
  if (totalCount === 0) return "empty";
  if (filteredCount === 0) return "no-results";
  return "ready";
}

export type EmptyStateScreen =
  | "dashboardToday"
  | "classes"
  | "attendance"
  | "directory";

export interface EmptyStateCopy {
  title: string;
  description: string;
  actionLabel?: string;
}

export function getEmptyStateCopy(
  screen: EmptyStateScreen,
  role?: UserRole,
): EmptyStateCopy {
  const canCreate = role === "ADMIN" || role === "INSTRUCTOR";

  switch (screen) {
    case "dashboardToday":
      if (canCreate) {
        return {
          title: "No sessions scheduled today",
          description: "Start a class session to begin taking attendance.",
          actionLabel: "Start session",
        };
      }
      return {
        title: "No upcoming sessions",
        description: "Scheduled sessions for your classes appear here.",
        actionLabel: "View classes",
      };

    case "classes":
      if (canCreate) {
        return {
          title: "No sections yet",
          description: "Create a section to start taking attendance.",
          actionLabel: "Add section",
        };
      }
      return {
        title: "No sections yet",
        description: "Sections you are enrolled in appear here.",
      };

    case "attendance":
      if (canCreate) {
        return {
          title: "No attendance records yet",
          description: "Records appear here once a session is taken.",
        };
      }
      return {
        title: "No attendance records yet",
        description: "Records appear here once a session is taken.",
      };

    case "directory":
      if (role === "ADMIN") {
        return {
          title: "No accounts yet",
          description: "Add student, instructor, or admin accounts to get started.",
          actionLabel: "Add account",
        };
      }
      return {
        title: "No accounts yet",
        description: "Directory accounts appear here once added.",
      };
  }
}

export function getNoResultsCopy(
  query: string,
  fallbackTitle = "No matching results",
): { title: string; description: string; actionLabel: string } {
  const trimmed = query.trim();
  return {
    title: trimmed ? `No results for '${trimmed}'` : fallbackTitle,
    description: "Try a different search term or clear your active filters.",
    actionLabel: "Clear filters",
  };
}

export function isSameLocalCalendarDay(
  isoOrDate: string,
  referenceDate: Date = new Date(),
): boolean {
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return false;
  return (
    parsed.getFullYear() === referenceDate.getFullYear() &&
    parsed.getMonth() === referenceDate.getMonth() &&
    parsed.getDate() === referenceDate.getDate()
  );
}

export function computeAttendanceTodayStats(
  records: AttendanceRecord[],
  referenceDate: Date = new Date(),
): { presentToday: number; absentOrLateToday: number } {
  let presentToday = 0;
  let absentOrLateToday = 0;
  for (const record of records) {
    if (!isSameLocalCalendarDay(record.checkInTime, referenceDate)) continue;
    if (record.status === "PRESENT") presentToday++;
    else if (record.status === "LATE" || record.status === "ABSENT") {
      absentOrLateToday++;
    }
  }
  return { presentToday, absentOrLateToday };
}

export async function fetchJsonWithTimeout<T>(
  url: string,
  options: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = DEFAULT_FETCH_TIMEOUT_MS, signal: externalSignal, ...fetchOptions } = options;
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  try {
    const res = await offlineCapableFetch(url, {
      ...fetchOptions,
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.json().catch(() => null);
      const serverMsg =
        (typeof body?.error === "string" && body.error) ||
        (typeof body?.error?.message === "string" && body.error.message) ||
        (typeof body?.message === "string" && body.message);

      if (res.status === 401) {
        throw new Error("Your session has expired. Please sign in again.");
      }
      if (res.status === 403) {
        throw new Error(serverMsg || "You do not have permission to view this data.");
      }
      if (res.status === 503 || res.headers.get("X-Offline-Fallback") === "true") {
        throw new Error(serverMsg || "Data unavailable offline. Check your connection and retry.");
      }
      throw new Error(serverMsg || `Request failed (${res.status}). Please try again.`);
    }

    return (await res.json()) as T;
  } catch (err) {
    if (timedOut) {
      const method = (fetchOptions.method || "GET").toUpperCase();
      if (method === "GET") {
        const cached = await serveCachedOfflineRead(url).catch(() => null);
        if (cached && cached.ok) {
          return (await cached.json()) as T;
        }
      }
      throw new Error("Request timed out after 8 seconds. Check your connection and retry.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}
