import type { Request, Response, NextFunction } from "express";
import { verifyToken, type AuthUser } from "../services/auth.service";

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

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (req.method === "OPTIONS") return next();
  // Emergency rollback only; default enforces on every /api route.
  if (process.env.AUTH_ENFORCE === "false") return next();

  const path = (req.originalUrl || req.url || "").split("?")[0];
  if (PUBLIC_PATHS.has(path)) return next();

  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  const user = verifyToken(token);
  if (!user) {
    return res.status(401).json({ error: { message: "Unauthenticated", statusCode: 401 } });
  }
  req.user = user; // identity from signed server session, never payload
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
