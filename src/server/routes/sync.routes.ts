import { Router } from "express";
import { dbStore } from "../db/store";
import { supabase } from "../db/supabase";
import { AttendanceService } from "../services/attendance.service";
import { UserService } from "../services/user.service";
import { ClassService } from "../services/class.service";
import { SyncV2BodySchema } from "../localfirst/opSchema";
import { applyLocalFirstOp } from "../localfirst/applyOp";
import { hasAppliedOp, markOp } from "../localfirst/appliedOps";

export const syncRouter = Router();

const processedSyncIds = new Set<string>();
const MAX_PROCESSED_SYNC_IDS = 10_000;

function rememberProcessedId(id: string) {
  if (processedSyncIds.size >= MAX_PROCESSED_SYNC_IDS) {
    const oldest = processedSyncIds.values().next().value;
    if (oldest) processedSyncIds.delete(oldest);
  }
  processedSyncIds.add(id);
}

function operationPath(url: unknown): string | null {
  if (typeof url !== "string" || !url) return null;
  try {
    return new URL(url, "http://localhost").pathname;
  } catch {
    return null;
  }
}

function normalizeOperation(operation: any) {
  const id =
    typeof operation?.id === "string" && operation.id
      ? operation.id
      : typeof operation?.payload?.__syncId === "string"
        ? operation.payload.__syncId
        : null;
  const path = operationPath(operation?.url);
  const method = String(operation?.method || "POST").toUpperCase();
  return { id, path, method, operation };
}

// Incremental pull by server cursor; per-role scope enforced server-side.
syncRouter.get("/v2/pull", async (req, res) => {
  const viewer = req.user;
  if (!viewer) return res.status(401).json({ success: false, message: "Unauthenticated" });
  const cursor = typeof req.query.cursor === "string" ? req.query.cursor : null;

  if (!supabase) {
    return res.json({ success: true, cursor: cursor ?? new Date().toISOString(), changes: [], scope: viewer.role, scoped: false });
  }

  try {
    let query = supabase
      .from("applied_ops")
      .select("*")
      .eq("result", "applied")
      .gt("applied_at", cursor ?? "1970-01-01T00:00:00.000Z")
      .order("applied_at", { ascending: true });

    // Per-role scope enforced server-side.
    if (viewer.role === "STUDENT") {
      query = query.eq("user_id", viewer.id); // student: own
    } else if (viewer.role === "INSTRUCTOR") {
      const classes = await dbStore.getClasses();
      const ownClassIds = classes.filter((c) => c.instructorId === viewer.id).map((c) => c.id);
      if (ownClassIds.length === 0) {
        return res.json({ success: true, cursor: cursor ?? new Date().toISOString(), changes: [], scope: viewer.role, scoped: true });
      }
      query = query.in("class_id", ownClassIds); // instructor: own classes
    }
    // ADMIN: all

    const { data, error } = await query;
    if (error) throw error;
    const changes = data ?? [];
    const nextCursor = changes.length ? String(changes[changes.length - 1].applied_at) : (cursor ?? new Date().toISOString());
    return res.json({ success: true, cursor: nextCursor, changes, scope: viewer.role, scoped: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: error instanceof Error ? error.message : "pull failed" });
  }
});

// Local-first v2: zod-validated ops, durable applied_ops, per-op rejection.
syncRouter.post("/v2", async (req, res) => {
  const parsed = SyncV2BodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Invalid sync v2 payload", error: parsed.error.flatten() });
  }
  const viewer = req.user;
  if (!viewer) return res.status(401).json({ success: false, message: "Unauthenticated" });
  const results = [];
  let hasFailure = false;
  for (const op of parsed.data.ops) {
    const result = await applyLocalFirstOp(op, viewer);
    if (result.status === "rejected") hasFailure = true;
    results.push(result);
  }
  return res.status(hasFailure ? 207 : 200).json({ success: !hasFailure, results, cursor: parsed.data.cursor ?? null });
});

syncRouter.post("/", async (req, res) => { // legacy queue replay (SW). Per-op authZ below.
  const viewer = req.user;
  if (!viewer) return res.status(401).json({ success: false, message: "Unauthenticated" });
  const operations = req.body?.operations;
  if (!Array.isArray(operations)) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid sync payload format" });
  }

  const results: Array<{
    id: string | null;
    status: "success" | "skipped" | "unsupported" | "error";
    reason?: string;
    error?: string;
  }> = [];
  let hasFailure = false;

  // Per-operation authorization: identity comes from the session, never payload.
  async function authorize(path: string, method: string, payload: any): Promise<string | null> {
    const isAdmin = viewer!.role === "ADMIN";
    const ownsClass = async (classId: unknown): Promise<boolean> => {
      if (isAdmin) return true;
      if (!classId || typeof classId !== "string") return false;
      const cls = await dbStore.getClassById(classId);
      return !!cls && cls.instructorId === viewer!.id;
    };
    const forbids = "Forbidden: not allowed for this operation";
    if (path === "/api/attendance/manual" || path === "/api/attendance/checkin") {
      if (viewer!.role === "STUDENT") {
        return path === "/api/attendance/checkin" && payload?.studentId === viewer!.id ? null : forbids;
      }
      const session = payload?.sessionId ? await dbStore.getSessionById(payload.sessionId) : null;
      return (await ownsClass(session?.classId)) ? null : forbids;
    }
    if (path === "/api/users" || /^\/api\/users\/[^/]+$/.test(path)) {
      return isAdmin ? null : forbids; // account create/delete stays admin-only
    }
    if (path === "/api/classes") {
      return isAdmin || payload?.instructorId === viewer!.id ? null : forbids;
    }
    if (/^\/api\/classes\/[^/]+$/.test(path)) {
      if (!isAdmin && payload?.instructorId !== undefined && payload.instructorId !== viewer!.id) return forbids; // mirror REST PUT: no ownership reassignment
      return (await ownsClass(path.split("/")[3])) ? null : forbids;
    }
    if (path === "/api/sessions") {
      return (await ownsClass(payload?.classId)) ? null : forbids;
    }
    return null; // unsupported ops are classified by the dispatcher below
  }

  for (const rawOperation of operations) {
    const { id, path, method, operation } = normalizeOperation(rawOperation);
    const payload = operation?.payload || {};

    if (!id) {
      hasFailure = true;
      results.push({ id: null, status: "error", error: "Missing sync ID" });
      continue;
    }

    if (processedSyncIds.has(id) || (await hasAppliedOp(id))) {
      results.push({ id, status: "skipped", reason: "duplicate" });
      continue;
    }

    if (!path) {
      hasFailure = true;
      results.push({ id, status: "error", error: "Invalid operation URL" });
      continue;
    }

    const forbidden = await authorize(path, method, payload);
    if (forbidden) {
      hasFailure = true;
      results.push({ id, status: "error", error: forbidden });
      continue;
    }

    try {

      if (path === "/api/attendance/manual" && method === "POST") {
        await AttendanceService.manualCheckIn({
          sessionId: payload.sessionId,
          studentId: payload.studentId,
          status: payload.status,
          notes: payload.notes
            ? `${payload.notes} (Synced)`
            : "Synced via Background Sync",
        });
      } else if (path === "/api/attendance/checkin" && method === "POST") {
        await AttendanceService.checkIn({
          sessionId: payload.sessionId,
          studentId: payload.studentId,
          latitude: payload.latitude,
          longitude: payload.longitude,
        });
      } else if (path === "/api/users" && method === "POST") {
        const name = payload.name || "Unknown";
        const cleanStudentId =
          payload.studentId ||
          `STU-${Math.floor(100000 + Math.random() * 900000)}`;
        let effectiveEmail = payload.email;
        if (!effectiveEmail) {
          const slug = String(name)
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "");
          effectiveEmail = `${slug}.${cleanStudentId
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "")}@school.edu.ph`;
        }

        await UserService.createUser({
          id:
            payload.id ||
            `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          name: String(name).trim(),
          email: effectiveEmail,
          parentPhone: payload.parentPhone
            ? String(payload.parentPhone).trim()
            : undefined,
          parentEmail: payload.parentEmail
            ? String(payload.parentEmail).trim()
            : undefined,
          role: "STUDENT",
          gender: payload.gender || undefined,
          studentId: cleanStudentId,
          avatarUrl:
            payload.avatarUrl ||
            "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150",
          createdAt: new Date().toISOString(),
        });
      } else if (path === "/api/classes" && method === "POST") {
        await ClassService.createClass(payload);
      } else if (path === "/api/sessions" && method === "POST") {
        await ClassService.createSession(payload);
      } else if (
        /^\/api\/classes\/[^/]+$/.test(path) &&
        method === "PUT"
      ) {
        const classId = path.split("/")[3];
        await ClassService.updateClass(classId, payload);
      } else if (
        /^\/api\/classes\/[^/]+$/.test(path) &&
        method === "DELETE"
      ) {
        const classId = path.split("/")[3];
        await ClassService.deleteClass(classId);
      } else if (
        /^\/api\/users\/[^/]+$/.test(path) &&
        method === "DELETE"
      ) {
        const userId = path.split("/")[3];
        const deleted = await dbStore.deleteUser(userId);
        if (!deleted) throw new Error("User not found");
      } else {
        results.push({
          id,
          status: "unsupported",
          reason: `${method} ${path} is not replayable`,
        });
        continue;
      }

      rememberProcessedId(id);
      // Durable idempotency: survive server restarts (applied_ops), not just this process.
      await markOp(id, viewer.id, path, id, "applied", undefined, typeof payload?.classId === "string" ? payload.classId : undefined, payload, method, undefined, { url: path, method });
      results.push({ id, status: "success" });
    } catch (error: any) {
      hasFailure = true;
      results.push({
        id,
        status: "error",
        error: error?.message || "Operation failed",
      });
    }
  }

  return res
    .status(hasFailure ? 207 : 200)
    .json({ success: !hasFailure, results });
});
;
