import type { AuthUser } from "../services/auth.service";
import type { ClassSection, ClassSession } from "../../shared/types/class";
import { dbStore } from "../db/store";

export function isAdmin(u: AuthUser | undefined): boolean {
  return u?.role === "ADMIN";
}
export function isPrivileged(u: AuthUser | undefined): boolean {
  return u?.role === "ADMIN" || u?.role === "INSTRUCTOR";
}
export function canManageClass(u: AuthUser | undefined, cls: ClassSection | undefined): boolean {
  if (!u) return false;
  if (u.role === "ADMIN") return true;
  return u.role === "INSTRUCTOR" && !!cls && cls.instructorId === u.id; // own class only
}
export function canReadClass(u: AuthUser | undefined, cls: ClassSection | undefined): boolean {
  if (!u) return false;
  if (u.role === "ADMIN") return true;
  if (!cls) return false;
  if (u.role === "INSTRUCTOR") return cls.instructorId === u.id; // own-class instructor
  return cls.enrolledStudentIds.includes(u.id); // student enrolled
}
export async function classById(id: string): Promise<ClassSection | undefined> {
  return dbStore.getClassById(id);
}
export async function canManageClassById(u: AuthUser | undefined, id: string): Promise<boolean> {
  return canManageClass(u, await classById(id));
}
export async function canReadClassById(u: AuthUser | undefined, id: string): Promise<boolean> {
  return canReadClass(u, await classById(id));
}
export async function classOfSession(sessionId: string): Promise<ClassSection | undefined> {
  const s = await dbStore.getSessionById(sessionId);
  if (!s) return undefined;
  return dbStore.getClassById((s as ClassSession).classId);
}
export async function canManageSession(u: AuthUser | undefined, sessionId: string): Promise<boolean> {
  return canManageClass(u, await classOfSession(sessionId));
}
export async function canReadSession(u: AuthUser | undefined, sessionId: string): Promise<boolean> {
  return canReadClass(u, await classOfSession(sessionId));
}
export function isOwnClassInstructor(u: AuthUser | undefined, cls: ClassSection | undefined): boolean {
  return u?.role === "INSTRUCTOR" && !!cls && cls.instructorId === u.id;
}
