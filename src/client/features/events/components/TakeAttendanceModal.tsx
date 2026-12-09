import React, { useState, useEffect, useMemo } from "react";
import { offlineCapableFetch } from "../../../utils/sync";
import { Modal } from "../../../components/common/Modal";
import { Button } from "../../../components/common/Button";
import { Avatar } from "../../../components/common/Avatar";
import { useNotification } from "../../../context/NotificationContext";
import { ClassSection } from "../../../../shared/types/class";
import { User } from "../../../../shared/types/auth";
import { AttendanceStatus, ExcuseRequest } from "../../../../shared/types/attendance";
import { ViewExcuseModal } from "./ViewExcuseModal";
import { Skeleton } from "../../../components/common/Skeleton";
import {
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Save,
  Undo2,
  ArrowRight,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Search,
} from "lucide-react";
import { motion, AnimatePresence, useMotionValue, useTransform, PanInfo } from "motion/react";
import { triggerHaptic } from "../../../utils/haptics";
import { useWakeLock } from "../../../hooks/useWakeLock";

interface TakeAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  cls: ClassSection | null;
}

const StudentSwipeCard: React.FC<{
  student: User;
  onSwipe: (status: AttendanceStatus) => void;
  isTop: boolean;
  excuse?: ExcuseRequest;
  onViewExcuse?: (e: ExcuseRequest) => void;
}> = ({ student, onSwipe, isTop, excuse, onViewExcuse }) => {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-10, 10]);

  const presentOpacity = useTransform(x, [20, 100], [0, 1]);
  const absentOpacity = useTransform(x, [-20, -100], [0, 1]);
  const excusedOpacity = useTransform(y, [-20, -100], [0, 1]);
  const lateOpacity = useTransform(y, [20, 100], [0, 1]);

  const handleDragEnd = (_e: any, info: PanInfo) => {
    const threshold = 70;
    const absX = Math.abs(info.offset.x);
    const absY = Math.abs(info.offset.y);

    if (absX > absY && absX > threshold) {
      if (info.offset.x > 0) onSwipe("PRESENT");
      else onSwipe("ABSENT");
    } else if (absY > absX && absY > threshold) {
      if (info.offset.y < 0) onSwipe("EXCUSED");
      else onSwipe("LATE");
    }
  };

  return (
    <motion.div
      key={student.id}
      initial={{ scale: 0.96, opacity: 0, y: 16 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={{ scale: 0.96, opacity: 0 }}
      transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
      drag={isTop ? true : false}
      dragDirectionLock={true}
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      dragElastic={0.7}
      dragTransition={{ bounceStiffness: 400, bounceDamping: 26 }}
      onDragEnd={handleDragEnd}
      tabIndex={isTop ? 0 : -1}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "ArrowRight") onSwipe("PRESENT");
        else if (e.key === "ArrowLeft") onSwipe("ABSENT");
        else if (e.key === "ArrowUp") onSwipe("EXCUSED");
        else if (e.key === "ArrowDown") onSwipe("LATE");
      }}
      style={{ x, y, rotate, touchAction: "none" }}
      className="absolute inset-0 bg-[var(--color-surface-card)] border border-[var(--color-outline)] rounded-[var(--radius-xl)] shadow-[var(--shadow-float)] flex flex-col items-center justify-center p-6 cursor-grab active:cursor-grabbing overflow-hidden"
    >
      {/* Semantic swipe overlays */}
      <motion.div
        style={{
          opacity: presentOpacity,
          backgroundColor: "var(--color-success-tint)",
          borderColor: "var(--color-success-border)",
        }}
        className="absolute inset-0 rounded-[var(--radius-xl)] pointer-events-none flex items-center justify-end p-6 border-2"
      >
        <div className="flex flex-col items-center text-[var(--color-status-present)]">
          <CheckCircle2 className="w-14 h-14" />
          <span className="font-bold text-lg uppercase tracking-wider mt-1.5">Present</span>
        </div>
      </motion.div>
      <motion.div
        style={{
          opacity: absentOpacity,
          backgroundColor: "var(--color-danger-tint)",
          borderColor: "var(--color-danger-border)",
        }}
        className="absolute inset-0 rounded-[var(--radius-xl)] pointer-events-none flex items-center justify-start p-6 border-2"
      >
        <div className="flex flex-col items-center text-[var(--color-status-absent)]">
          <XCircle className="w-14 h-14" />
          <span className="font-bold text-lg uppercase tracking-wider mt-1.5">Absent</span>
        </div>
      </motion.div>
      <motion.div
        style={{
          opacity: excusedOpacity,
          backgroundColor: "var(--color-info-tint)",
          borderColor: "var(--color-info-border)",
        }}
        className="absolute inset-0 rounded-[var(--radius-xl)] pointer-events-none flex items-start justify-center p-6 border-2"
      >
        <div className="flex flex-col items-center text-[var(--color-status-excused)]">
          <AlertTriangle className="w-14 h-14" />
          <span className="font-bold text-lg uppercase tracking-wider mt-1.5">Excused</span>
        </div>
      </motion.div>
      <motion.div
        style={{
          opacity: lateOpacity,
          backgroundColor: "var(--color-warning-tint)",
          borderColor: "var(--color-warning-border)",
        }}
        className="absolute inset-0 rounded-[var(--radius-xl)] pointer-events-none flex items-end justify-center p-6 border-2"
      >
        <div className="flex flex-col items-center text-[var(--color-status-late)]">
          <Clock className="w-14 h-14" />
          <span className="font-bold text-lg uppercase tracking-wider mt-1.5">Late</span>
        </div>
      </motion.div>

      <Avatar name={student.name} size="xl" singleInitial className="mb-5 shadow-[var(--shadow-float)]" />

      <h3 className="text-2xl sm:text-3xl font-bold text-[var(--color-on-surface)] text-center mb-2 flex items-center justify-center gap-2.5 flex-wrap">
        <span>{student.name}</span>
        {student.gender === "MALE" && (
          <span
            className="text-xs font-bold px-2.5 py-0.5 rounded-[var(--radius-pill)] border"
            style={{
              backgroundColor: "var(--color-info-tint)",
              borderColor: "var(--color-info-border)",
              color: "var(--color-status-excused)",
            }}
          >
            M
          </span>
        )}
        {student.gender === "FEMALE" && (
          <span
            className="text-xs font-bold px-2.5 py-0.5 rounded-[var(--radius-pill)] border"
            style={{
              backgroundColor: "var(--color-accent-tint)",
              borderColor: "var(--color-accent-border)",
              color: "var(--color-role-instructor)",
            }}
          >
            F
          </span>
        )}
      </h3>

      {excuse ? (
        <div className="flex flex-col items-center mb-14 gap-2">
          <span
            className="text-xs font-semibold px-3 py-1 rounded-[var(--radius-pill)] border"
            style={{
              backgroundColor: "var(--color-info-tint)",
              borderColor: "var(--color-info-border)",
              color: "var(--color-status-excused)",
            }}
          >
            Excused Request Submitted
          </span>
          <button
            type="button"
            onClick={() => onViewExcuse && onViewExcuse(excuse)}
            className="text-sm text-[var(--color-status-excused)] underline inline-flex items-center min-h-11 px-2 cursor-pointer"
          >
            <FileText className="w-4 h-4 mr-1" /> View Request
          </button>
        </div>
      ) : (
        <div className="mb-20" />
      )}

      {/* Swipe Hints */}
      <div className="absolute bottom-6 inset-x-6 opacity-70 pointer-events-none flex items-center justify-between text-xs font-bold">
        <div className="flex items-center text-[var(--color-status-absent)] gap-1">
          <ArrowLeft className="w-4 h-4" />
          <span>Absent</span>
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center text-[var(--color-status-excused)] gap-1">
            <ArrowUp className="w-4 h-4" />
            <span>Excused</span>
          </div>
          <div className="flex items-center text-[var(--color-status-late)] gap-1">
            <ArrowDown className="w-4 h-4" />
            <span>Late</span>
          </div>
        </div>
        <div className="flex items-center text-[var(--color-status-present)] gap-1">
          <span>Present</span>
          <ArrowRight className="w-4 h-4" />
        </div>
      </div>
    </motion.div>
  );
};

export const TakeAttendanceModal: React.FC<TakeAttendanceModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  cls,
}) => {
  const [excuseRequests, setExcuseRequests] = useState<ExcuseRequest[]>([]);
  const [viewingExcuse, setViewingExcuse] = useState<ExcuseRequest | null>(null);
  useWakeLock(isOpen && cls != null);

  useEffect(() => {
    if (isOpen && cls) {
      fetchExcuses();
    }
  }, [isOpen, cls]);

  const fetchExcuses = async () => {
    if (!cls) return;
    try {
      const res = await offlineCapableFetch(`/api/excuses/class/${cls.id}`);
      if (res.ok) {
        setExcuseRequests(await res.json());
      }
    } catch (e) {
      console.error(e);
    }
  };

  const { showToast } = useNotification();
  const [students, setStudents] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const excuseByStudentId = useMemo(() => {
    const byStudent = new Map<string, ExcuseRequest>();
    for (const excuse of excuseRequests) {
      if (!byStudent.has(excuse.studentId)) byStudent.set(excuse.studentId, excuse);
    }
    return byStudent;
  }, [excuseRequests]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [attendanceState, setAttendanceState] = useState<Record<string, AttendanceStatus>>({});
  const [viewMode, setViewMode] = useState<"SWIPE" | "SUMMARY" | "ADJUST">("ADJUST");
  const [searchQuery, setSearchQuery] = useState("");

  const [subject, setSubject] = useState<string>("");

  useEffect(() => {
    if (isOpen && cls) {
      setSubject(cls.subjects && cls.subjects.length > 0 ? cls.subjects[0] : "General");
      fetchStudents();
      setCurrentIndex(0);
      setAttendanceState({});
      setViewMode("ADJUST");
      setSearchQuery("");
    }
  }, [isOpen, cls]);

  const fetchStudents = async () => {
    try {
      setIsLoading(true);
      const res = await offlineCapableFetch("/api/users");
      if (!res.ok) throw new Error("Failed to fetch students");
      const allUsers: User[] = await res.json();
      const enrolledIds = new Set(cls?.enrolledStudentIds || []);

      const enrolled = allUsers.filter(
        (u) => u.role === "STUDENT" && (cls?.enrolledStudentIds ? enrolledIds.has(u.id) : true),
      );
      setStudents(enrolled);

      const initial: Record<string, AttendanceStatus> = {};
      enrolled.forEach((s) => (initial[s.id] = "PRESENT"));
      setAttendanceState(initial);
    } catch (error) {
      console.error(error);
      showToast("Error loading students", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSwipe = (status: AttendanceStatus) => {
    triggerHaptic(40);
    const student = students[currentIndex];
    setAttendanceState((prev) => ({ ...prev, [student.id]: status }));

    if (currentIndex + 1 >= students.length) {
      setTimeout(() => setViewMode("SUMMARY"), 200);
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handleUndo = () => {
    if (currentIndex > 0) {
      triggerHaptic(30);
      setViewMode("SWIPE");
      setCurrentIndex((prev) => prev - 1);
      showToast("Last mark undone", "info");
    }
  };

  const handleSave = async () => {
    if (!cls) return;
    try {
      setIsSaving(true);
      const sessionRes = await offlineCapableFetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: cls.id,
          subject: subject,
          date: new Date().toISOString().split("T")[0],
          startTime: "08:00 AM",
          endTime: "09:30 AM",
          room: "Main Room",
          status: "ACTIVE",
          allowGeofence: false,
          attendedCount: Object.values(attendanceState).filter(
            (s) => s === "PRESENT" || s === "LATE",
          ).length,
          totalExpectedCount: students.length,
        }),
      });
      if (!sessionRes.ok) throw new Error("Failed to create session");
      const session = await sessionRes.json();

      const promises = students.map((s) =>
        offlineCapableFetch("/api/attendance/manual", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: session.id,
            studentId: s.id,
            status: attendanceState[s.id] || "PRESENT",
            notes: "",
          }),
        }),
      );

      const results = await Promise.all(promises);
      const failed = results.filter((r) => !r.ok);
      if (failed.length > 0) throw new Error(`${failed.length} attendance record(s) could not be saved`);
      const sessionQueued = sessionRes.headers.get("X-Offline-Queued") === "true" || (session as { queued?: boolean }).queued === true;
      if (sessionQueued) {
        showToast(`Attendance saved on this device for ${students.length} students — will sync when reconnected.`, "info");
      } else {
        showToast(`Attendance saved for ${students.length} students!`, "success");
      }
      onSuccess();
    } catch (err) {
      console.error(err);
      showToast("Error saving attendance", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const statusToneMap: Record<
    AttendanceStatus,
    { fg: string; tint: string; border: string }
  > = {
    PRESENT: {
      fg: "var(--color-status-present)",
      tint: "var(--color-success-tint)",
      border: "var(--color-success-border)",
    },
    LATE: {
      fg: "var(--color-status-late)",
      tint: "var(--color-warning-tint)",
      border: "var(--color-warning-border)",
    },
    ABSENT: {
      fg: "var(--color-status-absent)",
      tint: "var(--color-danger-tint)",
      border: "var(--color-danger-border)",
    },
    EXCUSED: {
      fg: "var(--color-status-excused)",
      tint: "var(--color-info-tint)",
      border: "var(--color-info-border)",
    },
  };

  const StatusButton = ({
    studentId,
    status,
    icon: Icon,
    label,
  }: {
    studentId: string;
    status: AttendanceStatus;
    icon: any;
    label: string;
  }) => {
    const isActive = attendanceState[studentId] === status;
    const tone = statusToneMap[status];
    return (
      <button
        type="button"
        aria-pressed={isActive}
        onClick={() => {
          triggerHaptic(30);
          setAttendanceState((prev) => ({ ...prev, [studentId]: status }));
        }}
        className={`press flex flex-col items-center justify-center p-1.5 min-h-11 min-w-11 rounded-[var(--radius-sm)] border transition-colors duration-[var(--motion-fast)] cursor-pointer ${
          isActive
            ? "font-bold"
            : "bg-[var(--color-surface-2)] border-[var(--color-outline-variant)] text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)] hover:bg-[var(--color-surface-3)]"
        }`}
        style={
          isActive
            ? {
                backgroundColor: tone.tint,
                borderColor: tone.border,
                color: tone.fg,
              }
            : undefined
        }
      >
        <Icon className="w-4 h-4 mb-0.5" />
        <span className="text-[0.6875rem] uppercase tracking-wider leading-none">{label}</span>
      </button>
    );
  };

  if (!cls) return null;

  const studentQuery = searchQuery.toLowerCase();
  const visibleStudents = students.filter((s) =>
    s.name.toLowerCase().includes(studentQuery),
  );
  const statusCounts: Record<AttendanceStatus, number> = {
    PRESENT: 0,
    LATE: 0,
    ABSENT: 0,
    EXCUSED: 0,
  };
  for (const status of Object.values(attendanceState)) {
    statusCounts[status]++;
  }



  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Take Attendance: ${cls.sectionName}`}
      maxWidth="2xl"
    >
      <div className="flex flex-col h-[70vh] max-h-[600px] gap-4">
        {/* Top Controls */}
        <div className="shrink-0 flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 rounded-[var(--radius-lg)] glass-card">
          <div className="flex-1 space-y-1">
            <label className="text-label-small font-bold text-[var(--color-text-muted)]">
              Subject Filter
            </label>
            {cls.subjects && cls.subjects.length > 1 ? (
              <select
                aria-label="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="glass-input w-full px-3.5 py-2 text-body-medium"
              >
                {cls.subjects.map((sub, idx) => (
                  <option key={idx} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            ) : (
              <div className="font-semibold text-[var(--color-on-surface)]">{subject}</div>
            )}
          </div>

          {/* Sliding M3 segmented mode toggle */}
          <div className="bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] p-1 rounded-[var(--radius-pill)] w-full md:w-56 shrink-0">
            <div className="relative grid grid-cols-2 items-center">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(30);
                  setViewMode("ADJUST");
                }}
                className={`press relative z-10 min-h-11 px-4 py-1.5 rounded-[var(--radius-pill)] text-sm font-semibold cursor-pointer transition-colors ${
                  viewMode !== "SWIPE"
                    ? "text-[var(--color-on-primary)]"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)]"
                }`}
              >
                {viewMode !== "SWIPE" && (
                  <motion.span
                    layoutId="attendance-mode-pill"
                    aria-hidden="true"
                    transition={{ type: "spring", stiffness: 420, damping: 30 }}
                    className="pointer-events-none absolute inset-0 rounded-[var(--radius-pill)] accent-gradient shadow-[var(--elevation-1)]"
                  />
                )}
                <span className="relative z-10">List</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(30);
                  setViewMode("SWIPE");
                }}
                className={`press relative z-10 min-h-11 px-4 py-1.5 rounded-[var(--radius-pill)] text-sm font-semibold cursor-pointer transition-colors ${
                  viewMode === "SWIPE"
                    ? "text-[var(--color-on-primary)]"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)]"
                }`}
              >
                {viewMode === "SWIPE" && (
                  <motion.span
                    layoutId="attendance-mode-pill"
                    aria-hidden="true"
                    transition={{ type: "spring", stiffness: 420, damping: 30 }}
                    className="pointer-events-none absolute inset-0 rounded-[var(--radius-pill)] accent-gradient shadow-[var(--elevation-1)]"
                  />
                )}
                <span className="relative z-10">Swipe</span>
              </button>
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 min-h-0 relative w-full">
          {isLoading ? (
            <div role="status" aria-label="Loading roster" className="space-y-3 py-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-[var(--radius-md)]" />
              ))}
            </div>
          ) : students.length === 0 ? (
            <div className="text-center py-8 text-[var(--color-text-muted)]">
              No students enrolled in this section.
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {viewMode === "SWIPE" ? (
                <motion.div
                  key="mode-swipe"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                  className="w-full h-full max-w-sm mx-auto relative"
                >
                  <AnimatePresence mode="popLayout">
                    {students[currentIndex] && (
                      <StudentSwipeCard
                        key={students[currentIndex].id}
                        student={students[currentIndex]}
                        onSwipe={handleSwipe}
                        isTop={true}
                        excuse={excuseByStudentId.get(students[currentIndex].id)}
                        onViewExcuse={setViewingExcuse}
                      />
                    )}
                  </AnimatePresence>
                </motion.div>
              ) : viewMode === "ADJUST" ? (
                <motion.div
                  key="mode-adjust"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                  className="w-full h-full space-y-3 overflow-y-auto px-1 pb-1 no-scrollbar absolute inset-0"
                >
                  <div className="sticky top-0 surface-card-2 rounded-[var(--radius-md)] z-10 p-3 flex flex-col gap-2.5 shadow-[var(--elevation-1)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-title-small text-[var(--color-on-surface)]">
                    Attendance List
                  </h3>
                  <div className="flex items-center justify-end gap-3 text-[0.8125rem] tabular-nums flex-wrap">
                    <span className="text-[var(--color-status-present)] font-bold">
                      Present: {statusCounts.PRESENT}
                    </span>
                    <span className="text-[var(--color-status-late)] font-bold">
                      Late: {statusCounts.LATE}
                    </span>
                    <span className="text-[var(--color-status-absent)] font-bold">
                      Absent: {statusCounts.ABSENT}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(30);
                        setAttendanceState((prev) => {
                          const next = { ...prev };
                          students.forEach((student) => {
                            next[student.id] = "PRESENT";
                          });
                          return next;
                        });
                      }}
                      className="press min-h-11 px-3 rounded-[var(--radius-pill)] bg-[var(--color-primary-container)] border border-[var(--color-accent-border)] text-label-small font-semibold text-[var(--color-on-primary-container)] cursor-pointer transition-colors"
                    >
                      Mark all present
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <Search className="h-4 w-4 text-[var(--color-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                  <input
                    id="take-attendance-search"
                    aria-label="Search students"
                    type="text"
                    placeholder="Search students..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="glass-input block w-full pl-10 pr-4 py-2 rounded-[var(--radius-pill)] text-sm sm:text-base"
                  />
                </div>
              </div>

              {visibleStudents.length === 0 ? (
                <div className="text-center py-8 text-[var(--color-text-muted)]">
                  No students found matching "{searchQuery}".
                </div>
              ) : (
                <div className="divide-fade">
                  {visibleStudents.map((student, index) => (
                    <div
                      key={student.id}
                      className="stagger-item flex flex-col sm:flex-row sm:items-center justify-between py-3 min-h-14 gap-3"
                      style={{ "--stagger": Math.min(index, 7) } as React.CSSProperties}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={student.name} size="md" singleInitial />
                        <div className="min-w-0">
                          <div className="font-bold text-[var(--color-on-surface)] flex items-center gap-2 flex-wrap">
                            <span className="truncate">{student.name}</span>
                            {student.gender === "MALE" && (
                              <span
                                className="text-[0.75rem] font-bold px-2 py-0.5 rounded-[var(--radius-pill)] border"
                                style={{
                                  backgroundColor: "var(--color-info-tint)",
                                  borderColor: "var(--color-info-border)",
                                  color: "var(--color-status-excused)",
                                }}
                              >
                                M
                              </span>
                            )}
                            {student.gender === "FEMALE" && (
                              <span
                                className="text-[0.75rem] font-bold px-2 py-0.5 rounded-[var(--radius-pill)] border"
                                style={{
                                  backgroundColor: "var(--color-accent-tint)",
                                  borderColor: "var(--color-accent-border)",
                                  color: "var(--color-role-instructor)",
                                }}
                              >
                                F
                              </span>
                            )}
                          </div>
                          {excuseByStudentId.has(student.id) && (
                            <div className="flex items-center gap-2 mt-1">
                              <span
                                className="text-[0.75rem] font-semibold px-2 py-0.5 rounded-[var(--radius-pill)] border"
                                style={{
                                  backgroundColor: "var(--color-info-tint)",
                                  borderColor: "var(--color-info-border)",
                                  color: "var(--color-status-excused)",
                                }}
                              >
                                Excused
                              </span>
                              <button
                                type="button"
                                onClick={() => setViewingExcuse(excuseByStudentId.get(student.id)!)}
                                className="text-[0.8125rem] text-[var(--color-status-excused)] underline inline-flex items-center min-h-0 cursor-pointer"
                              >
                                <FileText className="w-3 h-3 mr-1" /> View
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5 sm:w-[250px] shrink-0">
                        <StatusButton studentId={student.id} status="PRESENT" label="Present" icon={CheckCircle2} />
                        <StatusButton studentId={student.id} status="LATE" label="Late" icon={Clock} />
                        <StatusButton studentId={student.id} status="ABSENT" label="Absent" icon={XCircle} />
                        <StatusButton studentId={student.id} status="EXCUSED" label="Excused" icon={AlertTriangle} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
                </motion.div>
              ) : (
                <motion.div
                  key="mode-summary"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
                  className="w-full h-full absolute inset-0 flex flex-col overflow-hidden pb-1"
                >
                  <div className="shrink-0 py-2.5 mb-3 relative">
                    <h3 className="font-bold text-xl text-gradient text-center">
                      Attendance Summary
                    </h3>
                    <hr className="divider-fade mt-2" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-h-0 min-w-0 grid grid-cols-2 grid-rows-2 gap-2.5">
                    {([
                      { key: "PRESENT", label: "Present", icon: CheckCircle2, fg: "var(--color-status-present)", bg: "var(--color-success-tint)", border: "var(--color-success-border)" },
                      { key: "ABSENT", label: "Absent", icon: XCircle, fg: "var(--color-status-absent)", bg: "var(--color-danger-tint)", border: "var(--color-danger-border)" },
                      { key: "EXCUSED", label: "Excused", icon: AlertTriangle, fg: "var(--color-status-excused)", bg: "var(--color-info-tint)", border: "var(--color-info-border)" },
                      { key: "LATE", label: "Late", icon: Clock, fg: "var(--color-status-late)", bg: "var(--color-warning-tint)", border: "var(--color-warning-border)" },
                    ] as const).map((quad) => {
                      const Icon = quad.icon;
                      return (
                        <div
                          key={quad.key}
                          className="rounded-[var(--radius-lg)] border flex flex-col overflow-hidden p-3 sm:p-4 surface-card"
                          style={{
                            backgroundColor: quad.bg,
                            borderColor: quad.border,
                            color: quad.fg,
                          }}
                        >
                          <div className="flex items-center gap-2 mb-2 shrink-0">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="font-bold text-[0.8125rem] uppercase tracking-wider truncate">
                              {quad.label}
                            </span>
                            <span className="ml-auto text-2xl font-black tabular-nums">
                              {statusCounts[quad.key]}
                            </span>
                          </div>
                          <div className="flex-1 min-h-0 min-w-0 flex flex-wrap content-start gap-1.5 overflow-hidden">
                            {students
                              .filter((s) => attendanceState[s.id] === quad.key)
                              .map((s) => (
                                <div
                                  key={s.id}
                                  className="text-[0.8125rem] font-semibold px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--color-surface-card)] border border-[var(--color-outline-variant)] text-[var(--color-on-surface)] truncate max-w-full"
                                >
                                  {s.name}
                                </div>
                              ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex flex-wrap justify-between items-center gap-2 rounded-[var(--radius-lg)] glass-card p-3">
          <div className="flex gap-2">
            {viewMode === "SWIPE" && currentIndex > 0 && (
              <Button
                variant="secondary"
                className="rounded-[var(--radius-pill)]"
                onClick={handleUndo}
                icon={<Undo2 className="w-4 h-4" />}
                title="Undo Last Swipe"
              >
                Undo
              </Button>
            )}
          </div>

          <div className="flex gap-2.5 ml-auto">
            <Button
              variant="secondary"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-[var(--radius-pill)]"
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleSave}
              disabled={isSaving || students.length === 0 || (viewMode === "SWIPE" && currentIndex < students.length)}
              icon={<Save className="w-4 h-4" />}
              className="whitespace-nowrap rounded-[var(--radius-pill)]"
            >
              <span className="hidden sm:inline">{isSaving ? "Saving..." : "Save Attendance"}</span>
              <span className="sm:hidden">{isSaving ? "Saving..." : "Save"}</span>
            </Button>
          </div>
        </div>
      </div>

      <ViewExcuseModal
        isOpen={!!viewingExcuse}
        onClose={() => setViewingExcuse(null)}
        excuse={viewingExcuse}
      />
    </Modal>
  );
};
