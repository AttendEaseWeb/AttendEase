import type { Request, Response, NextFunction } from "express";
import { maybeRenewToken, verifyToken, type AuthUser } from "../services/auth.service";
import { supabase } from "../db/supabase";
import { dbStore } from "../db/store";

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Public routes that must not require a session.
const PUBLIC_PATHS = new Set([
  "/api/health",
  "/api/auth/login",
  "/api/auth/register",
]);

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (req.method === "OPTIONS") return next();
  // Rollback ignored in production; default enforces on every /api route.
  if (process.env.AUTH_ENFORCE === "false" && process.env.NODE_ENV !== "production") return next();

  const path = (req.originalUrl || req.url || "").split("?")[0];
  if (PUBLIC_PATHS.has(path)) return next();

  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";

  // 1) our signed HMAC token
  let user = verifyToken(token);

  // 2) Supabase Auth session (real password auth); role derived server-side
  if (!user && token && supabase) {
    try {
      const { data } = await supabase.auth.getUser(token);
      if (data?.user) {
        const u = data.user;
        const profile = u.email ? await dbStore.getUserByEmail(u.email) : undefined;
        const role =
          profile?.role ??
          (u.app_metadata?.role === "ADMIN" || u.app_metadata?.role === "INSTRUCTOR" || u.app_metadata?.role === "STUDENT"
            ? u.app_metadata.role
            : "STUDENT");
        user = {
          id: u.id,
          email: u.email ?? "",
          name: (u.user_metadata?.name as string) ?? profile?.name ?? "",
          role,
        };
      }
    } catch {
      user = null;
    }
  }

  if (!user) {
    return res.status(401).json({ error: { message: "Unauthenticated", statusCode: 401 } });
  }
  req.user = user; // identity from signed server session, never payload
  // Sliding renewal: return a fresh token once the current one passes halfway.
  const renewed = token ? maybeRenewToken(token) : null;
  if (renewed && renewed !== token) res.setHeader("X-Refreshed-Token", renewed);
  return next();
}

export function requireRole(...roles: AuthUser["role"][]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: { message: "Forbidden", statusCode: 403 } });
    }
    return next();
  };
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  return requireRole("ADMIN")(req, res, next);
}
