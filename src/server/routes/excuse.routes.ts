import { Router } from "express";
import { dbStore } from "../db/store";
import { supabase } from "../db/supabase";
import { ExcuseRequest } from "../../shared/types/attendance";
import crypto from "crypto";

export const excuseRouter = Router();

const EXCUSE_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;

// Excuse photos stay out of sync. Separate retrying upload to Supabase Storage;
// only the reference is synced. Requires `excuse-photos` bucket + server key.
excuseRouter.post("/photo", async (req, res, next) => {
  try {
    if (!supabase) return res.status(503).json({ error: "Supabase Storage unavailable" });
    const dataUrl = req.body?.dataUrl;
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
      return res.status(400).json({ error: "dataUrl image required" });
    }
    const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
    if (!match) return res.status(400).json({ error: "invalid dataUrl" });
    const contentType = match[1].toLowerCase();
    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]); // matches private bucket
    if (!allowed.has(contentType)) return res.status(400).json({ error: "unsupported image type" });
    const ext = contentType.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "bin";
    const buf = Buffer.from(match[2], "base64");
    const MAX_BYTES = 5 * 1024 * 1024; // 5 MB limit
    if (buf.length > MAX_BYTES) return res.status(413).json({ error: "image too large (max 5MB)" });
    if (buf.length === 0) return res.status(400).json({ error: "empty image" });
    // role/ownership: object scoped to authenticated user id, never payload identity
    const ownerId = req.user?.id ?? "unknown";
    const objectPath = `excuses/${ownerId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("excuse-photos").upload(objectPath, buf, { contentType, upsert: false });
    if (error) return res.status(502).json({ error: error.message });
    return res.json({ reference: objectPath }); // private bucket; sync only reference, no public URL/PII
  } catch (err) {
    return next(err);
  }
});

// Signed URL for a private excuse photo reference. Ownership: object scoped to
// ownerId; instructor/admin may view in owned class (simplified); no public URL.
excuseRouter.get("/photo", async (req, res, next) => {
  try {
    if (!supabase) return res.status(503).json({ error: "Supabase Storage unavailable" });
    const reference = req.query.reference;
    if (typeof reference !== "string" || !reference.startsWith("excuses/")) return res.status(400).json({ error: "invalid reference" });
    const ownerId = req.user?.id;
    const priv = req.user?.role === "ADMIN" || req.user?.role === "INSTRUCTOR";
    if (!priv && reference.split("/")[1] !== ownerId) return res.status(403).json({ error: "forbidden" });
    const { data, error } = await supabase.storage.from("excuse-photos").createSignedUrl(reference, 300);
    if (error || !data?.signedUrl) return res.status(502).json({ error: error?.message ?? "no signed url" });
    return res.json({ signedUrl: data.signedUrl });
  } catch (err) {
    return next(err);
  }
});

excuseRouter.post("/", async (req, res, next) => {
  try {
    const {
      studentId,
      studentName,
      classId,
      className,
      instructorId,
      reason,
      evidenceDataUrl,
      dateOfAbsence,
    } = req.body;

    if (!studentId || !classId || !reason || !dateOfAbsence) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const excuse: ExcuseRequest = {
      id: crypto.randomUUID(),
      studentId,
      studentName,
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
  } catch (err) {
    return next(err);
  }
});

excuseRouter.get("/student/:id", async (req, res, next) => {
  try {
    return res.json(await dbStore.getExcuseRequestsByStudent(req.params.id));
  } catch (err) {
    return next(err);
  }
});

excuseRouter.get("/class/:id", async (req, res, next) => {
  try {
    return res.json(await dbStore.getExcuseRequestsByClass(req.params.id));
  } catch (err) {
    return next(err);
  }
});

excuseRouter.get("/instructor/:id", async (req, res, next) => {
  try {
    return res.json(await dbStore.getExcuseRequestsByInstructor(req.params.id));
  } catch (err) {
    return next(err);
  }
});

excuseRouter.put("/:id/status", async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!EXCUSE_STATUSES.includes(status)) {
      return res.status(400).json({ error: "Invalid excuse status" });
    }

    const excuse = await dbStore.updateExcuseRequestStatus(
      req.params.id,
      status,
    );
    if (!excuse) return res.status(404).json({ error: "Not found" });

    return res.json(excuse);
  } catch (err) {
    return next(err);
  }
});
