import { EmailService } from "./email.service";
import { OneSignalService } from "./onesignal.service";
import {
  AttendanceRecord,
  CheckInRequest,
  AttendanceStats,
  AttendanceStatus,
} from "../../shared/types/attendance";
import { dbStore } from "../db/store";
import { HttpError } from "../middleware/errorHandler";

const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  "PRESENT",
  "LATE",
  "ABSENT",
  "EXCUSED",
];

function requireId(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpError(400, `${field} is required`);
  }
  return value.trim();
}

function calculateDistanceMeters(
  first: { latitude: number; longitude: number },
  second: { latitude: number; longitude: number },
): number {
  const earthRadiusMeters = 6_371_000;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(second.latitude - first.latitude);
  const longitudeDelta = toRadians(second.longitude - first.longitude);
  const squaredHalfChordLength =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(first.latitude)) *
      Math.cos(toRadians(second.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  const centralAngle =
    2 * Math.atan2(Math.sqrt(squaredHalfChordLength), Math.sqrt(1 - squaredHalfChordLength));
  return earthRadiusMeters * centralAngle;
}

function validateCoordinate(value: unknown, field: string): number {
  const coordinate = Number(value);
  if (!Number.isFinite(coordinate)) {
    throw new HttpError(400, `${field} must be a number`);
  }
  return coordinate;
}

export class AttendanceService {
  static async getAllAttendance(): Promise<AttendanceRecord[]> {
    return await dbStore.getAttendanceRecords();
  }

  static async getAttendanceBySession(
    sessionId: string,
  ): Promise<AttendanceRecord[]> {
    return await dbStore.getAttendanceBySessionId(sessionId);
  }

  static async getAttendanceByStudent(
    studentId: string,
  ): Promise<AttendanceRecord[]> {
    return await dbStore.getAttendanceByStudentId(studentId);
  }

  static async checkIn(req: CheckInRequest): Promise<AttendanceRecord> {
    const sessionId = requireId(req.sessionId, "Session ID");
    const studentId = requireId(req.studentId, "Student ID");

    const session = await dbStore.getSessionById(sessionId);
    if (!session) throw new HttpError(404, "Active session not found");
    if (session.status !== "ACTIVE") {
      throw new HttpError(409, "This session is not active");
    }

    const student = await dbStore.getUserById(studentId);
    if (!student) throw new HttpError(404, "Student user record not found");

    const cls = await dbStore.getClassById(session.classId);
    if (!cls) throw new HttpError(404, "Class section not found");
    if (!cls.enrolledStudentIds.includes(student.id)) {
      throw new HttpError(403, "Student is not enrolled in this class section");
    }

    let verifiedLocation: AttendanceRecord["verifiedLocation"];
    if (session.allowGeofence) {
      if (
        typeof session.latitude !== "number" ||
        typeof session.longitude !== "number" ||
        typeof session.radiusMeters !== "number"
      ) {
        throw new HttpError(503, "Session geofence is not configured");
      }

      const latitude = validateCoordinate(req.latitude, "Latitude");
      const longitude = validateCoordinate(req.longitude, "Longitude");
      const distance = calculateDistanceMeters(
        { latitude: session.latitude, longitude: session.longitude },
        { latitude, longitude },
      );

      if (distance > session.radiusMeters) {
        throw new HttpError(403, "Student is outside the session geofence");
      }

      verifiedLocation = {
        latitude,
        longitude,
        distanceMeters: Math.round(distance),
      };
    }

    const record: AttendanceRecord = {
      id: `att-${crypto.randomUUID()}`,
      sessionId: session.id,
      classId: session.classId,
      classCode: session.classCode || "",
      sectionName: session.sectionName,
      subject: session.subject,
      gradeLevel: session.gradeLevel,
      category: session.category,
      studentId: student.id,
      studentName: student.name,
      studentEmail: student.email,
      studentNumber: student.studentId,
      checkInTime: new Date().toISOString(),
      status: "PRESENT",
      method: "GEO_CHECKIN",
      verifiedLocation,
      notes: "Live class check-in",
    };

    return await dbStore.addAttendanceRecord(record);
  }

  static async manualCheckIn(data: {
    sessionId: string;
    studentId: string;
    status: AttendanceStatus;
    notes?: string;
  }): Promise<AttendanceRecord> {
    const sessionId = requireId(data.sessionId, "Session ID");
    const studentId = requireId(data.studentId, "Student ID");
    if (!ATTENDANCE_STATUSES.includes(data.status)) {
      throw new HttpError(400, "Invalid attendance status");
    }

    const session = await dbStore.getSessionById(sessionId);
    if (!session) throw new HttpError(404, "Session not found");

    const student = await dbStore.getUserById(studentId);
    if (!student) throw new HttpError(404, "Student not found");

    const cls = await dbStore.getClassById(session.classId);
    if (!cls) throw new HttpError(404, "Class section not found");
    if (!cls.enrolledStudentIds.includes(student.id)) {
      throw new HttpError(403, "Student is not enrolled in this class section");
    }

    const existingRecords = await dbStore.getAttendanceBySessionId(sessionId);
    const existingRecord = existingRecords.find(
      (record) => record.studentId === student.id,
    );
    const wasAlreadyAbsent = existingRecord?.status === "ABSENT";

    const record: AttendanceRecord = {
      id: existingRecord?.id || `att-${crypto.randomUUID()}`,
      sessionId: session.id,
      classId: session.classId,
      classCode: session.classCode || "",
      sectionName: session.sectionName,
      subject: session.subject,
      gradeLevel: session.gradeLevel,
      category: session.category,
      studentId: student.id,
      studentName: student.name,
      studentEmail: student.email,
      studentNumber: student.studentId,
      checkInTime: existingRecord?.checkInTime || new Date().toISOString(),
      status: data.status,
      method: "MANUAL_ENTRY",
      notes: data.notes || "Manual entry",
    };

    const savedRecord = await dbStore.addAttendanceRecord(record);

    if (data.status === "ABSENT" && !wasAlreadyAbsent && student.parentEmail) {
      EmailService.sendParentNotification(
        student.parentEmail,
        student.name,
        savedRecord,
      ).catch((error) => {
        console.error("Non-fatal email delivery error:", error);
      });

      OneSignalService.sendAbsencePushNotification(
        student.parentEmail,
        student.name,
        savedRecord,
      ).catch((error) => {
        console.error("Non-fatal push delivery error:", error);
      });
    }

    return savedRecord;
  }

  static async submitJustification(data: {
    recordId: string;
    justification: string;
  }): Promise<AttendanceRecord> {
    const recordId = requireId(data.recordId, "Record ID");
    const justification = requireId(data.justification, "Justification");
    const record = await dbStore.getAttendanceRecordById(recordId);
    if (!record) throw new HttpError(404, "Record not found");

    const updated = await dbStore.updateAttendanceRecord(record.id, {
      justification,
      justificationStatus: "PENDING",
    });
    if (!updated) throw new HttpError(404, "Record not found");
    return updated;
  }

  static async resolveJustification(data: {
    recordId: string;
    status: "APPROVED" | "REJECTED";
  }): Promise<AttendanceRecord> {
    const recordId = requireId(data.recordId, "Record ID");
    if (data.status !== "APPROVED" && data.status !== "REJECTED") {
      throw new HttpError(400, "Invalid justification status");
    }

    const record = await dbStore.getAttendanceRecordById(recordId);
    if (!record) throw new HttpError(404, "Record not found");
    if (record.justificationStatus !== "PENDING") {
      throw new HttpError(409, "This justification has already been resolved");
    }

    const updated = await dbStore.updateAttendanceRecord(record.id, {
      justificationStatus: data.status,
      ...(data.status === "APPROVED" ? { status: "EXCUSED" } : {}),
    });
    if (!updated) throw new HttpError(404, "Record not found");
    return updated;
  }

  static async getStats(studentId?: string): Promise<AttendanceStats> {
    return await dbStore.getAttendanceStats(studentId);
  }
}
