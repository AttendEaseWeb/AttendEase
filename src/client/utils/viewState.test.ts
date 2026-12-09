import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { EmptyState } from "../components/common/EmptyState";
import { ErrorState } from "../components/common/ErrorState";
import { AttendanceRecord } from "../../shared/types/attendance";
import {
  computeAttendanceTodayStats,
  getEmptyStateCopy,
  getNoResultsCopy,
  resolveCollectionViewState,
} from "./viewState";

test("resolveCollectionViewState prioritizes loading and error over empty arrays", () => {
  assert.equal(
    resolveCollectionViewState({ isLoading: true, error: null, totalCount: 0 }),
    "loading",
  );
  assert.equal(
    resolveCollectionViewState({
      isLoading: true,
      error: "Previous failure",
      totalCount: 0,
    }),
    "loading",
  );
  assert.equal(
    resolveCollectionViewState({
      isLoading: false,
      error: "403 Forbidden",
      totalCount: 0,
      filteredCount: 0,
    }),
    "error",
  );
});

test("resolveCollectionViewState distinguishes true empty from search/filter no-results", () => {
  assert.equal(
    resolveCollectionViewState({
      isLoading: false,
      error: null,
      totalCount: 0,
      filteredCount: 0,
    }),
    "empty",
  );
  assert.equal(
    resolveCollectionViewState({
      isLoading: false,
      error: null,
      totalCount: 5,
      filteredCount: 0,
    }),
    "no-results",
  );
  assert.equal(
    resolveCollectionViewState({
      isLoading: false,
      error: null,
      totalCount: 5,
      filteredCount: 2,
    }),
    "ready",
  );
});

test("getEmptyStateCopy provides role-aware titles, descriptions, and read-only student copy", () => {
  const dashInstructor = getEmptyStateCopy("dashboardToday", "INSTRUCTOR");
  assert.equal(dashInstructor.actionLabel, "Start session");

  const dashStudent = getEmptyStateCopy("dashboardToday", "STUDENT");
  assert.equal(dashStudent.actionLabel, "View classes");

  const classesAdmin = getEmptyStateCopy("classes", "ADMIN");
  assert.equal(classesAdmin.title, "No sections yet");
  assert.equal(classesAdmin.actionLabel, "Add section");

  const classesStudent = getEmptyStateCopy("classes", "STUDENT");
  assert.equal(classesStudent.title, "No sections yet");
  assert.equal(classesStudent.actionLabel, undefined);

  const attendanceAdmin = getEmptyStateCopy("attendance", "ADMIN");
  assert.equal(attendanceAdmin.title, "No attendance records yet");
  assert.equal(attendanceAdmin.description, "Records appear here once a session is taken.");
  assert.equal(attendanceAdmin.actionLabel, undefined);

  const directoryAdmin = getEmptyStateCopy("directory", "ADMIN");
  assert.equal(directoryAdmin.title, "No accounts yet");
  assert.equal(directoryAdmin.actionLabel, "Add account");

  const directoryStudent = getEmptyStateCopy("directory", "STUDENT");
  assert.equal(directoryStudent.actionLabel, undefined);
});

test("getNoResultsCopy formats query-specific headline and Clear filters action", () => {
  const withQuery = getNoResultsCopy("  STEM-A ");
  assert.equal(withQuery.title, "No results for 'STEM-A'");
  assert.equal(withQuery.actionLabel, "Clear filters");

  const fallback = getNoResultsCopy("   ", "No matching sections");
  assert.equal(fallback.title, "No matching sections");
  assert.equal(fallback.actionLabel, "Clear filters");
});

test("computeAttendanceTodayStats returns 0 counts when empty and counts only today's records", () => {
  const refDate = new Date(2026, 3, 15, 14, 0, 0);
  assert.deepEqual(computeAttendanceTodayStats([], refDate), {
    presentToday: 0,
    absentOrLateToday: 0,
  });

  const makeRecord = (
    id: string,
    status: AttendanceRecord["status"],
    checkInTime: string,
  ): AttendanceRecord => ({
    id,
    sessionId: "s1",
    classId: "c1",
    classCode: "G7-SCI",
    sectionName: "Einstein",
    subject: "Science",
    gradeLevel: 7,
    category: "JUNIOR_HIGH",
    courseCode: "G7",
    courseTitle: "Science",
    studentId: "stu-1",
    studentName: "Juan",
    studentEmail: "juan@attendease.edu",
    status,
    checkInTime,
    method: "MANUAL_ENTRY",
  });

  const todayIso = new Date(2026, 3, 15, 8, 30, 0).toISOString();
  const yesterdayIso = new Date(2026, 3, 14, 8, 30, 0).toISOString();

  const records = [
    makeRecord("1", "PRESENT", todayIso),
    makeRecord("2", "PRESENT", todayIso),
    makeRecord("3", "LATE", todayIso),
    makeRecord("4", "ABSENT", todayIso),
    makeRecord("5", "EXCUSED", todayIso),
    makeRecord("6", "PRESENT", yesterdayIso),
    makeRecord("7", "ABSENT", yesterdayIso),
  ];

  assert.deepEqual(computeAttendanceTodayStats(records, refDate), {
    presentToday: 2,
    absentOrLateToday: 2,
  });
});

test("EmptyState renders empty and no-results variants with teal icon container and typography tokens", () => {
  const emptyHtml = renderToStaticMarkup(
    React.createElement(EmptyState, {
      title: "No sections yet",
      description: "Create a section to start taking attendance.",
      action: React.createElement("button", { type: "button" }, "Add section"),
    }),
  );

  assert.match(emptyHtml, /data-empty-variant="empty"/);
  assert.match(emptyHtml, /var\(--color-accent-tint\)/);
  assert.match(emptyHtml, /text-\[1rem\]/);
  assert.match(emptyHtml, /text-\[0\.875rem\]/);
  assert.match(emptyHtml, />No sections yet</);
  assert.match(emptyHtml, />Create a section to start taking attendance\.</);
  assert.match(emptyHtml, />Add section</);

  const readOnlyHtml = renderToStaticMarkup(
    React.createElement(EmptyState, {
      title: "No attendance records yet",
      description: "Records appear here once a session is taken.",
    }),
  );
  assert.doesNotMatch(readOnlyHtml, /<button/);

  const noResultsHtml = renderToStaticMarkup(
    React.createElement(EmptyState, {
      variant: "no-results",
      title: "No results for 'Grade 12'",
      description: "Try a different search term or clear your active filters.",
      action: React.createElement("button", { type: "button" }, "Clear filters"),
    }),
  );
  assert.match(noResultsHtml, /data-empty-variant="no-results"/);
  assert.match(noResultsHtml, />No results for &#x27;Grade 12&#x27;</);
  assert.match(noResultsHtml, />Clear filters</);
});

test("ErrorState renders accessible alert banner with Retry control", () => {
  const html = renderToStaticMarkup(
    React.createElement(ErrorState, {
      title: "Could not load accounts",
      message: "Request timed out after 8 seconds.",
      action: React.createElement("button", { type: "button" }, "Retry"),
    }),
  );
  assert.match(html, /role="alert"/);
  assert.match(html, />Could not load accounts</);
  assert.match(html, />Retry</);
});
