import crypto from "crypto";
import {
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  UserRole,
} from "../../shared/types/auth";
import { dbStore } from "../db/store";
import { HttpError } from "../middleware/errorHandler";

function createToken(user: {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}): string {
  // This is an identifier payload, not yet an enforced credential. The API still
  // needs server-side auth middleware before it can be considered secure.
  return Buffer.from(
    JSON.stringify({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      issuedAt: new Date().toISOString(),
    }),
  ).toString("base64");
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
