import test from "node:test";
import assert from "node:assert/strict";
import { indexedDB, IDBKeyRange } from "fake-indexeddb";

(globalThis as { indexedDB?: IDBFactory }).indexedDB = indexedDB as IDBFactory;
(globalThis as { IDBKeyRange?: typeof IDBKeyRange }).IDBKeyRange = IDBKeyRange;

const storeMap = new Map<string, string>();
const mockLocalStorage = {
  getItem: (k: string) => storeMap.get(k) ?? null,
  setItem: (k: string, v: string) => {
    storeMap.set(k, v);
  },
  removeItem: (k: string) => {
    storeMap.delete(k);
  },
  clear: () => storeMap.clear(),
};
(globalThis as { localStorage?: Storage }).localStorage = mockLocalStorage as unknown as Storage;

if (typeof (globalThis as { window?: unknown }).window === "undefined") {
  (globalThis as { window?: unknown }).window = {
    location: { origin: "http://localhost:3000" },
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
}

const {
  applyPendingMutationsToSnapshot,
  clearOfflineReadCacheAndMeta,
  getOfflineCachedRead,
  saveOfflineSnapshot,
} = await import("./offlineCache");

const {
  flushSyncQueue,
  getPendingSyncItems,
  offlineCapableFetch,
} = await import("./sync");

const { getSyncState, retryFailed, wipeLocalFirstOnLogout } = await import("../localfirst/sync");
const { fetchJsonWithTimeout } = await import("./viewState");

test("offline read cache isolates users, falls back across endpoints, and clears on logout", async () => {
  await clearOfflineReadCacheAndMeta();

  const sampleClasses = [
    {
      id: "cls-1",
      sectionName: "7-Newton",
      gradeLevel: 7,
      category: "JUNIOR_HIGH",
      subjects: ["Math"],
      instructorId: "inst-1",
      instructorName: "Prof. Santos",
      description: "",
      enrolledStudentIds: ["stu-1"],
      totalStudents: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ];

  await saveOfflineSnapshot("user-a", "/api/classes", sampleClasses);

  // User A can read /api/classes and /api/classes/cls-1
  const cachedA = await getOfflineCachedRead<typeof sampleClasses>("/api/classes", "user-a", []);
  assert.equal(cachedA?.length, 1);
  assert.equal(cachedA?.[0].sectionName, "7-Newton");

  const singleA = await getOfflineCachedRead<(typeof sampleClasses)[number]>("/api/classes/cls-1", "user-a", []);
  assert.equal(singleA?.id, "cls-1");

  // User B must never see User A's cached PII/classes
  const cachedB = await getOfflineCachedRead<typeof sampleClasses>("/api/classes", "user-b", []);
  assert.equal(cachedB, undefined);

  await clearOfflineReadCacheAndMeta();
  const afterClear = await getOfflineCachedRead("/api/classes", "user-a", []);
  assert.equal(afterClear, undefined);
});

test("applyPendingMutationsToSnapshot overlays offline sessions, attendance, and class edits", () => {
  const baseClasses = [
    {
      id: "cls-1",
      sectionName: "7-Newton",
      gradeLevel: 7 as const,
      category: "JUNIOR_HIGH" as const,
      subjects: ["Science"],
      instructorId: "inst-1",
      instructorName: "Prof. Cruz",
      description: "",
      enrolledStudentIds: ["stu-1"],
      totalStudents: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ];
  const baseUsers = [
    {
      id: "stu-1",
      name: "Juan Dela Cruz",
      email: "juan@school.edu",
      role: "STUDENT" as const,
      studentId: "123456",
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ];

  const queue = [
    {
      id: "q1",
      sequence: 1,
      url: "/api/classes",
      method: "POST",
      payload: {
        id: "cls-offline-2",
        sectionName: "8-Galileo",
        gradeLevel: 8,
        subjects: ["Physics"],
        instructorId: "inst-1",
        instructorName: "Prof. Cruz",
        enrolledStudentIds: ["stu-1"],
      },
    },
    {
      id: "q2",
      sequence: 2,
      url: "/api/sessions",
      method: "POST",
      payload: {
        id: "sess-offline-1",
        classId: "cls-offline-2",
        subject: "Physics",
        date: "2026-12-09",
        startTime: "08:00 AM",
        endTime: "09:30 AM",
        status: "ACTIVE",
      },
    },
    {
      id: "q3",
      sequence: 3,
      url: "/api/attendance/manual",
      method: "POST",
      payload: {
        sessionId: "sess-offline-1",
        studentId: "stu-1",
        status: "PRESENT",
      },
    },
  ];

  const overlaidClasses = applyPendingMutationsToSnapshot<any[]>(
    "/api/classes",
    baseClasses,
    queue,
  );
  assert.equal(overlaidClasses?.length, 2);
  assert.equal(overlaidClasses?.[1].sectionName, "8-Galileo");

  const overlaidSessions = applyPendingMutationsToSnapshot<any[]>(
    "/api/sessions",
    [],
    queue,
    { classes: overlaidClasses },
  );
  assert.equal(overlaidSessions?.length, 1);
  assert.equal(overlaidSessions?.[0].sectionName, "8-Galileo");

  const overlaidAttendance = applyPendingMutationsToSnapshot<any[]>(
    "/api/attendance",
    [],
    queue,
    { classes: overlaidClasses, sessions: overlaidSessions, users: baseUsers },
  );
  assert.equal(overlaidAttendance?.length, 1);
  assert.equal(overlaidAttendance?.[0].studentName, "Juan Dela Cruz");
  assert.equal(overlaidAttendance?.[0].status, "PRESENT");

  const overlaidStats = applyPendingMutationsToSnapshot<any>(
    "/api/attendance/stats",
    undefined,
    queue,
    { classes: overlaidClasses, sessions: overlaidSessions, users: baseUsers, attendance: [] },
  );
  assert.equal(overlaidStats?.totalPresent, 1);
  assert.equal(overlaidStats?.attendanceRate, 100);
});

test("offlineCapableFetch caches online reads, serves offline snapshots, queues mutations, and syncs on reconnect with retry", async () => {
  await wipeLocalFirstOnLogout();
  storeMap.clear();
  storeMap.set(
    "attendease_user",
    JSON.stringify({ id: "admin-1", name: "Admin", email: "admin@school.edu", role: "ADMIN" }),
  );
  storeMap.set("attendease_token", "test-token");

  const originalFetch = globalThis.fetch;
  const navDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");

  const setOnline = (online: boolean) => {
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: { onLine: online },
    });
  };

  try {
    // 1. Online GET populates IndexedDB cache
    setOnline(true);
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/attendance")) {
        return new Response(
          JSON.stringify([
            {
              id: "att-1",
              sessionId: "sess-1",
              classId: "cls-1",
              classCode: "7-A",
              sectionName: "7-A",
              subject: "Math",
              gradeLevel: 7,
              category: "JUNIOR_HIGH",
              studentId: "stu-1",
              studentName: "Maria",
              studentEmail: "maria@school.edu",
              checkInTime: new Date().toISOString(),
              status: "PRESENT",
              method: "MANUAL_ENTRY",
            },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
    }) as typeof fetch;

    const onlineRows = await fetchJsonWithTimeout<any[]>("/api/attendance");
    assert.equal(onlineRows.length, 1);
    assert.equal(onlineRows[0].studentName, "Maria");

    // 2. Go offline -> fetchJsonWithTimeout returns cached 200 content without throwing
    setOnline(false);
    globalThis.fetch = (async () => {
      throw new TypeError("Network offline");
    }) as typeof fetch;

    const offlineRows = await fetchJsonWithTimeout<any[]>("/api/attendance");
    assert.equal(offlineRows.length, 1);
    assert.equal(offlineRows[0].studentName, "Maria");

    // 3. Queue an offline mutation -> immediately visible in offline read
    const postRes = await offlineCapableFetch("/api/attendance/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: "sess-1",
        studentId: "stu-2",
        status: "LATE",
      }),
    });
    assert.equal(postRes.status, 202);
    assert.equal((await getPendingSyncItems()).length, 1);

    const updatedOfflineRows = await fetchJsonWithTimeout<any[]>("/api/attendance");
    assert.equal(updatedOfflineRows.length, 2);
    assert.equal(updatedOfflineRows[0].status, "LATE");

    // 4. Reconnect with server failure -> retained in queue with phase="failed"
    setOnline(true);
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: "Temporary server failure" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;

    const failedState = await flushSyncQueue(false);
    assert.equal(failedState.phase, "failed");
    assert.equal((await getPendingSyncItems()).length, 1);

    // 5. Retry succeeds -> queue drains and phase="synced"
    const replayedUrls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === "POST") replayedUrls.push(url);
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const retriedState = await retryFailed();
    assert.equal(retriedState.phase, "synced");
    assert.equal(getSyncState().phase, "synced");
    assert.equal((await getPendingSyncItems()).length, 0);
    assert.deepEqual(replayedUrls, ["/api/attendance/manual"]);
  } finally {
    globalThis.fetch = originalFetch;
    if (navDescriptor) {
      Object.defineProperty(globalThis, "navigator", navDescriptor);
    }
    await wipeLocalFirstOnLogout();
  }
});
