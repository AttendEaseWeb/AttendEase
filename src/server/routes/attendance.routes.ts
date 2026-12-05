import { Router } from "express";
import { AttendanceService } from "../services/attendance.service";
import { AttendanceStatus } from "../../shared/types/attendance";
import { HttpError } from "../middleware/errorHandler";
import { requireRole } from "../middleware/auth";
import { canReadSession, canManageSession, classOfSession } from "../middleware/authorize";
import { dbStore } from "../db/store";

export const attendanceRouter = Router();

const ATTENDANCE_STATUSES: AttendanceStatus[] = ["PRESENT", "LATE", "ABSENT", "EXCUSED"];

// students read only their own; instructor own class; admin all
attendanceRouter.get("/", async (req, res, next) => {
  try {
    const viewer = req.user!;
    const sessionId = req.query.sessionId ? String(req.query.sessionId) : undefined;
    const studentId = req.query.studentId ? String(req.query.studentId) : undefined;

    if (sessionId) {
      if (!(await canReadSession(viewer, sessionId))) return res.status(403).json({ error: "Forbidden" });
      return res.json(await AttendanceService.getAttendanceBySession(sessionId));
    }
    if (studentId) {
      if (viewer.role === "STUDENT" && studentId !== viewer.id) return res.status(403).json({ error: "Forbidden" });
      // instructor restricted to own-class students
      if (viewer.role === "INSTRUCTOR") {
        const own = (await dbStore.getClasses()).filter((c) => c.instructorId === viewer.id).map((c) => c.id);
        const sessionIds = new Set((await dbStore.getSessions()).filter((s) => own.includes(s.classId)).map((s) => s.id));
        const data = await AttendanceService.getAttendanceByStudent(studentId);
        return res.json(data.filter((r) => sessionIds.has(r.sessionId)));
      }
      return res.json(await AttendanceService.getAttendanceByStudent(studentId));
    }

    // no filters: scope
    if (viewer.role === "ADMIN") return res.json(await AttendanceService.getAllAttendance());
    if (viewer.role === "STUDENT") return res.json(await AttendanceService.getAttendanceByStudent(viewer.id));
    // instructor own classes
    const own = (await dbStore.getClasses()).filter((c) => c.instructorId === viewer.id).map((c) => c.id);
    const sessionIds = new Set((await dbStore.getSessions()).filter((s) => own.includes(s.classId)).map((s) => s.id));
    const all = await AttendanceService.getAllAttendance();
    return res.json(all.filter((r) => sessionIds.has(r.sessionId)));
  } catch (err) { return next(err); }
});

attendanceRouter.get("/stats", async (req, res, next) => {
  try {
    const viewer = req.user!;
    let studentId = req.query.studentId ? String(req.query.studentId) : undefined;
    if (viewer.role === "STUDENT") {
      if (studentId && studentId !== viewer.id) return res.status(403).json({ error: "Forbidden" });
      return res.json(await AttendanceService.getStats(viewer.id)); // own only
    }
    if (viewer.role === "INSTRUCTOR") {
      if (!studentId) return res.status(403).json({ error: "Forbidden" });
      const ownClasses = await dbStore.getClasses();
      const studentInOwn = ownClasses.some((c) => c.instructorId === viewer.id && c.enrolledStudentIds.includes(studentId));
      if (!studentInOwn) return res.status(403).json({ error: "Forbidden" });
      return res.json(await AttendanceService.getStats(studentId));
    }
    return res.json(await AttendanceService.getStats(studentId)); // admin
  } catch (err) { return next(err); }
});

// check-in only as self and only if enrolled
attendanceRouter.post("/checkin", async (req, res, next) => {
  try {
    const viewer = req.user!;
    if (req.body.latitude !== undefined && typeof req.body.latitude !== "number") return res.status(400).json({ error: "Latitude and longitude must be numbers" });
    if (req.body.longitude !== undefined && typeof req.body.longitude !== "number") return res.status(400).json({ error: "Latitude and longitude must be numbers" });

    const studentId = String(req.body.studentId ?? viewer.id);
    if (studentId !== viewer.id) throw new HttpError(403, "check-in only as self"); // never payload identity
    const sessionId = String(req.body.sessionId ?? "");
    const session = await dbStore.getSessionById(sessionId);
    if (!session) throw new HttpError(404, "Session not found");
    const cls = await dbStore.getClassById(session.classId);
    if (!cls || !cls.enrolledStudentIds.includes(studentId)) throw new HttpError(403, "NOT_ENROLLED");
    const record = await AttendanceService.checkIn({ ...req.body, studentId });
    return res.status(201).json(record);
  } catch (err) { return next(err); }
});

// manual only ADMIN or own-class instructor
attendanceRouter.post("/manual", requireRole("ADMIN", "INSTRUCTOR"), async (req, res, next) => {
  try {
    const { sessionId, studentId, status } = req.body;
    if (!sessionId || !studentId || !status) return res.status(400).json({ error: "Session ID, Student ID, and Status are required" });
    if (!ATTENDANCE_STATUSES.includes(status)) return res.status(400).json({ error: "Invalid attendance status" });
    if (!(await canManageSession(req.user, String(sessionId)))) throw new HttpError(403, "Forbidden");
    const cls = await classOfSession(String(sessionId));
    if (!cls || !cls.enrolledStudentIds.includes(String(studentId))) throw new HttpError(403, "NOT_ENROLLED");
    const record = await AttendanceService.manualCheckIn(req.body);
    return res.status(201).json(record);
  } catch (err) { return next(err); }
});

// student justification: own record only
attendanceRouter.post("/justification", async (req, res, next) => {
  try {
    const viewer = req.user!;
    if (req.body?.studentId !== undefined && req.body.studentId !== viewer.id && viewer.role !== "ADMIN") throw new HttpError(403, "Forbidden");
    const record = await AttendanceService.submitJustification({ ...req.body, studentId: req.body?.studentId ?? viewer.id });
    return res.json(record);
  } catch (err) { return next(err); }
});

// justification-resolve only ADMIN or own-class instructor
attendanceRouter.post("/justification/resolve", requireRole("ADMIN", "INSTRUCTOR"), async (req, res, next) => {
  try {
    const sessionId = String(req.body?.sessionId ?? req.body?.session ?? "");
    if (sessionId && !(await canManageSession(req.user, sessionId))) throw new HttpError(403, "Forbidden");
    const record = await AttendanceService.resolveJustification(req.body);
    return res.json(record);
  } catch (err) { return next(err); }
});

export default attendanceRouter;
