import { Router } from "express";
import { dbStore } from "../db/store";
import { supabase } from "../db/supabase";
import { ExcuseRequest } from "../../shared/types/attendance";
import { HttpError } from "../middleware/errorHandler";
import { requireRole } from "../middleware/auth";
import { canManageClassById, canReadClassById } from "../middleware/authorize";
import crypto from "crypto";

export const excuseRouter = Router();

const EXCUSE_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;

function isPriv(role?: string) { return role === "ADMIN" || role === "INSTRUCTOR"; }

// excuse-photos private bucket; separate retrying upload; sync only reference.
excuseRouter.post("/photo", async (req, res, next) => {
  try {
    if (!supabase) return res.status(503).json({ error: "Supabase Storage unavailable" });
    const dataUrl = req.body?.dataUrl;
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) return res.status(400).json({ error: "dataUrl image required" });
    const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
    if (!match) return res.status(400).json({ error: "invalid dataUrl" });
    const contentType = match[1].toLowerCase();
    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (!allowed.has(contentType)) return res.status(400).json({ error: "unsupported image type" });
    const ext = contentType.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "bin";
    const buf = Buffer.from(match[2], "base64");
    const MAX_BYTES = 5 * 1024 * 1024;
    if (buf.length > MAX_BYTES) return res.status(413).json({ error: "image too large (max 5MB)" });
    if (buf.length === 0) return res.status(400).json({ error: "empty image" });
    const ownerId = req.user?.id ?? "unknown";
    const objectPath = `excuses/${ownerId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("excuse-photos").upload(objectPath, buf, { contentType, upsert: false });
    if (error) return res.status(502).json({ error: error.message });
    return res.json({ reference: objectPath });
  } catch (err) { return next(err); }
});

// signed URL; own OR instructor-own-class OR admin. instructor only for students in own classes.
excuseRouter.get("/photo", async (req, res, next) => {
  try {
    if (!supabase) return res.status(503).json({ error: "Supabase Storage unavailable" });
    const reference = req.query.reference;
    if (typeof reference !== "string" || !reference.startsWith("excuses/")) return res.status(400).json({ error: "invalid reference" });
    const viewer = req.user!;
    const owner = reference.split("/")[1];
    if (viewer.role === "ADMIN") {
      // ok
    } else if (viewer.role === "INSTRUCTOR") {
      const classes = await dbStore.getClasses();
      const ownClass = classes.some((c) => c.instructorId === viewer.id && (c.enrolledStudentIds.includes(owner) || owner === viewer.id));
      if (!ownClass && owner !== viewer.id) return res.status(403).json({ error: "forbidden" });
    } else {
      if (owner !== viewer.id) return res.status(403).json({ error: "forbidden" }); // own only
    }
    const { data, error } = await supabase.storage.from("excuse-photos").createSignedUrl(reference, 300);
    if (error || !data?.signedUrl) return res.status(502).json({ error: error?.message ?? "no signed url" });
    return res.json({ signedUrl: data.signedUrl });
  } catch (err) { return next(err); }
});

// students create only their own; studentId from req.user
excuseRouter.post("/", async (req, res, next) => {
  try {
    const viewer = req.user!;
    const { studentName, classId, className, instructorId, reason, evidenceDataUrl, dateOfAbsence } = req.body;
    const studentId = viewer.role === "STUDENT" ? viewer.id : (req.body.studentId ?? viewer.id);
    if (viewer.role === "STUDENT" && req.body.studentId !== undefined && req.body.studentId !== viewer.id) throw new HttpError(403, "Forbidden");
    if (!studentId || !classId || !reason || !dateOfAbsence) return res.status(400).json({ error: "Missing required fields" });
    // class membership
    if (viewer.role === "STUDENT") {
      const cls = await dbStore.getClassById(classId);
      if (!cls || !cls.enrolledStudentIds.includes(viewer.id)) throw new HttpError(403, "NOT_ENROLLED");
    } else if (!isPriv(viewer.role)) {
      throw new HttpError(403, "Forbidden");
    }
    const excuse: ExcuseRequest = {
      id: crypto.randomUUID(),
      studentId,
      studentName: studentName ?? viewer.name,
      classId,
      className,
      instructorId,
      reason,
      evidenceDataUrl,
      status: "PENDING",
      createdAt: new Date().toISOString(),
      dateOfAbsence,
    };
    const saved = await dbStore.addExcuseRequest(excuse);
    return res.status(201).json(saved);
  } catch (err) { return next(err); }
});

// list scoped to self, own-class instructor, or admin
excuseRouter.get("/student/:id", async (req, res, next) => {
  try {
    const viewer = req.user!;
    const id = req.params.id;
    if (viewer.role !== "ADMIN" && viewer.id !== id) {
      if (viewer.role === "INSTRUCTOR") {
        const classes = await dbStore.getClasses();
        if (!classes.some((c) => c.instructorId === viewer.id && c.enrolledStudentIds.includes(id))) return res.status(403).json({ error: "Forbidden" });
      } else return res.status(403).json({ error: "Forbidden" });
    }
    return res.json(await dbStore.getExcuseRequestsByStudent(id));
  } catch (err) { return next(err); }
});

excuseRouter.get("/class/:id", async (req, res, next) => {
  try {
    const viewer = req.user!;
    const classId = req.params.id;
    if (viewer.role === "ADMIN") { /* ok */ }
    else if (viewer.role === "INSTRUCTOR") { if (!(await canReadClassById(viewer, classId))) return res.status(403).json({ error: "Forbidden" }); }
    else { const cls = await dbStore.getClassById(classId); if (!cls || !cls.enrolledStudentIds.includes(viewer.id)) return res.status(403).json({ error: "Forbidden" }); }
    return res.json(await dbStore.getExcuseRequestsByClass(classId));
  } catch (err) { return next(err); }
});

excuseRouter.get("/instructor/:id", async (req, res, next) => {
  try {
    const viewer = req.user!;
    const id = req.params.id;
    if (viewer.role !== "ADMIN" && viewer.id !== id) return res.status(403).json({ error: "Forbidden" });
    return res.json(await dbStore.getExcuseRequestsByInstructor(id));
  } catch (err) { return next(err); }
});

// status changes only by ADMIN or own-class instructor + transition validation
excuseRouter.put("/:id/status", requireRole("ADMIN", "INSTRUCTOR"), async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!EXCUSE_STATUSES.includes(status)) return res.status(400).json({ error: "Invalid excuse status" });
    if (status !== "APPROVED" && status !== "REJECTED") return res.status(400).json({ error: "Invalid transition" });
    const excuse = await dbStore.getExcuseRequestById(req.params.id);
    if (!excuse) return res.status(404).json({ error: "Not found" });
    if (excuse.status !== "PENDING") return res.status(409).json({ error: "Invalid transition" }); // append-only + validated transition
    if (!(await canManageClassById(req.user, excuse.classId))) throw new HttpError(403, "Forbidden");
    const updated = await dbStore.updateExcuseRequestStatus(req.params.id, status);
    if (!updated) return res.status(404).json({ error: "Not found" });
    return res.json(updated);
  } catch (err) { return next(err); }
});

export default excuseRouter;
