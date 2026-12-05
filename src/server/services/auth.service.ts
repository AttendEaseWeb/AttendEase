import crypto from "crypto";
import {
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  UserRole,
} from "../../shared/types/auth";
import { dbStore } from "../db/store";
import { HttpError } from "../middleware/errorHandler";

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

export function createToken(user: AuthUser): string {
  const ttlSeconds = Number(process.env.AUTH_TOKEN_TTL_SECONDS || 3600);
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
    let user;

    if (req.lrn) {
      user = await dbStore.getUserByStudentId(req.lrn);
      if (!user) {
        throw new HttpError(401, "Invalid LRN or student not found");
      }
    } else if (req.email) {
      user = await dbStore.getUserByEmail(req.email);
      if (!user) {
        throw new HttpError(401, "Invalid email or user not found");
      }
    } else {
      throw new HttpError(400, "Email or LRN is required");
    }

    return { user, token: createToken(user) };
  }

  static async register(req: RegisterRequest): Promise<AuthResponse> {
    const email = req.email.trim().toLowerCase();
    const existing = await dbStore.getUserByEmail(email);
    if (existing) {
      throw new HttpError(409, "User with this email already exists");
    }

    const user = await dbStore.addUser({
      id: `u-${crypto.randomUUID()}`,
      name: req.name,
      email,
      role: req.role,
      gender: req.gender,
      studentId:
        req.studentId ||
        (req.role === "STUDENT"
          ? `ST-2026-${crypto.randomInt(1000, 10000)}`
          : undefined),
      createdAt: new Date().toISOString(),
    });

    return { user, token: createToken(user) };
  }
}
