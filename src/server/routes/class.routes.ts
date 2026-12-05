import { Router } from "express";
import { ClassService } from "../services/class.service";
import { HttpError } from "../middleware/errorHandler";
import { requireRole } from "../middleware/auth";
import { canManageClassById, canReadClass, canReadSession, classById } from "../middleware/authorize";

export const classRouter = Router();

// reads scoped to enrolled students, own-class instructors, or admin
classRouter.get("/classes", async (req, res, next) => {
  try {
    const viewer = req.user!;
    const all = await ClassService.getAllClasses();
    const scoped = viewer.role === "ADMIN" ? all : all.filter((c) => canReadClass(viewer, c));
    res.json(scoped);
  } catch (err) { next(err); }
});

classRouter.get("/classes/:id", async (req, res, next) => {
  try {
    const viewer = req.user!;
    const cls = await ClassService.getClassById(req.params.id);
    if (!cls) return res.status(404).json({ error: "Class section not found" });
    if (!canReadClass(viewer, cls)) return res.status(403).json({ error: "Forbidden" });
    res.json(cls);
  } catch (err) { next(err); }
});

// create limited to ADMIN or own instructor
classRouter.post("/classes", requireRole("ADMIN", "INSTRUCTOR"), async (req, res, next) => {
  try {
    const viewer = req.user!;
    const instructorId = req.body?.instructorId;
    if (viewer.role !== "ADMIN" && instructorId !== viewer.id) throw new HttpError(403, "Forbidden");
    res.status(201).json(await ClassService.createClass({ ...req.body, instructorId: instructorId ?? viewer.id }));
  } catch (err) { next(err); }
});

classRouter.put("/classes/:id", requireRole("ADMIN", "INSTRUCTOR"), async (req, res, next) => {
  try {
    if (!(await canManageClassById(req.user, req.params.id))) throw new HttpError(403, "Forbidden");
    // do not allow reassigning instructor to another instructor (ownership)
    if (req.user!.role !== "ADMIN" && req.body?.instructorId !== undefined && req.body.instructorId !== req.user!.id) throw new HttpError(403, "Forbidden");
    res.json(await ClassService.updateClass(req.params.id, req.body));
  } catch (err) { next(err); }
});

classRouter.delete("/classes/:id", requireRole("ADMIN", "INSTRUCTOR"), async (req, res, next) => {
  try {
    if (!(await canManageClassById(req.user, req.params.id))) throw new HttpError(403, "Forbidden");
    await ClassService.deleteClass(req.params.id);
    res.json({ success: true });
  } catch (err) { next(err); }
});

classRouter.post("/classes/:id/enroll", requireRole("ADMIN", "INSTRUCTOR"), async (req, res, next) => {
  try {
    if (!(await canManageClassById(req.user, req.params.id))) throw new HttpError(403, "Forbidden");
    res.json(await ClassService.enrollStudent(req.params.id, req.body.studentId));
  } catch (err) { next(err); }
});

classRouter.post("/classes/:id/unenroll", requireRole("ADMIN", "INSTRUCTOR"), async (req, res, next) => {
  try {
    if (!(await canManageClassById(req.user, req.params.id))) throw new HttpError(403, "Forbidden");
    res.json(await ClassService.removeStudent(req.params.id, req.body.studentId));
  } catch (err) { next(err); }
});

classRouter.put("/classes/:id/students", requireRole("ADMIN", "INSTRUCTOR"), async (req, res, next) => {
  try {
    if (!(await canManageClassById(req.user, req.params.id))) throw new HttpError(403, "Forbidden");
    res.json(await ClassService.updateClassStudents(req.params.id, req.body.studentIds));
  } catch (err) { next(err); }
});

classRouter.get("/sessions", async (req, res, next) => {
  try {
    const viewer = req.user!;
    const all = await ClassService.getAllSessions();
    const scoped = [];
    for (const s of all) {
      const cls = await classById(s.classId);
      if (canReadClass(viewer, cls)) scoped.push(s);
    }
    res.json(scoped);
  } catch (err) { next(err); }
});

classRouter.get("/sessions/:id", async (req, res, next) => {
  try {
    const session = await ClassService.getSessionById(req.params.id);
    if (!session) return res.status(404).json({ error: "Session not found" });
    if (!(await canReadSession(req.user, req.params.id))) return res.status(403).json({ error: "Forbidden" });
    res.json(session);
  } catch (err) { next(err); }
});

classRouter.post("/sessions", requireRole("ADMIN", "INSTRUCTOR"), async (req, res, next) => {
  try {
    const classId = req.body?.classId;
    if (!classId) throw new HttpError(400, "classId is required");
    if (!(await canManageClassById(req.user, classId))) throw new HttpError(403, "Forbidden");
    res.status(201).json(await ClassService.createSession(req.body));
  } catch (err) { next(err); }
});

export default classRouter;
