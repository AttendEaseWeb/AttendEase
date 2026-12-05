import { Router } from "express";
import { AuthService } from "../services/auth.service";
import { UserRole } from "../../shared/types/auth";

export const authRouter = Router();

const ROLES: UserRole[] = ["ADMIN", "INSTRUCTOR", "STUDENT"];

authRouter.post("/login", async (req, res, next) => {
  try {
    const { email, password, role, lrn } = req.body;
    if (!email && !lrn) {
      return res.status(400).json({ error: "Email or LRN is required" });
    }
    const result = await AuthService.login({ email, password, role, lrn });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

authRouter.post("/register", async (req, res, next) => {
  try {
    const { name, email, password, role, studentId, gender, inviteCode } = req.body;
    if (!name || !email || !role) {
      return res
        .status(400)
        .json({ error: "Name, email, and role are required" });
    }
    if (!ROLES.includes(role)) {
      return res.status(400).json({ error: "Invalid role" });
    }
    if (!password) return res.status(400).json({ error: "Password is required" });

    // No self-registration for instructor/admin. Seeded administrative workflow only.
    if (role !== "STUDENT") {
      return res.status(403).json({ error: "Privileged role registration is not allowed" });
    }

    const result = await AuthService.register({
      name,
      email,
      password,
      role,
      studentId,
      gender,
      inviteCode,
    });
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
});
