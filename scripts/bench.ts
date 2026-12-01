// Repeatable micro-benchmarks for the hot paths changed by optimization commits.
// Run: npm run bench  (uses tsx, no new dependencies)
import { performance } from "node:perf_hooks";
import { dbStore } from "../src/server/db/store";

// Sink prevents V8 from dead-code-eliminating benchmarked work.
let sink = 0;

function bench(label: string, iterations: number, fn: () => void): number {
  fn(); // warmup
  const start = performance.now();
  for (let i = 0; i < iterations; i++) fn();
  const ms = (performance.now() - start) / iterations;
  console.log(`${label}: ${ms.toFixed(4)} ms/op (${iterations} iters)`);
  return ms;
}

// --- 1. Attendance stats: old multi-pass reference vs current dbStore impl ---
const oldStats = (
  records: { sessionId: string; status: string }[],
  eligibleSessions: { id: string; category: string }[],
) => {
  let totalPresent = 0, totalLate = 0, totalAbsent = 0, totalExcused = 0;
  for (const r of records) {
    if (r.status === "PRESENT") totalPresent++;
    else if (r.status === "LATE") totalLate++;
    else if (r.status === "ABSENT") totalAbsent++;
    else if (r.status === "EXCUSED") totalExcused++;
  }
  const calculateRate = (category?: string) => {
    const sessions = category
      ? eligibleSessions.filter((s) => s.category === category)
      : eligibleSessions;
    if (sessions.length === 0) return 0;
    const sessionIds = new Set(sessions.map((s) => s.id));
    const attended = records.filter(
      (r) =>
        sessionIds.has(r.sessionId) &&
        (r.status === "PRESENT" || r.status === "LATE"),
    ).length;
    return Math.min(100, Math.round((attended / sessions.length) * 100));
  };
  return {
    totalSessions: eligibleSessions.length,
    attendanceRate: calculateRate(),
    juniorHighRate: calculateRate("JUNIOR_HIGH"),
    seniorHighRate: calculateRate("SENIOR_HIGH"),
  };
};

const classes = Array.from({ length: 50 }, (_, i) => ({
  id: `c${i}`,
  category: i < 30 ? "JUNIOR_HIGH" : "SENIOR_HIGH",
  enrolledStudentIds: [`s${i % 100}`],
}));
const sessions = Array.from({ length: 500 }, (_, i) => ({
  id: `se${i}`,
  classId: `c${i % 50}`,
  category: i % 50 < 30 ? "JUNIOR_HIGH" : "SENIOR_HIGH",
  status: i % 10 === 9 ? "CANCELLED" : "COMPLETED",
}));
const records = Array.from({ length: 5000 }, (_, i) => ({
  sessionId: `se${i % 500}`,
  studentId: `s${i % 100}`,
  status: (["PRESENT", "LATE", "ABSENT", "EXCUSED"] as const)[i % 4],
}));

const eligible = sessions.filter(
  (s) => s.status === "ACTIVE" || s.status === "COMPLETED",
);

const store = dbStore as unknown as {
  classes: unknown[];
  sessions: unknown[];
  attendanceRecords: unknown[];
  supabaseDisabledUntil: number;
};
store.supabaseDisabledUntil = Number.MAX_SAFE_INTEGER;
store.classes = classes;
store.sessions = sessions;
store.attendanceRecords = records;

const oldMs = bench("stats old (4 passes + 2 filter passes)", 200, () => {
  sink += oldStats(records, eligible).attendanceRate;
});

// getAttendanceStats is async: measure with await so the work is included,
// not just promise creation.
async function benchAsync(
  label: string,
  iterations: number,
  fn: () => Promise<{ attendanceRate: number }>,
): Promise<number> {
  await fn(); // warmup
  const start = performance.now();
  for (let i = 0; i < iterations; i++) {
    sink += (await fn()).attendanceRate;
  }
  const ms = (performance.now() - start) / iterations;
  console.log(`${label}: ${ms.toFixed(4)} ms/op (${iterations} iters)`);
  return ms;
}

const newMs = await benchAsync("stats new (dbStore single-pass)", 200, () =>
  dbStore.getAttendanceStats(),
);
console.log(
  `stats speedup: ${(oldMs / newMs).toFixed(2)}x (old ${oldMs.toFixed(4)} vs new ${newMs.toFixed(4)} ms/op)\n`,
);

// --- 2. KPI counts: 3 filter passes vs 1 loop (AttendancePage pattern) ---
const kpiOld = bench("kpi old (3 filters)", 500, () => {
  void records.filter((r) => r.status === "PRESENT").length;
  void records.filter((r) => r.status === "LATE").length;
  void records.filter((r) => r.status === "EXCUSED" || r.status === "ABSENT")
    .length;
});
const kpiNew = bench("kpi new (1 loop)", 500, () => {
  let present = 0, late = 0, excused = 0;
  for (const r of records) {
    if (r.status === "PRESENT") present++;
    else if (r.status === "LATE") late++;
    else if (r.status === "EXCUSED" || r.status === "ABSENT") excused++;
  }
  void present; void late; void excused;
});
console.log(`kpi speedup: ${(kpiOld / kpiNew).toFixed(2)}x\n`);

// --- 3. Enrollment lookup: includes vs Set (fetchStudents pattern) ---
const enrolledIds = Array.from({ length: 500 }, (_, i) => `s${i}`);
const users = Array.from({ length: 1000 }, (_, i) => ({ id: `s${i % 1000}` }));
const lookupOld = bench("enrollment old (includes per user)", 500, () => {
  void users.filter((u) => enrolledIds.includes(u.id)).length;
});
const idSet = new Set(enrolledIds);
const lookupNew = bench("enrollment new (Set.has per user)", 500, () => {
  void users.filter((u) => idSet.has(u.id)).length;
});
console.log(`enrollment lookup speedup: ${(lookupOld / lookupNew).toFixed(2)}x`);
