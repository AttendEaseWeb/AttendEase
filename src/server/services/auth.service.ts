import crypto from "crypto";
import {
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  UserRole,
} from "../../shared/types/auth";
import { dbStore } from "../db/store";
import { HttpError } from "../middleware/errorHandler";
import { supabase, supabaseAuth } from "../db/supabase";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

function tokenSecret(): string {
  const secret = process.env.AUTH_TOKEN_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_TOKEN_SECRET is required in production");
    }
    return "dev-insecure-auth-secret"; // NOT for production
  }
  return secret;
}

function b64url(input: string): string {
  return Buffer.from(input).toString("base64url");
}

// 30 days sliding window. Teachers work daily on PWA; a 1h access token made
// them re-login constantly. Revoked server-side by rotating AUTH_TOKEN_SECRET.
const DEFAULT_TTL_SECONDS = 30 * 24 * 3600;
export function tokenTtlSeconds(): number {
  const n = Number(process.env.AUTH_TOKEN_TTL_SECONDS || DEFAULT_TTL_SECONDS);
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_TTL_SECONDS;
}

/** Renew when past halfway through its life; otherwise keep the same token. */
export function maybeRenewToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  let payload: { id?: unknown; email?: unknown; name?: unknown; role?: unknown; issuedAt?: unknown; expiresAt?: unknown };
  try {
    payload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
  } catch { return null; }
  if (!payload?.id || !payload?.role || !payload.expiresAt) return null;
  const expires = Date.parse(String(payload.expiresAt));
  const issued = payload.issuedAt ? Date.parse(String(payload.issuedAt)) : NaN;
  if (Number.isNaN(expires) || expires <= Date.now()) return null;
  const total = Number.isFinite(issued) ? expires - issued : 0;
  if (total > 0 && expires - Date.now() > total / 2) return null; // still fresh
  return createToken({
    id: String(payload.id), email: String(payload.email ?? ""),
    name: String(payload.name ?? ""), role: payload.role as AuthUser["role"],
  });
}

export function createToken(user: AuthUser): string {
  const ttlSeconds = tokenTtlSeconds();
  const now = Date.now();
  const payload = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role, // role is taken from the stored user, never request input
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlSeconds * 1000).toISOString(),
  };
  const body = b64url(JSON.stringify(payload));
  const signature = crypto
    .createHmac("sha256", tokenSecret())
    .update(body)
    .digest("base64url");
  return `${body}.${signature}`;
}

export function verifyToken(token: string): AuthUser | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null; // rejects legacy unsigned base64 tokens
  const [body, signature] = parts;
  const expected = crypto
    .createHmac("sha256", tokenSecret())
    .update(body)
    .digest("base64url");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload?.id || !payload?.role) return null;
    if (payload.expiresAt && Date.parse(payload.expiresAt) <= Date.now()) return null;
    return {
      id: String(payload.id),
      email: String(payload.email ?? ""),
      name: String(payload.name ?? ""),
      role: payload.role,
    };
  } catch {
    return null;
  }
}

export class AuthService {
  static async login(req: LoginRequest): Promise<AuthResponse> {
    // shortcut: students sign in with their LRN only (no secret); add OTP or a
    // password step before student attendance data needs stronger protection.
    if (req.lrn) {
      const student = await dbStore.getUserByStudentId(req.lrn.trim());
      if (!student || student.role !== "STUDENT") {
        throw new HttpError(401, "Invalid LRN or student not found");
      }
      return { user: student, token: createToken(student) };
    }

    if (!req.email) throw new HttpError(400, "Email or LRN is required");
    const user = await dbStore.getUserByEmail(req.email);
    if (!user) throw new HttpError(401, "Invalid email or user not found");

    // Staff (admin/instructor) keep Supabase password verification.
    if (!req.password) throw new HttpError(401, "Password is required");
    if (!supabaseAuth) throw new HttpError(503, "Supabase Auth unavailable");
    const email = user.email;
    const { data, error } = await supabaseAuth.auth.signInWithPassword({ email, password: req.password });
    if (error || !data?.session) {
      throw new HttpError(401, "Invalid credentials"); // Supabase Auth rejects bad password
    }
    // Issue our own long-lived HMAC token. The Supabase access_token lives
    // only ~1h, which forced teachers to re-login daily.
    return { user, token: createToken(user) };
  }

  static async register(req: RegisterRequest): Promise<AuthResponse> {
    const email = req.email.trim().toLowerCase();
    const existing = await dbStore.getUserByEmail(email);
    if (existing) {
      throw new HttpError(409, "User with this email already exists");
    }

    const userId = crypto.randomUUID();
    // No self-registration for instructor/admin (enforced in auth.routes + here).
    if (req.role !== "STUDENT") throw new HttpError(403, "Privileged role registration is not allowed");
    if (!req.password) throw new HttpError(400, "Password is required");

    // Registration hardening: require a pre-loaded roster match (LRN + name) OR an admin-issued invite code.
    const lrn = req.studentId?.trim();
    const nameNorm = req.name.trim().toLowerCase();
    const rosterMatch = lrn
      ? (await dbStore.getUserByStudentId(lrn))
      : undefined;
    const rosterOk =
      !!rosterMatch &&
      rosterMatch.role === "STUDENT" &&
      rosterMatch.name.trim().toLowerCase() === nameNorm;
    const inviteCode = process.env.REGISTRATION_INVITE_CODE;
    const inviteOk =
      !!inviteCode && !!req.inviteCode && req.inviteCode.trim() === inviteCode; // admin-issued invite
    if (!rosterOk && !inviteOk) {
      throw new HttpError(403, "Registration requires a matching roster entry (LRN + name) or an admin-issued invite code");
    }
    if (!supabase) throw new HttpError(503, "Supabase Auth unavailable");

    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password: req.password,
      email_confirm: true,
      app_metadata: { role: req.role },
      user_metadata: { name: req.name, role: req.role },
    });
    if (authError || !authData?.user) throw new HttpError(503, authError?.message || "Supabase Auth signup failed"); // blocker if email provider disabled

    const user = await dbStore.addUser({
      id: authData.user.id || userId,
      name: req.name,
      email,
      role: req.role,
      gender: req.gender,
      studentId:
        req.studentId ||
        (req.role === "STUDENT" ? `ST-2026-${crypto.randomInt(1000, 10000)}` : undefined),
      createdAt: new Date().toISOString(),
    });

    return { user, token: createToken(user) };
  }
}
