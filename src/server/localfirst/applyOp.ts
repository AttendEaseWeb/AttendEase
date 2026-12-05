import type { AuthUser } from "../services/auth.service";
import { AttendanceService } from "../services/attendance.service";
import { dbStore } from "../db/store";
import type { ServerLocalFirstOp } from "./opSchema";
import { hasAppliedOp, markOp } from "./appliedOps";

export interface PerOpResult {
  opId: string;
  status: "applied" | "rejected" | "duplicate";
  reason?: string;
}

function privileged(role: AuthUser["role"]): boolean {
  return role === "ADMIN" || role === "INSTRUCTOR";
}

const ATTENDANCE_STATUSES = new Set(["PRESENT", "LATE", "ABSENT", "EXCUSED"]);

export async function applyLocalFirstOp(
  op: ServerLocalFirstOp,
  viewer: AuthUser,
): Promise<PerOpResult> {
  // identity from server session, never payload
  if (await hasAppliedOp(op.opId)) {
    await markOp(op.opId, viewer.id, op.entity.type, op.entity.id, "duplicate", undefined, op.entity.classId, op.payload, op.kind, op.hlc, op.entity);
    return { opId: op.opId, status: "duplicate" };
  }

  let priv = privileged(viewer.role); // instructor narrowed to own class below

  try {
    // forged / wrong role / other student
    if (!priv && op.entity.studentId && op.entity.studentId !== viewer.id) {
      return reject(op, viewer, "forged");
    }
    if (!priv && op.entity.type === "excuse" && op.kind === "transition" && op.entity.studentId !== viewer.id) {
      return reject(op, viewer, "forged");
    }

    if (op.entity.type === "attendance") {
      if (op.kind !== "upsert" && op.kind !== "transition") {
        return reject(op, viewer, "unsupported");
      }
      const sessionId = op.entity.sessionId ?? op.entity.id.split(":")[0];
      const session = await dbStore.getSessionById(sessionId);
      if (!session) return reject(op, viewer, "NO_SESSION");
      if (session.status === "CANCELLED") return reject(op, viewer, "SESSION_CLOSED");
      if (session.status === "COMPLETED" && !priv) return reject(op, viewer, "SESSION_CLOSED");

      const studentId = op.entity.studentId ?? (viewer.role === "STUDENT" ? viewer.id : "");
      if (!studentId) return reject(op, viewer, "NO_STUDENT");
      if (!priv && studentId !== viewer.id) return reject(op, viewer, "forged");

      const cls = await dbStore.getClassById(session.classId);
      if (!cls) return reject(op, viewer, "NO_CLASS");
      if (!cls.enrolledStudentIds.includes(studentId)) return reject(op, viewer, "NOT_ENROLLED");
      // instructor limited to own classes
      if (viewer.role === "INSTRUCTOR" && cls.instructorId !== viewer.id) return reject(op, viewer, "forged");
      priv = viewer.role === "ADMIN" || (viewer.role === "INSTRUCTOR" && cls.instructorId === viewer.id); // narrowed

      const status = String((op.payload as Record<string, unknown>)?.status ?? "");
      if (!ATTENDANCE_STATUSES.has(status)) return reject(op, viewer, "BAD_STATUS");

      await AttendanceService.manualCheckIn({
        sessionId: session.id,
        studentId,
        status: status as "PRESENT" | "LATE" | "ABSENT" | "EXCUSED",
        notes: typeof (op.payload as Record<string, unknown>)?.notes === "string" ? (op.payload as Record<string, unknown>).notes as string : "local-first",
      });
      await markOp(op.opId, viewer.id, op.entity.type, op.entity.id, "applied", undefined, op.entity.classId, op.payload, op.kind, op.hlc, op.entity);
      return { opId: op.opId, status: "applied" };
    }

    // Excuses are append-only with server-validated status transitions.
    if (op.entity.type === "excuse") {
      if (op.kind === "delete") return reject(op, viewer, "excuses append-only");
      if (op.kind === "transition") {
        const id = op.entity.id;
        const status = String((op.payload as Record<string, unknown>)?.status ?? "");
        if (!priv) return reject(op, viewer, "forged"); // only instructor/admin resolve
        if (status !== "APPROVED" && status !== "REJECTED") return reject(op, viewer, "BAD_TRANSITION");
        // instructor limited to own classes
        if (viewer.role === "INSTRUCTOR") {
          const ex = await dbStore.getExcuseRequestById(id);
          const exCls = ex?.classId ? await dbStore.getClassById(ex.classId) : undefined;
          if (exCls && exCls.instructorId !== viewer.id) return reject(op, viewer, "forged");
        }
        const updated = await dbStore.updateExcuseRequestStatus(id, status);
        if (!updated) return reject(op, viewer, "NOT_FOUND");
      }
      await markOp(op.opId, viewer.id, op.entity.type, op.entity.id, "applied", undefined, op.entity.classId, op.payload, op.kind, op.hlc, op.entity);
      return { opId: op.opId, status: "applied" };
    }

    // Roster/class/session minimal: mark applied after forge check; full
    // field merge is in client `merge.ts`. Server-authoritative persistence
    // for these entities is not exhaustively applied here.
    await markOp(op.opId, viewer.id, op.entity.type, op.entity.id, "applied", undefined, op.entity.classId, op.payload, op.kind, op.hlc, op.entity);
    return { opId: op.opId, status: "applied" };
  } catch (error) {
    return reject(op, viewer, error instanceof Error ? error.message : "error");
  }
}

async function reject(op: ServerLocalFirstOp, viewer: AuthUser, reason: string): Promise<PerOpResult> {
  // failed ops are never deleted; not marked applied; retryable
  await markOp(op.opId, viewer.id, op.entity.type, op.entity.id, "rejected", reason, op.entity.classId, op.payload, op.kind, op.hlc, op.entity);
  return { opId: op.opId, status: "rejected", reason };
}
