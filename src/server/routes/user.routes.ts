import { Router } from "express";
import { UserService } from "../services/user.service";
import { dbStore } from "../db/store";
import { User, UserRole } from "../../shared/types/auth";
import { HttpError } from "../middleware/errorHandler";

export const userRouter = Router();

const ROLES: UserRole[] = ["ADMIN", "INSTRUCTOR", "STUDENT"];

function isAuthorizedForPrivilegedRole(req: any): boolean {
  const role = req.body?.role;
  if (role === "STUDENT" || !role) return true;
  return (
    !!process.env.REGISTRATION_SECRET &&
    req.get("x-registration-secret") === process.env.REGISTRATION_SECRET
  );
}

userRouter.get("/", async (_req, res, next) => {
  try {
    res.json(await UserService.getAllUsers());
  } catch (err) {
    next(err);
  }
});

userRouter.get("/:id", async (req, res, next) => {
  try {
    const user = await UserService.getUserById(req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });
    return res.json(user);
  } catch (err) {
    return next(err);
  }
});

userRouter.post("/", async (req, res, next) => {
  try {
    const {
      name,
      email,
      parentPhone,
      parentEmail,
      role,
      studentId,
      avatarUrl,
      gender,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Full Name is required" });
    }
    if (role && !ROLES.includes(role)) {
      return res.status(400).json({ error: "Invalid user role" });
    }
    if (!isAuthorizedForPrivilegedRole(req)) {
      return res
        .status(403)
        .json({ error: "Privileged role registration is not allowed" });
    }

    const cleanStudentId = studentId
      ? studentId.trim()
      : `STU-${Math.floor(100000 + Math.random() * 900000)}`;

    let effectiveEmail = email ? email.trim().toLowerCase() : "";
    if (!effectiveEmail) {
      const slug = name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      effectiveEmail = `${slug}.${cleanStudentId
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")}@school.edu.ph`;
    }

    const existing = await dbStore.getUserByEmail(effectiveEmail);
    if (existing) {
      effectiveEmail = `${effectiveEmail.split("@")[0]}_${Math.floor(
        100 + Math.random() * 900,
      )}@school.edu.ph`;
    }

    const newUser: User = {
      id:
        req.body.id ||
        `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: name.trim(),
      email: effectiveEmail,
      parentPhone: parentPhone ? parentPhone.trim() : undefined,
      parentEmail: parentEmail ? parentEmail.trim() : undefined,
      role: role || "STUDENT",
      gender: gender || undefined,
      studentId: cleanStudentId,
      avatarUrl:
        avatarUrl ||
        `https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150`,
      createdAt: new Date().toISOString(),
    };

    const created = await UserService.createUser(newUser);
    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

userRouter.delete("/:id", async (req, res, next) => {
  try {
    const success = await dbStore.deleteUser(req.params.id);
    if (!success) return res.status(404).json({ error: "User not found" });
    return res.json({ message: "User deleted successfully" });
  } catch (err) {
    return next(err);
  }
});
