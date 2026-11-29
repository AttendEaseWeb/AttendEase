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
    const { name, email, role, studentId, gender } = req.body;
    if (!name || !email || !role) {
      return res
        .status(400)
        .json({ error: "Name, email, and role are required" });
    }
    if (!ROLES.includes(role)) {
      return res.status(400).json({ error: "Invalid role" });
    }

    // Privileged roles cannot be self-provisioned. Set REGISTRATION_SECRET and
    // send it in x-registration-secret from a trusted administrative workflow.
    if (
      role !== "STUDENT" &&
      (!process.env.REGISTRATION_SECRET ||
        req.get("x-registration-secret") !== process.env.REGISTRATION_SECRET)
    ) {
      return res
        .status(403)
        .json({ error: "Privileged role registration is not allowed" });
    }

    const result = await AuthService.register({
      name,
      email,
      role,
      studentId,
      gender,
    });
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
});
