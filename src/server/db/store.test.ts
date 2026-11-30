import test from "node:test";
import assert from "node:assert/strict";
import { dbStore } from "./store";

type TestStore = {
  classes: unknown[];
  sessions: unknown[];
  attendanceRecords: unknown[];
  supabaseDisabledUntil: number;
};

test("getAttendanceStats computes rates in one pass without double counting", async () => {
  const store = dbStore as unknown as TestStore;
  store.supabaseDisabledUntil = Number.MAX_SAFE_INTEGER; // force in-memory
  store.classes = [
    { id: "c1", category: "JUNIOR_HIGH", enrolledStudentIds: ["s1", "s2"] },
    { id: "c2", category: "SENIOR_HIGH", enrolledStudentIds: ["s1"] },
  ];
  store.sessions = [
    { id: "se1", classId: "c1", category: "JUNIOR_HIGH", status: "ACTIVE" },
    { id: "se2", classId: "c1", category: "JUNIOR_HIGH", status: "COMPLETED" },
    { id: "se3", classId: "c2", category: "SENIOR_HIGH", status: "COMPLETED" },
    { id: "se4", classId: "c1", category: "JUNIOR_HIGH", status: "CANCELLED" }, // ineligible
    { id: "se5", classId: "c2", category: "SENIOR_HIGH", status: "UPCOMING" }, // ineligible
  ];
  store.attendanceRecords = [
    { sessionId: "se1", studentId: "s1", status: "PRESENT" },
    { sessionId: "se1", studentId: "s2", status: "LATE" },
    { sessionId: "se2", studentId: "s1", status: "ABSENT" },
    { sessionId: "se3", studentId: "s1", status: "EXCUSED" },
    { sessionId: "se3", studentId: "s1", status: "PRESENT" },
    { sessionId: "seX", studentId: "s1", status: "PRESENT" }, // unknown session
    { sessionId: "se4", studentId: "s1", status: "PRESENT" }, // ineligible session
  ];

  const stats = await dbStore.getAttendanceStats();

  assert.equal(stats.totalSessions, 3);
  assert.equal(stats.totalPresent, 4); // counts every record, incl. unknown/ineligible sessions
  assert.equal(stats.totalLate, 1);
  assert.equal(stats.totalAbsent, 1);
  assert.equal(stats.totalExcused, 1);
  assert.equal(stats.attendanceRate, 100);
  assert.equal(stats.juniorHighRate, 100);
  assert.equal(stats.seniorHighRate, 100);
});
