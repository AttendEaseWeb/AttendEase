export type RouteAuth = "public" | "required";
export interface RouteGuard { auth: RouteAuth; roles: string; ownership: string; }
// Every registered /api route must have coverage. requireAuth applied globally on /api (minus PUBLIC_PATHS).
export const ROUTE_GUARDS: Record<string, RouteGuard> = {
  "GET /api/health": { auth: "public", roles: "none", ownership: "none" },
  "POST /api/auth/login": { auth: "public", roles: "server-verified password", ownership: "none" },
  "POST /api/auth/register": { auth: "public", roles: "STUDENT only; no instructor/admin self-reg", ownership: "none" },

  "GET /api/users": { auth: "required", roles: "ADMIN", ownership: "admin" },
  "POST /api/users": { auth: "required", roles: "ADMIN", ownership: "admin; supabase.auth.admin.createUser; no REGISTRATION_SECRET" },
  "DELETE /api/users/:id": { auth: "required", roles: "ADMIN", ownership: "admin" },
  "GET /api/users/:id": { auth: "required", roles: "self or ADMIN", ownership: "req.user.id===id or admin" },

  "GET /api/classes": { auth: "required", roles: "scoped", ownership: "enrolled student / own-class instructor / admin" },
  "POST /api/classes": { auth: "required", roles: "ADMIN,INSTRUCTOR", ownership: "instructorId===req.user.id or admin" },
  "GET /api/classes/:id": { auth: "required", roles: "scoped", ownership: "enrolled / own-class instructor / admin" },
  "PUT /api/classes/:id": { auth: "required", roles: "ADMIN,INSTRUCTOR", ownership: "own-class instructor or admin; cannot reassign instructor" },
  "DELETE /api/classes/:id": { auth: "required", roles: "ADMIN,INSTRUCTOR", ownership: "own-class instructor or admin" },
  "POST /api/classes/:id/enroll": { auth: "required", roles: "ADMIN,INSTRUCTOR", ownership: "own-class instructor or admin" },
  "POST /api/classes/:id/unenroll": { auth: "required", roles: "ADMIN,INSTRUCTOR", ownership: "own-class instructor or admin" },
  "PUT /api/classes/:id/students": { auth: "required", roles: "ADMIN,INSTRUCTOR", ownership: "own-class instructor or admin" },
  "GET /api/sessions": { auth: "required", roles: "scoped", ownership: "enrolled / own-class instructor / admin" },
  "POST /api/sessions": { auth: "required", roles: "ADMIN,INSTRUCTOR", ownership: "own-class instructor or admin" },
  "GET /api/sessions/:id": { auth: "required", roles: "scoped", ownership: "enrolled / own-class instructor / admin" },

  "GET /api/attendance": { auth: "required", roles: "scoped", ownership: "student own; instructor own class; admin all" },
  "GET /api/attendance/stats": { auth: "required", roles: "scoped", ownership: "student own; instructor own-class student; admin" },
  "POST /api/attendance/checkin": { auth: "required", roles: "self", ownership: "studentId===req.user.id; enrolled; req.user not payload" },
  "POST /api/attendance/manual": { auth: "required", roles: "ADMIN,INSTRUCTOR", ownership: "own-class instructor or admin; enrolled target" },
  "POST /api/attendance/justification": { auth: "required", roles: "self", ownership: "own record; req.user" },
  "POST /api/attendance/justification/resolve": { auth: "required", roles: "ADMIN,INSTRUCTOR", ownership: "own-class instructor or admin" },

  "POST /api/excuses/photo": { auth: "required", roles: "any authenticated", ownership: "object scoped to req.user.id; size/type" },
  "GET /api/excuses/photo": { auth: "required", roles: "own or ADMIN,INSTRUCTOR", ownership: "own; instructor own-class student; admin; signed 300" },
  "POST /api/excuses": { auth: "required", roles: "student or privileged", ownership: "studentId from req.user; students create own; enrolled" },
  "GET /api/excuses/student/:id": { auth: "required", roles: "scoped", ownership: "self; own-class instructor; admin" },
  "GET /api/excuses/class/:id": { auth: "required", roles: "scoped", ownership: "enrolled; own-class instructor; admin" },
  "GET /api/excuses/instructor/:id": { auth: "required", roles: "scoped", ownership: "self instructor or admin" },
  "PUT /api/excuses/:id/status": { auth: "required", roles: "ADMIN,INSTRUCTOR", ownership: "own-class instructor or admin; PENDING->APPROVED/REJECTED; transition" },

  "GET /api/sync/v2/pull": { auth: "required", roles: "scoped", ownership: "student own; instructor own classes; admin all; req.user" },
  "POST /api/sync/v2": { auth: "required", roles: "server session", ownership: "identity req.user not payload; instructor own classes; forged rejected" },
  "POST /api/sync": { auth: "required", roles: "ADMIN", ownership: "legacy restricted to admin" },
};
