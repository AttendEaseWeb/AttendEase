import { randomUUID } from "crypto";
import { Router } from "express";
import { UserService } from "../services/user.service";
import { dbStore } from "../db/store";
import { supabase } from "../db/supabase";
import { User, UserRole } from "../../shared/types/auth";
import { HttpError } from "../middleware/errorHandler";
import { requireAdmin } from "../middleware/auth";
import { STUDENT_EMAIL_DOMAIN } from "../../shared/utils/student";

export const userRouter = Router();

const ROLES: UserRole[] = ["ADMIN", "INSTRUCTOR", "STUDENT"];

// Users: GET list + DELETE + POST admin only; GET /:id self or admin.
userRouter.get("/", requireAdmin, async (_req, res, next) => {
  try {
    res.json(await UserService.getAllUsers());
  } catch (err) {
    next(err);
  }
});

userRouter.get("/:id", async (req, res, next) => {
  try {
    const viewer = req.user!;
    const id = req.params.id;
    if (viewer.role !== "ADMIN" && viewer.id !== id) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const user = await UserService.getUserById(id);
    if (!user) return res.status(404).json({ error: "User not found" });
    return res.json(user);
  } catch (err) {
    return next(err);
  }
});

// Admin-only creation. Students are LRN-based (no password); staff use Supabase Auth.
userRouter.post("/", requireAdmin, async (req, res, next) => {
  try {
    const { name, email, parentPhone, parentEmail, role, studentId, avatarUrl, gender, password } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: "Full Name is required" });
    if (role && !ROLES.includes(role)) return res.status(400).json({ error: "Invalid user role" });
    const effectiveRole: UserRole = role || "STUDENT";

    if (effectiveRole === "STUDENT") {
      // Students are passwordless: they sign in with their LRN only.
      const cleanStudentId = studentId?.trim()
        ? studentId.trim()
        : `STU-${Math.floor(100000 + Math.random() * 900000)}`;
      if (await dbStore.getUserByStudentId(cleanStudentId)) {
        throw new HttpError(409, "Student ID already exists");
      }
      const slug = cleanStudentId.toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 64);
      const cleanEmail = email?.trim()
        ? email.trim().toLowerCase()
        : `${slug || randomUUID()}${STUDENT_EMAIL_DOMAIN}`;
      if (await dbStore.getUserByEmail(cleanEmail)) {
        throw new HttpError(409, "User with this email already exists");
      }

      const created = await UserService.createUser({
        id: randomUUID(),
        name: name.trim(),
        email: cleanEmail,
        parentPhone: parentPhone ? parentPhone.trim() : undefined,
        parentEmail: parentEmail ? parentEmail.trim() : undefined,
        role: "STUDENT",
        gender: gender || undefined,
        studentId: cleanStudentId,
        avatarUrl: avatarUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150",
        createdAt: new Date().toISOString(),
      });
      return res.status(201).json(created);
    }

    // Admin/instructor accounts still use Supabase Auth with email + password.
    if (!email || !email.trim()) return res.status(400).json({ error: "Email is required" });
    if (!password || typeof password !== "string" || password.length < 6) {
      return res.status(400).json({ error: "Password of at least 6 characters is required" });
    }
    const effectiveEmail = email.trim().toLowerCase();
    const existing = await dbStore.getUserByEmail(effectiveEmail);
    if (existing) throw new HttpError(409, "User with this email already exists");
    if (!supabase) throw new HttpError(503, "Supabase Auth unavailable");

    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: effectiveEmail,
      password,
      email_confirm: true,
      app_metadata: { role: effectiveRole },
      user_metadata: { name: name.trim(), role: effectiveRole },
    });
    if (authError || !authData?.user) {
      const duplicate = /already/i.test(authError?.message || "");
      throw new HttpError(duplicate ? 409 : 503, authError?.message || "Supabase Auth user creation failed");
    }

    const newUser: User = {
      id: authData.user.id,
      name: name.trim(),
      email: effectiveEmail,
      parentPhone: parentPhone ? parentPhone.trim() : undefined,
      parentEmail: parentEmail ? parentEmail.trim() : undefined,
      role: effectiveRole,
      gender: gender || undefined,
      studentId: studentId ? studentId.trim() : undefined,
      avatarUrl: avatarUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150",
      createdAt: new Date().toISOString(),
    };

    const created = await UserService.createUser(newUser);
    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

userRouter.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    const success = await dbStore.deleteUser(req.params.id);
    if (!success) return res.status(404).json({ error: "User not found" });
    return res.json({ message: "User deleted successfully" });
  } catch (err) {
    return next(err);
  }
});

export default userRouter;
