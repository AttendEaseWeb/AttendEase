// User-scoped IndexedDB read cache + optimistic pending-outbox overlay + background cache warmer.

import type { AttendanceRecord, AttendanceStats, ExcuseRequest } from "../../shared/types/attendance";
import type { User } from "../../shared/types/auth";
import type { ClassSection, ClassSession } from "../../shared/types/class";
import {
  READ_CACHE_STORE,
  SYNC_META_STORE,
  ensureOfflineStores,
  openOfflineDB,
} from "./offlineDb";

export interface OfflineSnapshotRecord<T = unknown> {
  key: string;
  userId: string;
  path: string;
  data: T;
  updatedAt: number;
}

export interface QueuedSyncItem {
  id: string;
  sequence: number;
  url: string;
  method: string;
  headers?: Record<string, string>;
  payload?: Record<string, any>;
  timestamp?: number;
  userId?: string;
  failed?: boolean;
  lastError?: string;
}

export function normalizeApiPath(url: string): string {
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "http://localhost";
  const parsed = new URL(url, origin);
  return `${parsed.pathname}${parsed.search}`;
}

export function splitApiPath(pathWithSearch: string): { pathname: string; searchParams: URLSearchParams } {
  const idx = pathWithSearch.indexOf("?");
  if (idx === -1) {
    return { pathname: pathWithSearch, searchParams: new URLSearchParams() };
  }
  return {
    pathname: pathWithSearch.slice(0, idx),
    searchParams: new URLSearchParams(pathWithSearch.slice(idx + 1)),
  };
}

export function isCacheableReadEndpoint(pathname: string): boolean {
  if (!pathname.startsWith("/api/")) return false;
  if (pathname.startsWith("/api/auth")) return false;
  if (pathname.startsWith("/api/sync")) return false;
  if (pathname === "/api/health") return false;
  if (pathname === "/api/excuses/photo") return false;
  return true;
}

export function getStoredAuthUser(): User | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem("attendease_user");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as User;
    return parsed?.id ? parsed : null;
  } catch {
    return null;
  }
}

function snapshotKey(userId: string, pathWithSearch: string): string {
  return `${userId}:${pathWithSearch}`;
}

export async function saveOfflineSnapshot<T>(
  userId: string,
  pathWithSearch: string,
  data: T,
): Promise<void> {
  if (!userId || typeof indexedDB === "undefined") return;
  const db = await openOfflineDB();
  ensureOfflineStores(db);
  const record: OfflineSnapshotRecord<T> = {
    key: snapshotKey(userId, pathWithSearch),
    userId,
    path: pathWithSearch,
    data,
    updatedAt: Date.now(),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(READ_CACHE_STORE, "readwrite");
    const req = tx.objectStore(READ_CACHE_STORE).put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function readExactSnapshot<T>(
  userId: string,
  pathWithSearch: string,
): Promise<T | undefined> {
  if (!userId || typeof indexedDB === "undefined") return undefined;
  const db = await openOfflineDB();
  const record = await new Promise<OfflineSnapshotRecord<T> | undefined>((resolve, reject) => {
    const tx = db.transaction(READ_CACHE_STORE, "readonly");
    const req = tx.objectStore(READ_CACHE_STORE).get(snapshotKey(userId, pathWithSearch));
    req.onsuccess = () => {
      const value = req.result as OfflineSnapshotRecord<T> | undefined;
      if (value && value.userId === userId) {
        resolve(value);
      } else {
        resolve(undefined);
      }
    };
    req.onerror = () => reject(req.error);
  });
  return record?.data;
}

export async function clearOfflineReadCacheAndMeta(): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await openOfflineDB();
  for (const storeName of [READ_CACHE_STORE, SYNC_META_STORE]) {
    if (!db.objectStoreNames.contains(storeName)) continue;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      const req = tx.objectStore(storeName).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
}

export async function getOfflineSyncMeta<T>(key: string): Promise<T | undefined> {
  if (typeof indexedDB === "undefined") return undefined;
  const db = await openOfflineDB();
  if (!db.objectStoreNames.contains(SYNC_META_STORE)) return undefined;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SYNC_META_STORE, "readonly");
    const req = tx.objectStore(SYNC_META_STORE).get(key);
    req.onsuccess = () => resolve((req.result as { value?: T } | undefined)?.value);
    req.onerror = () => reject(req.error);
  });
}

export async function setOfflineSyncMeta<T>(key: string, value: T): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await openOfflineDB();
  if (!db.objectStoreNames.contains(SYNC_META_STORE)) return;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(SYNC_META_STORE, "readwrite");
    const req = tx.objectStore(SYNC_META_STORE).put({ key, value });
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export interface SnapshotContext {
  classes?: ClassSection[];
  sessions?: ClassSession[];
  users?: User[];
  attendance?: AttendanceRecord[];
}

function buildSynthesizedStats(
  records: AttendanceRecord[],
  classes: ClassSection[],
  sessions: ClassSession[],
  studentId?: string,
  baseStats?: AttendanceStats,
): AttendanceStats {
  const scoped = studentId ? records.filter((r) => r.studentId === studentId) : records;
  const totalPresent = scoped.filter((r) => r.status === "PRESENT").length;
  const totalLate = scoped.filter((r) => r.status === "LATE").length;
  const totalAbsent = scoped.filter((r) => r.status === "ABSENT").length;
  const totalExcused = scoped.filter((r) => r.status === "EXCUSED").length;
  const eligible = scoped.filter((r) => r.status !== "EXCUSED");
  const attended = eligible.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
  const attendanceRate = eligible.length > 0 ? Math.round((attended / eligible.length) * 100) : 0;

  const jh = eligible.filter((r) => r.category === "JUNIOR_HIGH");
  const jhAtt = jh.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
  const juniorHighRate = jh.length > 0 ? Math.round((jhAtt / jh.length) * 100) : 0;

  const sh = eligible.filter((r) => r.category === "SENIOR_HIGH");
  const shAtt = sh.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
  const seniorHighRate = sh.length > 0 ? Math.round((shAtt / sh.length) * 100) : 0;

  const sortedRecent = [...scoped].sort(
    (a, b) => new Date(b.checkInTime).getTime() - new Date(a.checkInTime).getTime(),
  );

  return {
    totalClasses: classes.length || baseStats?.totalClasses || 0,
    totalSessions: sessions.length || baseStats?.totalSessions || 0,
    totalPresent,
    totalLate,
    totalAbsent,
    totalExcused,
    attendanceRate,
    juniorHighRate,
    seniorHighRate,
    recentActivity: sortedRecent.slice(0, 10),
  };
}

/**
 * Overlay pending offline outbox operations on top of cached read snapshots so
 * offline creations/edits/deletions are immediately visible across tabs.
 */
export function applyPendingMutationsToSnapshot<T>(
  pathWithSearch: string,
  baseData: T | undefined,
  pendingItems: QueuedSyncItem[],
  ctx: SnapshotContext = {},
): T | undefined {
  const { pathname, searchParams } = splitApiPath(pathWithSearch);
  const sorted = [...pendingItems].sort(
    (a, b) => (a.sequence ?? a.timestamp ?? 0) - (b.sequence ?? b.timestamp ?? 0),
  );

  const classes = [...(ctx.classes ?? (pathname === "/api/classes" && Array.isArray(baseData) ? (baseData as ClassSection[]) : []))];
  const sessions = [...(ctx.sessions ?? (pathname === "/api/sessions" && Array.isArray(baseData) ? (baseData as ClassSession[]) : []))];
  const users = [...(ctx.users ?? (pathname === "/api/users" && Array.isArray(baseData) ? (baseData as User[]) : []))];
  const attendance = [...(ctx.attendance ?? (pathname === "/api/attendance" && Array.isArray(baseData) ? (baseData as AttendanceRecord[]) : []))];

  const applyClassOps = (list: ClassSection[]): { items: ClassSection[]; touched: boolean } => {
    let next = [...list];
    let touched = false;
    for (const item of sorted) {
      const p = splitApiPath(normalizeApiPath(item.url)).pathname;
      const m = item.method.toUpperCase();
      const payload = item.payload || {};
      if (p === "/api/classes" && m === "POST") {
        touched = true;
        const id = String(payload.id || item.id);
        const gradeLevel = Number(payload.gradeLevel || 7) as ClassSection["gradeLevel"];
        const enrolledStudentIds = Array.isArray(payload.enrolledStudentIds) ? payload.enrolledStudentIds : [];
        const created: ClassSection = {
          id,
          sectionName: String(payload.sectionName || "Untitled Section"),
          gradeLevel,
          category: gradeLevel <= 10 ? "JUNIOR_HIGH" : "SENIOR_HIGH",
          strand: payload.strand,
          subjects: Array.isArray(payload.subjects) ? payload.subjects : [],
          instructorId: String(payload.instructorId || ""),
          instructorName: String(payload.instructorName || ""),
          description: typeof payload.description === "string" ? payload.description : "",
          enrolledStudentIds,
          totalStudents: enrolledStudentIds.length,
          createdAt: payload.createdAt || new Date(item.timestamp || Date.now()).toISOString(),
        };
        const idx = next.findIndex((c) => c.id === id);
        if (idx >= 0) next[idx] = { ...next[idx], ...created };
        else next.push(created);
      } else if (/^\/api\/classes\/[^/]+$/.test(p) && m === "PUT") {
        const classId = p.split("/")[3];
        const idx = next.findIndex((c) => c.id === classId);
        if (idx >= 0) {
          touched = true;
          const enrolled = Array.isArray(payload.enrolledStudentIds)
            ? payload.enrolledStudentIds
            : next[idx].enrolledStudentIds;
          next[idx] = {
            ...next[idx],
            ...payload,
            id: classId,
            enrolledStudentIds: enrolled,
            totalStudents: enrolled.length,
          };
        }
      } else if (/^\/api\/classes\/[^/]+\/students$/.test(p) && m === "PUT") {
        const classId = p.split("/")[3];
        const idx = next.findIndex((c) => c.id === classId);
        if (idx >= 0 && Array.isArray(payload.studentIds)) {
          touched = true;
          next[idx] = {
            ...next[idx],
            enrolledStudentIds: payload.studentIds,
            totalStudents: payload.studentIds.length,
          };
        }
      } else if (/^\/api\/classes\/[^/]+\/enroll$/.test(p) && m === "POST") {
        const classId = p.split("/")[3];
        const idx = next.findIndex((c) => c.id === classId);
        if (idx >= 0 && payload.studentId) {
          touched = true;
          const set = new Set([...(next[idx].enrolledStudentIds || []), String(payload.studentId)]);
          next[idx] = { ...next[idx], enrolledStudentIds: [...set], totalStudents: set.size };
        }
      } else if (/^\/api\/classes\/[^/]+\/unenroll$/.test(p) && m === "POST") {
        const classId = p.split("/")[3];
        const idx = next.findIndex((c) => c.id === classId);
        if (idx >= 0 && payload.studentId) {
          touched = true;
          const filtered = (next[idx].enrolledStudentIds || []).filter((id) => id !== payload.studentId);
          next[idx] = { ...next[idx], enrolledStudentIds: filtered, totalStudents: filtered.length };
        }
      } else if (/^\/api\/classes\/[^/]+$/.test(p) && m === "DELETE") {
        const classId = p.split("/")[3];
        if (next.some((c) => c.id === classId)) {
          touched = true;
          next = next.filter((c) => c.id !== classId);
        }
      }
    }
    return { items: next, touched };
  };

  const { items: effectiveClasses, touched: classesTouched } = applyClassOps(classes);

  const applySessionOps = (list: ClassSession[]): { items: ClassSession[]; touched: boolean } => {
    let next = [...list];
    let touched = false;
    for (const item of sorted) {
      const p = splitApiPath(normalizeApiPath(item.url)).pathname;
      const m = item.method.toUpperCase();
      const payload = item.payload || {};
      if (p === "/api/sessions" && m === "POST") {
        touched = true;
        const id = String(payload.id || item.id);
        const cls = effectiveClasses.find((c) => c.id === payload.classId);
        const subject = String(payload.subject || "General");
        const created: ClassSession = {
          id,
          classId: String(payload.classId || ""),
          classCode: payload.classCode || cls?.code || cls?.sectionName || "",
          sectionName: payload.sectionName || cls?.sectionName || "Section",
          gradeLevel: payload.gradeLevel || cls?.gradeLevel || 7,
          category: payload.category || cls?.category || "JUNIOR_HIGH",
          subject,
          title: payload.title || `${subject} — ${cls?.sectionName || payload.sectionName || "Section"}`,
          date: String(payload.date || new Date().toISOString().split("T")[0]),
          startTime: String(payload.startTime || "08:00 AM"),
          endTime: String(payload.endTime || "09:30 AM"),
          room: payload.room,
          status: payload.status || "ACTIVE",
          allowGeofence: Boolean(payload.allowGeofence),
          attendedCount: Number(payload.attendedCount || 0),
          totalExpectedCount: Number(payload.totalExpectedCount || cls?.enrolledStudentIds?.length || 0),
        };
        const idx = next.findIndex((s) => s.id === id);
        if (idx >= 0) next[idx] = { ...next[idx], ...created };
        else next.unshift(created);
      }
    }
    return { items: next, touched };
  };

  const { items: effectiveSessions, touched: sessionsTouched } = applySessionOps(sessions);

  const applyUserOps = (list: User[]): { items: User[]; touched: boolean } => {
    let next = [...list];
    let touched = false;
    for (const item of sorted) {
      const p = splitApiPath(normalizeApiPath(item.url)).pathname;
      const m = item.method.toUpperCase();
      const payload = item.payload || {};
      if (p === "/api/users" && m === "POST") {
        touched = true;
        const id = String(payload.id || item.id);
        const created: User = {
          id,
          name: String(payload.name || "Unknown"),
          email: String(payload.email || ""),
          role: payload.role || "STUDENT",
          gender: payload.gender,
          studentId: payload.studentId,
          parentPhone: payload.parentPhone,
          parentEmail: payload.parentEmail,
          avatarUrl: payload.avatarUrl,
          createdAt: payload.createdAt || new Date(item.timestamp || Date.now()).toISOString(),
        };
        const idx = next.findIndex((u) => u.id === id);
        if (idx >= 0) next[idx] = { ...next[idx], ...created };
        else next.push(created);
      } else if (/^\/api\/users\/[^/]+$/.test(p) && m === "DELETE") {
        const userId = p.split("/")[3];
        if (next.some((u) => u.id === userId)) {
          touched = true;
          next = next.filter((u) => u.id !== userId);
        }
      }
    }
    return { items: next, touched };
  };

  const { items: effectiveUsers, touched: usersTouched } = applyUserOps(users);

  const applyAttendanceOps = (list: AttendanceRecord[]): { items: AttendanceRecord[]; touched: boolean } => {
    let next = [...list];
    let touched = false;
    for (const item of sorted) {
      const p = splitApiPath(normalizeApiPath(item.url)).pathname;
      const m = item.method.toUpperCase();
      const payload = item.payload || {};
      if ((p === "/api/attendance/manual" || p === "/api/attendance/checkin") && m === "POST") {
        touched = true;
        const session = effectiveSessions.find((s) => s.id === payload.sessionId);
        const cls = effectiveClasses.find((c) => c.id === session?.classId);
        const student = effectiveUsers.find((u) => u.id === payload.studentId);
        const existingIdx = next.findIndex(
          (r) => r.sessionId === payload.sessionId && r.studentId === payload.studentId,
        );
        const ts = new Date(item.timestamp || Date.now()).toISOString();
        const record: AttendanceRecord = {
          id: existingIdx >= 0 ? next[existingIdx].id : String(payload.id || `att-${item.id}`),
          sessionId: String(payload.sessionId || ""),
          classId: session?.classId || cls?.id || "",
          classCode: session?.classCode || cls?.sectionName || "",
          sectionName: session?.sectionName || cls?.sectionName || "Section",
          subject: session?.subject || cls?.subjects?.[0] || "Subject",
          gradeLevel: session?.gradeLevel || cls?.gradeLevel || 7,
          category: session?.category || cls?.category || "JUNIOR_HIGH",
          studentId: String(payload.studentId || ""),
          studentName: student?.name || next[existingIdx]?.studentName || "Student",
          studentEmail: student?.email || next[existingIdx]?.studentEmail || "",
          studentNumber: student?.studentId || next[existingIdx]?.studentNumber,
          checkInTime: existingIdx >= 0 ? next[existingIdx].checkInTime : ts,
          status: p === "/api/attendance/checkin" ? "PRESENT" : (payload.status || "PRESENT"),
          method: p === "/api/attendance/checkin" ? "GEO_CHECKIN" : "MANUAL_ENTRY",
          notes: payload.notes ? `${payload.notes} (Pending sync)` : "Saved on device (pending sync)",
        };
        if (existingIdx >= 0) next[existingIdx] = record;
        else next.unshift(record);
      } else if (p === "/api/attendance/justification" && m === "POST") {
        const idx = next.findIndex((r) => r.id === payload.recordId);
        if (idx >= 0) {
          touched = true;
          next[idx] = {
            ...next[idx],
            justification: String(payload.justification || ""),
            justificationStatus: "PENDING",
          };
        }
      } else if (p === "/api/attendance/justification/resolve" && m === "POST") {
        const idx = next.findIndex((r) => r.id === payload.recordId);
        if (idx >= 0) {
          touched = true;
          const approved = payload.status === "APPROVED";
          next[idx] = {
            ...next[idx],
            justificationStatus: payload.status,
            ...(approved ? { status: "EXCUSED" as const } : {}),
          };
        }
      }
    }
    return { items: next, touched };
  };

  const { items: effectiveAttendance, touched: attendanceTouched } = applyAttendanceOps(attendance);

  if (pathname === "/api/classes") {
    if (baseData === undefined && !classesTouched) return undefined;
    return effectiveClasses as unknown as T;
  }

  if (/^\/api\/classes\/[^/]+$/.test(pathname)) {
    const classId = pathname.split("/")[3];
    const found = effectiveClasses.find((c) => c.id === classId);
    if (found) return found as unknown as T;
    if (baseData !== undefined) return baseData;
    return undefined;
  }

  if (pathname === "/api/sessions") {
    if (baseData === undefined && !sessionsTouched) return undefined;
    return effectiveSessions as unknown as T;
  }

  if (/^\/api\/sessions\/[^/]+$/.test(pathname)) {
    const sessionId = pathname.split("/")[3];
    const found = effectiveSessions.find((s) => s.id === sessionId);
    if (found) return found as unknown as T;
    return baseData;
  }

  if (pathname === "/api/users") {
    if (baseData === undefined && !usersTouched) return undefined;
    return effectiveUsers as unknown as T;
  }

  if (/^\/api\/users\/[^/]+$/.test(pathname)) {
    const userId = pathname.split("/")[3];
    const found = effectiveUsers.find((u) => u.id === userId);
    if (found) return found as unknown as T;
    return baseData;
  }

  if (pathname === "/api/attendance") {
    if (baseData === undefined && !attendanceTouched) return undefined;
    const studentId = searchParams.get("studentId");
    const sessionId = searchParams.get("sessionId");
    let scoped = effectiveAttendance;
    if (studentId) scoped = scoped.filter((r) => r.studentId === studentId);
    if (sessionId) scoped = scoped.filter((r) => r.sessionId === sessionId);
    return scoped as unknown as T;
  }

  if (pathname === "/api/attendance/stats") {
    if (baseData === undefined && !attendanceTouched && !classesTouched && !sessionsTouched) {
      return undefined;
    }
    const studentId = searchParams.get("studentId") || undefined;
    const baseStats = baseData as AttendanceStats | undefined;
    if (!attendanceTouched && !classesTouched && !sessionsTouched && baseStats) {
      return baseStats as unknown as T;
    }
    return buildSynthesizedStats(
      effectiveAttendance,
      effectiveClasses,
      effectiveSessions,
      studentId,
      baseStats,
    ) as unknown as T;
  }

  if (pathname.startsWith("/api/excuses/")) {
    let list = Array.isArray(baseData) ? ([...(baseData as ExcuseRequest[])]) : [];
    let touched = false;
    for (const item of sorted) {
      const p = splitApiPath(normalizeApiPath(item.url)).pathname;
      const m = item.method.toUpperCase();
      const payload = item.payload || {};
      if (p === "/api/excuses" && m === "POST") {
        const targetSegment = pathname.split("/")[2]; // student | class | instructor
        const targetId = pathname.split("/")[3];
        const matchesScope =
          (targetSegment === "student" && payload.studentId === targetId) ||
          (targetSegment === "class" && payload.classId === targetId) ||
          (targetSegment === "instructor" && payload.instructorId === targetId);
        if (matchesScope) {
          touched = true;
          const id = String(payload.id || item.id);
          const created: ExcuseRequest = {
            id,
            studentId: String(payload.studentId || ""),
            studentName: String(payload.studentName || "Student"),
            classId: String(payload.classId || ""),
            className: String(payload.className || ""),
            instructorId: String(payload.instructorId || ""),
            reason: String(payload.reason || ""),
            evidenceDataUrl: payload.evidenceDataUrl,
            status: "PENDING",
            createdAt: payload.createdAt || new Date(item.timestamp || Date.now()).toISOString(),
            dateOfAbsence: String(payload.dateOfAbsence || new Date().toISOString().split("T")[0]),
          };
          if (!list.some((e) => e.id === id)) list.unshift(created);
        }
      } else if (/^\/api\/excuses\/[^/]+\/status$/.test(p) && m === "PUT") {
        const excuseId = p.split("/")[3];
        const idx = list.findIndex((e) => e.id === excuseId);
        if (idx >= 0 && payload.status) {
          touched = true;
          list[idx] = { ...list[idx], status: payload.status };
        }
      }
    }
    if (baseData === undefined && !touched) return undefined;
    return list as unknown as T;
  }

  return baseData;
}

export async function getOfflineCachedRead<T>(
  url: string,
  userId: string,
  pendingItems: QueuedSyncItem[],
): Promise<T | undefined> {
  const normalized = normalizeApiPath(url);
  const { pathname, searchParams } = splitApiPath(normalized);

  let baseData: unknown = await readExactSnapshot<unknown>(userId, normalized);

  // Cross-endpoint fallback if collection is cached but item/filtered query wasn't fetched separately.
  if (baseData === undefined) {
    if (/^\/api\/classes\/[^/]+$/.test(pathname)) {
      const allClasses = await readExactSnapshot<ClassSection[]>(userId, "/api/classes");
      const id = pathname.split("/")[3];
      baseData = allClasses?.find((c) => c.id === id);
    } else if (/^\/api\/sessions\/[^/]+$/.test(pathname)) {
      const allSessions = await readExactSnapshot<ClassSession[]>(userId, "/api/sessions");
      const id = pathname.split("/")[3];
      baseData = allSessions?.find((s) => s.id === id);
    } else if (/^\/api\/users\/[^/]+$/.test(pathname)) {
      const allUsers = await readExactSnapshot<User[]>(userId, "/api/users");
      const id = pathname.split("/")[3];
      baseData = allUsers?.find((u) => u.id === id);
    } else if (pathname === "/api/attendance" && (searchParams.has("studentId") || searchParams.has("sessionId"))) {
      const allAtt = await readExactSnapshot<AttendanceRecord[]>(userId, "/api/attendance");
      if (allAtt) {
        const studentId = searchParams.get("studentId");
        const sessionId = searchParams.get("sessionId");
        baseData = allAtt.filter((r) => {
          if (studentId && r.studentId !== studentId) return false;
          if (sessionId && r.sessionId !== sessionId) return false;
          return true;
        });
      }
    }
  }

  const [classes, sessions, users, attendance] = await Promise.all([
    readExactSnapshot<ClassSection[]>(userId, "/api/classes"),
    readExactSnapshot<ClassSession[]>(userId, "/api/sessions"),
    readExactSnapshot<User[]>(userId, "/api/users"),
    readExactSnapshot<AttendanceRecord[]>(
      userId,
      searchParams.get("studentId")
        ? `/api/attendance?studentId=${encodeURIComponent(searchParams.get("studentId")!)}`
        : "/api/attendance",
    ).then(async (scoped) => scoped ?? (await readExactSnapshot<AttendanceRecord[]>(userId, "/api/attendance"))),
  ]);

  return applyPendingMutationsToSnapshot<T>(normalized, baseData as T | undefined, pendingItems, {
    classes,
    sessions,
    users,
    attendance,
  });
}

let inFlightWarm: Promise<void> | null = null;

/**
 * Proactively fetches and snapshots role-permitted endpoints when online so
 * visiting any tab offline afterward displays real cached data immediately.
 */
export async function warmOfflineCache(
  user: User | null,
  fetcher: (url: string) => Promise<Response>,
): Promise<void> {
  if (!user?.id || typeof navigator === "undefined" || !navigator.onLine) return;
  if (inFlightWarm) return inFlightWarm;

  inFlightWarm = (async () => {
    const endpoints: string[] = ["/api/classes", "/api/sessions"];

    if (user.role === "ADMIN") {
      endpoints.push(
        "/api/attendance",
        "/api/attendance/stats",
        "/api/users",
        `/api/excuses/instructor/${user.id}`,
      );
    } else if (user.role === "INSTRUCTOR") {
      endpoints.push(
        "/api/attendance",
        `/api/excuses/instructor/${user.id}`,
      );
    } else if (user.role === "STUDENT") {
      endpoints.push(
        `/api/attendance?studentId=${encodeURIComponent(user.id)}`,
        `/api/attendance/stats?studentId=${encodeURIComponent(user.id)}`,
        `/api/excuses/student/${user.id}`,
      );
    }

    await Promise.allSettled(
      endpoints.map(async (ep) => {
        try {
          await fetcher(ep);
        } catch {
          // Ignore individual background warm failures
        }
      }),
    );
  })().finally(() => {
    inFlightWarm = null;
  });

  return inFlightWarm;
}
