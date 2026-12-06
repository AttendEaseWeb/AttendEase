import { offlineCapableFetch } from "../../../utils/sync";
import React, { useState, useEffect } from "react";
import { Modal } from "../../../components/common/Modal";
import { Button } from "../../../components/common/Button";
import { Badge } from "../../../components/common/Badge";
import { ClassSection, ClassSession } from "../../../../shared/types/class";
import { AttendanceRecord } from "../../../../shared/types/attendance";
import { User } from "../../../../shared/types/auth";
import { useAuth } from "../../../context/AuthContext";
import { useNotification } from "../../../context/NotificationContext";
import {
  BookOpen,
  GraduationCap,
  Users,
  Plus,
  X,
  Edit,
  Sparkles,
  FileSpreadsheet,
} from "lucide-react";

interface SectionDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  cls: ClassSection | null;
  onOpenEditSection: (cls: ClassSection) => void;
  onOpenManualCheckIn?: (session: ClassSession) => void;
  onSectionUpdated?: () => void;
}

const COMMON_JHS_SUBJECTS = [
  "Mathematics",
  "Science",
  "English",
  "Filipino",
  "Araling Panlipunan",
  "MAPEH",
  "ESP",
  "Computer / TLE",
];

const COMMON_SHS_SUBJECTS = [
  "General Mathematics",
  "Oral Communication",
  "Earth & Life Science",
  "General Biology 1",
  "Statistics & Probability",
  "Empowerment Technologies",
  "Physical Education",
  "General Chemistry 1",
  "Practical Research 1",
];

export const SectionDetailModal: React.FC<SectionDetailModalProps> = ({
  isOpen,
  onClose,
  cls,
  onOpenEditSection,
  onSectionUpdated,
}) => {
  const { user } = useAuth();
  const { showToast } = useNotification();

  const canManage = user?.role === "ADMIN" || user?.role === "INSTRUCTOR";

  const [subjects, setSubjects] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");

  const [isAddingSubject, setIsAddingSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [isSavingSubject, setIsSavingSubject] = useState(false);

  const [enrolledStudents, setEnrolledStudents] = useState<User[]>([]);
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<
    AttendanceRecord[]
  >([]);

  useEffect(() => {
    if (isOpen && cls) {
      const initialSubjects =
        cls.subjects && cls.subjects.length > 0
          ? cls.subjects
          : cls.subject
            ? [cls.subject]
            : [];
      setSubjects(initialSubjects);
      setSelectedSubject(
        initialSubjects.length > 0 ? initialSubjects[0] : "ALL",
      );

      fetchData(cls.id, cls.enrolledStudentIds || []);
    }
  }, [isOpen, cls]);

  const fetchData = async (classId: string, studentIds: string[]) => {
    const enrolledIds = new Set(studentIds);

    try {
      const [usersRes, sessionsRes, attRes] = await Promise.all([
        offlineCapableFetch("/api/users"),
        offlineCapableFetch("/api/sessions"),
        offlineCapableFetch("/api/attendance"),
      ]);

      if (usersRes.ok) {
        const allUsers: User[] = await usersRes.json();
        setEnrolledStudents(allUsers.filter((u) => enrolledIds.has(u.id)));
      }

      if (sessionsRes.ok) {
        const allSessions: ClassSession[] = await sessionsRes.json();
        setSessions(allSessions.filter((s) => s.classId === classId));
      }

      if (attRes.ok) {
        const allRecords: AttendanceRecord[] = await attRes.json();
        setAttendanceRecords(allRecords.filter((r) => r.classId === classId));
      }
    } catch (err) {
      console.error("Failed to load section data:", err);
      showToast("Failed to load section data", "error");
    }
  };

  if (!cls) return null;

  const isJuniorHigh = cls.category === "JUNIOR_HIGH";

  const handleAddSubjectToSection = async (subjectToAdd?: string) => {
    const targetSubject = (subjectToAdd || newSubjectName).trim();
    if (!targetSubject) {
      showToast("Please enter a valid subject name", "error");
      return;
    }

    if (subjects.some((s) => s.toLowerCase() === targetSubject.toLowerCase())) {
      showToast(
        `Subject "${targetSubject}" is already added to this section`,
        "info",
      );
      setNewSubjectName("");
      setIsAddingSubject(false);
      return;
    }

    const updatedSubjects = [...subjects, targetSubject];
    setIsSavingSubject(true);

    try {
      const res = await offlineCapableFetch(`/api/classes/${cls.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjects: updatedSubjects,
        }),
      });

      if (!res.ok) throw new Error("Failed to update class subjects");

      setSubjects(updatedSubjects);
      setSelectedSubject(targetSubject);
      setNewSubjectName("");
      setIsAddingSubject(false);
      showToast(`Added "${targetSubject}" to ${cls.sectionName}`, "success");
      if (onSectionUpdated) onSectionUpdated();
    } catch (err: any) {
      showToast(err.message || "Error adding subject", "error");
    } finally {
      setIsSavingSubject(false);
    }
  };

  const handleCreateSubjectSession = async (subjectName: string) => {
    try {
      const now = new Date();
      const timeString = now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      const payload = {
        classId: cls.id,
        classCode: cls.sectionName,
        sectionName: cls.sectionName,
        gradeLevel: cls.gradeLevel,
        category: cls.category,
        subject: subjectName,
        title: `Class Session: ${cls.sectionName} — ${subjectName}`,
        date: now.toISOString().split("T")[0],
        startTime: timeString,
        endTime: "In Session",
        room: "Classroom",
        status: "ACTIVE" as const,
        allowGeofence: true,
        totalExpectedCount:
          enrolledStudents.length || cls.enrolledStudentIds?.length || 25,
      };

      const res = await offlineCapableFetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Failed to launch session");

      const createdSession: ClassSession = await res.json();
      setSessions((prev) => [createdSession, ...prev]);
      showToast(`Live Session launched for ${subjectName}!`, "success");
    } catch (err: any) {
      showToast(err.message || "Error launching session", "error");
    }
  };

  const filteredSessions =
    selectedSubject === "ALL"
      ? sessions
      : sessions.filter(
          (s) => s.subject?.toLowerCase() === selectedSubject.toLowerCase(),
        );

  const activeSessionForSubject = filteredSessions.find(
    (s) => s.status === "ACTIVE",
  );

  const filteredAttendance =
    selectedSubject === "ALL"
      ? attendanceRecords
      : attendanceRecords.filter(
          (r) => r.subject?.toLowerCase() === selectedSubject.toLowerCase(),
        );

  const handleExportSubjectCSV = () => {
    const subjectTitle =
      selectedSubject === "ALL"
        ? "All_Subjects"
        : selectedSubject.replace(/\s+/g, "_");
    const recordsToExport = filteredAttendance;

    if (recordsToExport.length === 0) {
      showToast(
        `No attendance logs recorded for ${selectedSubject === "ALL" ? "this section" : selectedSubject} yet`,
        "info",
      );
      return;
    }

    const headers = [
      "Student Name",
      "Email",
      "Section",
      "Subject",
      "Date/Time",
      "Status",
      "Method",
    ];
    const csvRows = [
      headers.join(","),
      ...recordsToExport.map((r) =>
        [
          `"${r.studentName}"`,
          `"${r.studentEmail}"`,
          `"${r.sectionName}"`,
          `"${r.subject}"`,
          `"${r.checkInTime}"`,
          `"${r.status}"`,
          `"${r.method}"`,
        ].join(","),
      ),
    ];

    const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Attendance_${cls.sectionName}_${subjectTitle}_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    showToast(
      `Exported CSV report for ${selectedSubject === "ALL" ? cls.sectionName : selectedSubject}!`,
      "success",
    );
  };

  const subjectLowerSet = new Set(subjects.map((s) => s.toLowerCase()));
  const suggestedAddList = (
    cls.gradeLevel <= 10 ? COMMON_JHS_SUBJECTS : COMMON_SHS_SUBJECTS
  ).filter((subj) => !subjectLowerSet.has(subj.toLowerCase()));

  const presentRate =
    filteredAttendance.length > 0
      ? `${Math.round(
          (filteredAttendance.filter((r) => r.status === "PRESENT").length /
            filteredAttendance.length) *
            100,
        )}%`
      : "100%";

  const lateAbsentCount = filteredAttendance.filter(
    (r) => r.status === "LATE" || r.status === "ABSENT",
  ).length;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="" maxWidth="5xl">
      <div className="space-y-5 -mt-2">
        {/* Section Header Card */}
        <div
          className="relative overflow-hidden rounded-[var(--radius-lg)] glass-card p-5 sm:p-6"
          style={{
            backgroundImage: `linear-gradient(135deg, ${
              isJuniorHigh ? "var(--color-success-wash)" : "var(--color-accent-wash)"
            } 0%, transparent 60%)`,
          }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant={isJuniorHigh ? "success" : "primary"}>
                  {isJuniorHigh
                    ? `Grade ${cls.gradeLevel} • Junior High`
                    : `Grade ${cls.gradeLevel} • Senior High`}
                </Badge>
                {cls.strand && (
                  <Badge variant="info" size="sm">
                    {cls.strand} Strand
                  </Badge>
                )}
                <span className="text-label-small font-medium text-[var(--color-text-muted)] flex items-center gap-1 tabular-nums">
                  <Users className="w-3.5 h-3.5" />
                  {cls.enrolledStudentIds?.length || 0} Students Enrolled
                </span>
              </div>

              <h2 className="text-headline-small font-bold text-gradient">
                {cls.sectionName}
              </h2>

              <div className="flex items-center gap-3 flex-wrap text-body-medium text-[var(--color-text-muted)]">
                <span className="flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-[var(--color-primary)]" />
                  Adviser: <strong className="text-[var(--color-on-surface)]">{cls.instructorName}</strong>
                </span>
                {cls.description && (
                  <span className="hidden sm:inline text-body-small opacity-80">
                    · {cls.description}
                  </span>
                )}
              </div>
            </div>

            {canManage && (
              <div className="flex items-center gap-2 self-start md:self-center shrink-0">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onOpenEditSection(cls);
                  }}
                  icon={<Edit className="w-3.5 h-3.5" />}
                  className="rounded-[var(--radius-pill)] text-[0.8125rem]"
                >
                  Edit Section / Roster
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Subject Selector Bar */}
        <div className="space-y-3 glass-card rounded-[var(--radius-lg)] p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-title-medium font-bold text-[var(--color-on-surface)] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[var(--color-primary)]" />
                Select Subject ({subjects.length})
              </h3>
              <p className="text-body-small text-[var(--color-text-muted)]">
                Choose a subject to inspect sessions and attendance logs.
              </p>
            </div>

            {canManage && !isAddingSubject && (
              <Button
                variant="tonal"
                size="sm"
                onClick={() => setIsAddingSubject(true)}
                icon={<Plus className="w-3.5 h-3.5" />}
                className="rounded-[var(--radius-pill)] text-[0.8125rem] shrink-0"
              >
                Add Subject
              </Button>
            )}
          </div>

          {isAddingSubject && (
            <div
              className="p-4 glass rounded-[var(--radius-md)] border border-[var(--color-accent-border)] space-y-2.5"
              style={{ backgroundColor: "var(--color-accent-tint)" }}
            >
              <div className="flex items-center justify-between">
                <span className="text-label-medium font-semibold text-[var(--color-primary)]">
                  Add New Subject to {cls.sectionName}:
                </span>
                <button
                  type="button"
                  onClick={() => setIsAddingSubject(false)}
                  className="press min-h-11 min-w-11 inline-flex items-center justify-center rounded-full text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)] cursor-pointer"
                  aria-label="Close add subject"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex gap-2 items-end">
                <label className="flex flex-col gap-1 text-label-small font-semibold text-[var(--color-text-muted)] flex-1">
                  Add subject
                  <input
                    type="text"
                    placeholder="Type subject name..."
                    value={newSubjectName}
                    onChange={(e) => setNewSubjectName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddSubjectToSection();
                    }}
                    className="glass-input flex-1 px-3.5 py-2 text-body-medium"
                  />
                </label>
                <Button
                  size="sm"
                  variant="primary"
                  isLoading={isSavingSubject}
                  onClick={() => handleAddSubjectToSection()}
                  className="rounded-[var(--radius-pill)] min-h-12"
                >
                  Save
                </Button>
              </div>

              {suggestedAddList.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-label-small font-medium text-[var(--color-text-muted)]">
                    Quick Add:
                  </span>
                  {suggestedAddList.slice(0, 5).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => handleAddSubjectToSection(s)}
                      className="press px-3 py-1 min-h-11 rounded-[var(--radius-pill)] text-label-small glass text-[var(--color-on-surface)] cursor-pointer"
                    >
                      + {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Subjects Tab Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 no-scrollbar snap-x-scroll">
            <button
              type="button"
              onClick={() => setSelectedSubject("ALL")}
              className={`press px-4 py-2 min-h-11 rounded-[var(--radius-pill)] text-label-medium font-semibold flex items-center gap-1.5 transition-[transform,opacity] whitespace-nowrap cursor-pointer ${
                selectedSubject === "ALL"
                  ? "accent-gradient text-[var(--color-on-primary)] shadow-[0_6px_16px_var(--color-primary-glow)]"
                  : "glass text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)]"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              All Subjects
            </button>

            {subjects.map((subj) => {
              const isSelected =
                selectedSubject.toLowerCase() === subj.toLowerCase();
              const subjectSessions = sessions.filter(
                (s) => s.subject?.toLowerCase() === subj.toLowerCase(),
              );
              const hasActive = subjectSessions.some(
                (s) => s.status === "ACTIVE",
              );

              return (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setSelectedSubject(subj)}
                  className={`press px-4 py-2 min-h-11 rounded-[var(--radius-pill)] text-label-medium font-semibold flex items-center gap-2 transition-[transform,opacity] whitespace-nowrap cursor-pointer border ${
                    isSelected
                      ? "bg-[var(--color-accent-tint)] border-[var(--color-accent-border)] text-[var(--color-role-instructor)]"
                      : "glass text-[var(--color-on-surface)]"
                  }`}
                >
                  <BookOpen
                    className={`w-3.5 h-3.5 ${
                      isSelected ? "text-[var(--color-primary)]" : "text-[var(--color-text-muted)]"
                    }`}
                  />
                  <span>{subj}</span>
                  {hasActive && (
                    <span
                      className="pulse-dot w-2 h-2 rounded-full bg-[var(--color-status-present-accent)]"
                      title="Active Session Live!"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Subject Summary + KPIs */}
        <div className="p-4 sm:p-5 rounded-[var(--radius-lg)] glass-card space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-label-small font-bold uppercase tracking-wider text-[var(--color-primary)]">
                  Managing Subject:
                </span>
                {activeSessionForSubject && (
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[var(--radius-pill)] text-label-small font-bold border"
                    style={{
                      backgroundColor: "var(--color-success-tint)",
                      borderColor: "var(--color-success-border)",
                      color: "var(--color-status-present)",
                    }}
                  >
                    <span className="pulse-dot w-2 h-2 rounded-full bg-[var(--color-status-present-accent)]" />
                    Live Session Active
                  </span>
                )}
              </div>
              <h3 className="text-title-large font-bold text-[var(--color-on-surface)] mt-0.5">
                {selectedSubject === "ALL" ? "All Subjects Summary" : selectedSubject}
              </h3>
            </div>

            {canManage && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    const targetSubj =
                      selectedSubject === "ALL"
                        ? subjects[0] || "General Subject"
                        : selectedSubject;
                    handleCreateSubjectSession(targetSubj);
                  }}
                  className="rounded-[var(--radius-pill)]"
                >
                  Launch {selectedSubject === "ALL" ? "Attendance" : selectedSubject} Session
                </Button>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleExportSubjectCSV}
                  icon={
                    <FileSpreadsheet className="w-4 h-4 text-[var(--color-status-present)]" />
                  }
                  className="rounded-[var(--radius-pill)]"
                >
                  Export CSV
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div
              className="p-4 rounded-[var(--radius-lg)] glass-card overflow-hidden"
              style={{
                backgroundImage: "linear-gradient(135deg, var(--color-accent-wash) 0%, transparent 65%)",
              }}
            >
              <div className="text-label-small font-semibold text-[var(--color-text-muted)]">
                Sessions Conducted
              </div>
              <div className="text-title-large font-bold text-gradient tabular-nums mt-1">
                {filteredSessions.length}
              </div>
            </div>

            <div
              className="p-4 rounded-[var(--radius-lg)] glass-card overflow-hidden"
              style={{
                backgroundImage: "linear-gradient(135deg, var(--color-info-wash) 0%, transparent 65%)",
              }}
            >
              <div className="text-label-small font-semibold text-[var(--color-text-muted)]">
                Total Check-in Logs
              </div>
              <div className="text-title-large font-bold text-gradient tabular-nums mt-1">
                {filteredAttendance.length}
              </div>
            </div>

            <div
              className="p-4 rounded-[var(--radius-lg)] glass-card border border-[var(--color-success-border)] overflow-hidden"
              style={{
                backgroundImage: "linear-gradient(135deg, var(--color-success-wash) 0%, transparent 65%)",
              }}
            >
              <div className="text-label-small font-semibold text-[var(--color-status-present)]">
                Present Rate
              </div>
              <div className="text-title-large font-bold text-[var(--color-status-present)] tabular-nums mt-1">
                {presentRate}
              </div>
            </div>

            <div
              className="p-4 rounded-[var(--radius-lg)] glass-card border border-[var(--color-warning-border)] overflow-hidden"
              style={{
                backgroundImage: "linear-gradient(135deg, var(--color-warning-wash) 0%, transparent 65%)",
              }}
            >
              <div className="text-label-small font-semibold text-[var(--color-status-late)]">
                Late / Absent Logs
              </div>
              <div className="text-title-large font-bold text-[var(--color-status-late)] tabular-nums mt-1">
                {lateAbsentCount}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="pt-4 relative flex items-center justify-end gap-3">
          <hr className="divider-fade absolute top-0 inset-x-0" aria-hidden="true" />
          <Button
            variant="secondary"
            onClick={onClose}
            className="rounded-[var(--radius-pill)]"
          >
            Close Section View
          </Button>
        </div>
      </div>
    </Modal>
  );
};
