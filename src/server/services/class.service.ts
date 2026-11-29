import {
  ClassSection,
  ClassSession,
  SessionStatus,
} from "../../shared/types/class";
import { dbStore } from "../db/store";
import { HttpError } from "../middleware/errorHandler";

const SESSION_STATUSES: SessionStatus[] = [
  "UPCOMING",
  "ACTIVE",
  "COMPLETED",
  "CANCELLED",
];

function requireId(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpError(400, `${field} is required`);
  }
  return value.trim();
}

function parseGradeLevel(value: unknown): 7 | 8 | 9 | 10 | 11 | 12 {
  const gradeLevel = Number(value);
  if (!Number.isInteger(gradeLevel) || gradeLevel < 7 || gradeLevel > 12) {
    throw new HttpError(400, "Grade level must be between 7 and 12");
  }
  return gradeLevel as 7 | 8 | 9 | 10 | 11 | 12;
}

function optionalId(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export class ClassService {
  static async getAllClasses(): Promise<ClassSection[]> {
    return await dbStore.getClasses();
  }

  static async getClassById(id: string): Promise<ClassSection | undefined> {
    return await dbStore.getClassById(id);
  }

  static async createClass(data: any): Promise<ClassSection> {
    const sectionName = requireId(data.sectionName, "Section name");
    const instructorId = requireId(data.instructorId, "Instructor ID");
    const instructorName = requireId(data.instructorName, "Instructor name");
    const gradeLevel = parseGradeLevel(data.gradeLevel);
    const enrolledStudentIds = Array.isArray(data.enrolledStudentIds)
      ? data.enrolledStudentIds.filter(
          (id: unknown): id is string => typeof id === "string",
        )
      : [];
    const subjects = Array.isArray(data.subjects)
      ? data.subjects.filter(
          (subject: unknown): subject is string =>
            typeof subject === "string" && !!subject.trim(),
        )
      : data.subject
        ? [String(data.subject)]
        : [];

    const newClass: ClassSection = {
      id: optionalId(data.id) || `cls-${crypto.randomUUID()}`,
      sectionName,
      gradeLevel,
      category: gradeLevel <= 10 ? "JUNIOR_HIGH" : "SENIOR_HIGH",
      subjects: Array.from(new Set(subjects.map((subject) => subject.trim()))),
      strand: data.strand,
      instructorId,
      instructorName,
      description:
        typeof data.description === "string" ? data.description : "",
      enrolledStudentIds,
      totalStudents: enrolledStudentIds.length,
      color: typeof data.color === "string" ? data.color : undefined,
      createdAt: new Date().toISOString(),
      code: typeof data.code === "string" ? data.code : undefined,
      subject: typeof data.subject === "string" ? data.subject : undefined,
      schedule: typeof data.schedule === "string" ? data.schedule : undefined,
      room: typeof data.room === "string" ? data.room : undefined,
    };

    return await dbStore.addClass(newClass);
  }

  static async updateClass(
    id: string,
    updates: Partial<ClassSection>,
  ): Promise<ClassSection> {
    const cleanUpdates: Partial<ClassSection> = {};

    if (updates.sectionName !== undefined) {
      cleanUpdates.sectionName = requireId(updates.sectionName, "Section name");
    }
    if (updates.gradeLevel !== undefined) {
      cleanUpdates.gradeLevel = parseGradeLevel(updates.gradeLevel);
      cleanUpdates.category =
        cleanUpdates.gradeLevel <= 10 ? "JUNIOR_HIGH" : "SENIOR_HIGH";
    }
    if (updates.subjects !== undefined) {
      if (!Array.isArray(updates.subjects)) {
        throw new HttpError(400, "Subjects must be an array");
      }
      cleanUpdates.subjects = updates.subjects.filter(
        (subject): subject is string => typeof subject === "string",
      );
    }
    if (updates.enrolledStudentIds !== undefined) {
      if (!Array.isArray(updates.enrolledStudentIds)) {
        throw new HttpError(400, "Enrolled students must be an array");
      }
      cleanUpdates.enrolledStudentIds = updates.enrolledStudentIds.filter(
        (id): id is string => typeof id === "string",
      );
      cleanUpdates.totalStudents = cleanUpdates.enrolledStudentIds.length;
    }
    if (updates.instructorId !== undefined) {
      cleanUpdates.instructorId = requireId(updates.instructorId, "Instructor ID");
    }
    if (updates.instructorName !== undefined) {
      cleanUpdates.instructorName = requireId(
        updates.instructorName,
        "Instructor name",
      );
    }
    if (updates.description !== undefined) {
      cleanUpdates.description = String(updates.description);
    }
    if (updates.strand !== undefined) cleanUpdates.strand = updates.strand;
    if (updates.color !== undefined) cleanUpdates.color = updates.color;
    if (updates.code !== undefined) cleanUpdates.code = updates.code;
    if (updates.subject !== undefined) cleanUpdates.subject = updates.subject;
    if (updates.schedule !== undefined) {
      cleanUpdates.schedule = updates.schedule;
    }
    if (updates.room !== undefined) cleanUpdates.room = updates.room;

    const updated = await dbStore.updateClass(id, cleanUpdates);
    if (!updated) throw new HttpError(404, "Class section not found");
    return updated;
  }

  static async deleteClass(id: string): Promise<boolean> {
    const deleted = await dbStore.deleteClass(id);
    if (!deleted) throw new HttpError(404, "Class section not found");
    return deleted;
  }

  static async enrollStudent(
    classId: string,
    studentId: string,
  ): Promise<ClassSection> {
    if (!studentId?.trim()) {
      throw new HttpError(400, "Student ID is required");
    }
    const student = await dbStore.getUserById(studentId);
    if (!student) throw new HttpError(404, "Student not found");

    const updated = await dbStore.enrollStudentToClass(classId, student.id);
    if (!updated) throw new HttpError(404, "Class not found");
    return updated;
  }

  static async removeStudent(
    classId: string,
    studentId: string,
  ): Promise<ClassSection> {
    if (!studentId?.trim()) {
      throw new HttpError(400, "Student ID is required");
    }
    const updated = await dbStore.removeStudentFromClass(classId, studentId);
    if (!updated) throw new HttpError(404, "Class not found");
    return updated;
  }

  static async updateClassStudents(
    classId: string,
    studentIds: unknown,
  ): Promise<ClassSection> {
    if (!Array.isArray(studentIds)) {
      throw new HttpError(400, "studentIds must be an array");
    }
    const cleanStudentIds = studentIds.filter(
      (id): id is string => typeof id === "string",
    );
    const cls = await dbStore.getClassById(classId);
    if (!cls) throw new HttpError(404, "Class not found");

    const updated = await dbStore.updateClass(classId, {
      enrolledStudentIds: cleanStudentIds,
      totalStudents: cleanStudentIds.length,
    });
    if (!updated) throw new HttpError(404, "Class not found");
    return updated;
  }

  static async getAllSessions(): Promise<ClassSession[]> {
    return await dbStore.getSessions();
  }

  static async getSessionById(id: string): Promise<ClassSession | undefined> {
    return await dbStore.getSessionById(id);
  }

  static async createSession(data: any): Promise<ClassSession> {
    const classId = requireId(data.classId, "Class ID");
    const cls = await dbStore.getClassById(classId);
    if (!cls) throw new HttpError(404, "Class section not found");

    const subject = requireId(data.subject, "Subject");
    const date = requireId(data.date, "Date");
    const startTime = requireId(data.startTime, "Start time");
    const endTime = requireId(data.endTime, "End time");
    const status: SessionStatus = SESSION_STATUSES.includes(data.status)
      ? data.status
      : "ACTIVE";

    if (Number.isNaN(new Date(date).getTime())) {
      throw new HttpError(400, "Date is invalid");
    }

    const session: ClassSession = {
      id: optionalId(data.id) || `sess-${crypto.randomUUID()}`,
      classId: cls.id,
      classCode: cls.code || cls.sectionName,
      sectionName: cls.sectionName,
      gradeLevel: cls.gradeLevel,
      category: cls.category,
      subject,
      title:
        typeof data.title === "string" && data.title.trim()
          ? data.title.trim()
          : `${subject} — ${cls.sectionName}`,
      date,
      startTime,
      endTime,
      room: typeof data.room === "string" ? data.room : undefined,
      status,
      allowGeofence: Boolean(data.allowGeofence),
      latitude:
        typeof data.latitude === "number" ? data.latitude : undefined,
      longitude:
        typeof data.longitude === "number" ? data.longitude : undefined,
      radiusMeters:
        typeof data.radiusMeters === "number" ? data.radiusMeters : undefined,
      attendedCount: 0,
      totalExpectedCount: cls.enrolledStudentIds.length,
    };

    return await dbStore.addSession(session);
  }
}
