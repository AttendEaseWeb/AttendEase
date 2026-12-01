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

test("getAttendanceStats returns zeros when there are no eligible sessions or records", async () => {
  const store = dbStore as unknown as TestStore;
  store.supabaseDisabledUntil = Number.MAX_SAFE_INTEGER;
  store.classes = [];
  store.sessions = [];
  store.attendanceRecords = [];

  const stats = await dbStore.getAttendanceStats();

  assert.equal(stats.totalClasses, 0);
  assert.equal(stats.totalSessions, 0);
  assert.equal(stats.totalPresent, 0);
  assert.equal(stats.totalLate, 0);
  assert.equal(stats.totalAbsent, 0);
  assert.equal(stats.totalExcused, 0);
  assert.equal(stats.attendanceRate, 0);
  assert.equal(stats.juniorHighRate, 0);
  assert.equal(stats.seniorHighRate, 0);
  assert.deepEqual(stats.recentActivity, []);
});

test("getAttendanceStats scopes totals and rates to a single student", async () => {
  const store = dbStore as unknown as TestStore;
  store.supabaseDisabledUntil = Number.MAX_SAFE_INTEGER;
  store.classes = [
    { id: "c1", category: "JUNIOR_HIGH", enrolledStudentIds: ["s1"] },
    { id: "c2", category: "SENIOR_HIGH", enrolledStudentIds: ["s2"] },
  ];
  store.sessions = [
    { id: "se1", classId: "c1", category: "JUNIOR_HIGH", status: "ACTIVE" },
    { id: "se2", classId: "c2", category: "SENIOR_HIGH", status: "ACTIVE" },
  ];
  store.attendanceRecords = [
    { sessionId: "se1", studentId: "s1", status: "PRESENT" },
    { sessionId: "se1", studentId: "s2", status: "PRESENT" },
    { sessionId: "se2", studentId: "s2", status: "PRESENT" },
  ];

  const stats = await dbStore.getAttendanceStats("s1");

  assert.equal(stats.totalClasses, 1); // only classes s1 is enrolled in
  assert.equal(stats.totalSessions, 1); // only sessions in s1's classes
  assert.equal(stats.totalPresent, 1); // only s1's records counted
  assert.equal(stats.attendanceRate, 100); // s1 attended its only eligible session
  assert.equal(stats.juniorHighRate, 100);
  assert.equal(stats.seniorHighRate, 0); // no senior session for s1
});
