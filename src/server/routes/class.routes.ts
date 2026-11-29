import { Router } from "express";
import { ClassService } from "../services/class.service";
import { dbStore } from "../db/store";

export const classRouter = Router();

classRouter.get("/classes", async (_req, res, next) => {
  try {
    res.json(await ClassService.getAllClasses());
  } catch (err) {
    next(err);
  }
});

classRouter.get("/classes/:id", async (req, res, next) => {
  try {
    const cls = await ClassService.getClassById(req.params.id);
    if (!cls) return res.status(404).json({ error: "Class section not found" });
    res.json(cls);
  } catch (err) {
    next(err);
  }
});

classRouter.post("/classes", async (req, res, next) => {
  try {
    res.status(201).json(await ClassService.createClass(req.body));
  } catch (err) {
    next(err);
  }
});

classRouter.put("/classes/:id", async (req, res, next) => {
  try {
    res.json(await ClassService.updateClass(req.params.id, req.body));
  } catch (err) {
    next(err);
  }
});

classRouter.delete("/classes/:id", async (req, res, next) => {
  try {
    await ClassService.deleteClass(req.params.id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

classRouter.post("/classes/:id/enroll", async (req, res, next) => {
  try {
    res.json(
      await ClassService.enrollStudent(req.params.id, req.body.studentId),
    );
  } catch (err) {
    next(err);
  }
});

classRouter.post("/classes/:id/unenroll", async (req, res, next) => {
  try {
    res.json(
      await ClassService.removeStudent(req.params.id, req.body.studentId),
    );
  } catch (err) {
    next(err);
  }
});

classRouter.put("/classes/:id/students", async (req, res, next) => {
  try {
    res.json(
      await ClassService.updateClassStudents(req.params.id, req.body.studentIds),
    );
  } catch (err) {
    next(err);
  }
});

classRouter.get("/sessions", async (_req, res, next) => {
  try {
    res.json(await ClassService.getAllSessions());
  } catch (err) {
    next(err);
  }
});

classRouter.get("/sessions/:id", async (req, res, next) => {
  try {
    const session = await ClassService.getSessionById(req.params.id);
    if (!session) return res.status(404).json({ error: "Session not found" });
    res.json(session);
  } catch (err) {
    next(err);
  }
});

classRouter.post("/sessions", async (req, res, next) => {
  try {
    res.status(201).json(await ClassService.createSession(req.body));
  } catch (err) {
    next(err);
  }
});

export default classRouter;
