import { Router } from "express";
import { AttendanceService } from "../services/attendance.service";
import {
  AttendanceStatus,
} from "../../shared/types/attendance";

export const attendanceRouter = Router();

const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  "PRESENT",
  "LATE",
  "ABSENT",
  "EXCUSED",
];

attendanceRouter.get("/", async (req, res, next) => {
  try {
    const { sessionId, studentId } = req.query;
    if (sessionId) {
      return res.json(
        await AttendanceService.getAttendanceBySession(String(sessionId)),
      );
    }
    if (studentId) {
      return res.json(
        await AttendanceService.getAttendanceByStudent(String(studentId)),
      );
    }
    return res.json(await AttendanceService.getAllAttendance());
  } catch (err) {
    return next(err);
  }
});

attendanceRouter.get("/stats", async (req, res, next) => {
  try {
    const stats = await AttendanceService.getStats(
      req.query.studentId ? String(req.query.studentId) : undefined,
    );
    return res.json(stats);
  } catch (err) {
    return next(err);
  }
});

attendanceRouter.post("/checkin", async (req, res, next) => {
  try {
    if (
      (req.body.latitude !== undefined && typeof req.body.latitude !== "number") ||
      (req.body.longitude !== undefined && typeof req.body.longitude !== "number")
    ) {
      return res
        .status(400)
        .json({ error: "Latitude and longitude must be numbers" });
    }
    const record = await AttendanceService.checkIn(req.body);
    return res.status(201).json(record);
  } catch (err) {
    return next(err);
  }
});

attendanceRouter.post("/manual", async (req, res, next) => {
  try {
    const { sessionId, studentId, status } = req.body;
    if (!sessionId || !studentId || !status) {
      return res.status(400).json({
        error: "Session ID, Student ID, and Status are required",
      });
    }
    if (!ATTENDANCE_STATUSES.includes(status)) {
      return res.status(400).json({ error: "Invalid attendance status" });
    }
    const record = await AttendanceService.manualCheckIn(req.body);
    return res.status(201).json(record);
  } catch (err) {
    return next(err);
  }
});

attendanceRouter.post("/justification", async (req, res, next) => {
  try {
    const record = await AttendanceService.submitJustification(req.body);
    return res.json(record);
  } catch (err) {
    return next(err);
  }
});

attendanceRouter.post("/justification/resolve", async (req, res, next) => {
  try {
    const record = await AttendanceService.resolveJustification(req.body);
    return res.json(record);
  } catch (err) {
    return next(err);
  }
});
