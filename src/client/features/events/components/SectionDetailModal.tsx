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
 Check,
 CheckCircle2,
 Clock,
 AlertTriangle,
 Download,
 Search,
 Calendar,
 Edit,
 RefreshCw,
 UserCheck,
 Play,
 Square,
 Sparkles,
 Award,
 ChevronRight,
 FileSpreadsheet,
 UserPlus,
} from "lucide-react";
import { AddUserModal } from "../../users/components/AddUserModal";

interface SectionDetailModalProps {
 isOpen: boolean;
 onClose: () => void;
 cls: ClassSection | null;
 onOpenEditSection: (cls: ClassSection) => void; onOpenManualCheckIn?: (session: ClassSession) => void;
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
 onOpenEditSection, onOpenManualCheckIn,
 onSectionUpdated,
}) => {
 const { user } = useAuth();
 const { showToast } = useNotification();

 const canManage = user?.role === "ADMIN" || user?.role === "INSTRUCTOR";

 // Section subjects list
 const [subjects, setSubjects] = useState<string[]>([]);
 const [selectedSubject, setSelectedSubject] = useState<string>("ALL");

 // Adding subject inline
 const [isAddingSubject, setIsAddingSubject] = useState(false);
 const [newSubjectName, setNewSubjectName] = useState("");
 const [isSavingSubject, setIsSavingSubject] = useState(false);

 // Enrolled students details
 const [enrolledStudents, setEnrolledStudents] = useState<User[]>([]);
 const [isLoadingStudents, setIsLoadingStudents] = useState(false);

 // Sessions for this class section
 const [sessions, setSessions] = useState<ClassSession[]>([]);
 const [isLoadingSessions, setIsLoadingSessions] = useState(false);

 // Attendance records for this class section
 const [attendanceRecords, setAttendanceRecords] = useState<
 AttendanceRecord[]
 >([]);
 const [isLoadingAttendance, setIsLoadingAttendance] = useState(false);

 // Active view tab within selected subject
 const [activeTab, setActiveTab] = useState<
 "sessions" | "roster" | "analytics"
 >("sessions");

 // Search filter for student roster
 const [studentSearch, setStudentSearch] = useState("");
 const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);

 // Initial load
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
 setIsLoadingStudents(true);
 setIsLoadingSessions(true);
 setIsLoadingAttendance(true);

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
 } finally {
 setIsLoadingStudents(false);
 setIsLoadingSessions(false);
 setIsLoadingAttendance(false);
 }
 };

 if (!cls) return null;

 const isJuniorHigh = cls.category === "JUNIOR_HIGH";

 // Handle adding a new subject to this class section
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

 // Launch new attendance session for the current subject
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
 showToast(`Live Session launched for ${subjectName}!`, "success"); } catch (err: any) {
 showToast(err.message || "Error launching session", "error");
 }
 };

 // Filter sessions by selected subject
 const filteredSessions =
 selectedSubject === "ALL"
 ? sessions
 : sessions.filter(
 (s) => s.subject?.toLowerCase() === selectedSubject.toLowerCase(),
 );

 // Active session for current subject
 const activeSessionForSubject = filteredSessions.find(
 (s) => s.status === "ACTIVE",
 );

 // Filter attendance records by selected subject
 const filteredAttendance =
 selectedSubject === "ALL"
 ? attendanceRecords
 : attendanceRecords.filter(
 (r) => r.subject?.toLowerCase() === selectedSubject.toLowerCase(),
 );

 // Export CSV for this specific subject/section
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

 // Quick Manual Check-in for a student in selected subject
 const handleQuickManualCheckIn = async (
 student: User,
 status: "PRESENT" | "LATE" | "ABSENT" | "EXCUSED",
 ) => {
 let targetSessionId = activeSessionForSubject?.id;

 if (!targetSessionId) {
 // Create quick completed/active session
 try {
 const subjName =
 selectedSubject === "ALL"
 ? subjects[0] || "General Subject"
 : selectedSubject;
 const res = await offlineCapableFetch("/api/sessions", {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify({
 classId: cls.id,
 classCode: cls.sectionName,
 sectionName: cls.sectionName,
 gradeLevel: cls.gradeLevel,
 category: cls.category,
 subject: subjName,
 title: `Session: ${cls.sectionName} — ${subjName}`,
 date: new Date().toISOString().split("T")[0],
 startTime: "08:00 AM",
 endTime: "09:00 AM",
 status: "ACTIVE",
 }),
 });
 if (res.ok) {
 const newSess = await res.json();
 targetSessionId = newSess.id;
 setSessions((prev) => [newSess, ...prev]);
 }
 } catch (e) {
 console.error(e);
 }
 }

 if (!targetSessionId) {
 showToast("Please launch or select a session first", "error");
 return;
 }

 try {
 const res = await offlineCapableFetch("/api/attendance/manual", {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify({
 sessionId: targetSessionId,
 studentId: student.id,
 status,
 notes: `Quick check-in via Section View (${selectedSubject})`,
 }),
 });

 if (!res.ok) throw new Error("Failed to record attendance");

 const record: AttendanceRecord = await res.json();
 setAttendanceRecords((prev) => [
 record,
 ...prev.filter((r) => r.id !== record.id),
 ]);
 showToast(`Marked ${student.name} as ${status}`, "success");
 } catch (err: any) {
 showToast(err.message || "Error recording check-in", "error");
 }
 };

 // Filtered student roster
 const studentQuery = studentSearch.toLowerCase();
 const filteredStudents = enrolledStudents.filter(
 (s) =>
 s.name.toLowerCase().includes(studentQuery) ||
 s.email.toLowerCase().includes(studentQuery),
 );

 // Suggested subjects not yet added
 const subjectLowerSet = new Set(subjects.map((s) => s.toLowerCase()));
 const suggestedAddList = (
 cls.gradeLevel <= 10 ? COMMON_JHS_SUBJECTS : COMMON_SHS_SUBJECTS
 ).filter((subj) => !subjectLowerSet.has(subj.toLowerCase()));

 return (
 <Modal isOpen={isOpen} onClose={onClose} title="" maxWidth="5xl">
 <div className="space-y-6 pr-1 -mt-2">
 {/* Section Header Card */}
 <div className="relative overflow-hidden rounded-[var(--radius-lg)] bg-[var(--color-surface-variant)] border border-[var(--color-border)] p-6 shadow-expressive-sm">
 <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
 <div className="space-y-2">
 <div className="flex items-center gap-2 flex-wrap">
 <Badge variant={isJuniorHigh ? "success" : "primary"}>
 {isJuniorHigh
 ? `Grade ${cls.gradeLevel} • Junior High`
 : `Grade ${cls.gradeLevel} • Senior High`}
 </Badge>
 {cls.strand && (
 <span className="text-label-small font-bold px-2.5 py-0.5 rounded-full bg-[var(--color-secondary-container)] text-[var(--color-on-secondary-container)]">
 {cls.strand} Strand
 </span>
 )}
 <span className="text-label-small font-medium text-[var(--color-text-muted)] flex items-center gap-1">
 <Users className="w-3.5 h-3.5" />
 {cls.enrolledStudentIds?.length || 0} Students Enrolled
 </span>
 </div>

 <h2 className="text-headline-small font-bold text-[var(--color-on-surface)] flex items-center gap-2">
 {cls.sectionName}
 </h2>

 <div className="flex items-center gap-4 text-body-medium text-[var(--color-text-muted)]">
 <span className="flex items-center gap-1.5">
 <GraduationCap className="w-4 h-4 text-[var(--color-primary)]" />
 Adviser: <strong>{cls.instructorName}</strong>
 </span>
 {cls.description && (
 <span className="hidden sm:inline text-body-small border-l border-[var(--color-border)] pl-4">
 {cls.description}
 </span>
 )}
 </div>
 </div>

 {canManage && (
 <div className="flex items-center gap-2 self-start md:self-center shrink-0">
 <Button
 variant="outline"
 size="sm"
 onClick={() => {
 onClose();
 onOpenEditSection(cls);
 }}
 icon={<Edit className="w-3.5 h-3.5" />}
 className="rounded-full text-[0.8125rem]"
 >
 Edit Section / Roster
 </Button>
 </div>
 )}
 </div>
 </div>

 {/* Subject Selector Bar ("Select Subject to Manage Within") */}
 <div className="space-y-3 glass-card p-4 shadow-[var(--elevation-1)]">
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
 <div>
 <h3 className="text-title-medium font-bold text-[var(--color-on-surface)] flex items-center gap-2">
 <BookOpen className="w-4.5 h-4.5 text-[var(--color-primary)]" />
 Select Subject to Manage Within ({subjects.length})
 </h3>
 <p className="text-body-small text-[var(--color-text-muted)]">
 Choose a subject to manage attendance, review roster
 presence, and generate reports.
 </p>
 </div>

 {canManage && !isAddingSubject && (
 <Button
 variant="outline"
 size="sm"
 onClick={() => setIsAddingSubject(true)}
 icon={<Plus className="w-3.5 h-3.5" />}
 className="rounded-full text-[0.8125rem] shrink-0"
 >
 Add Subject to Section
 </Button>
 )}
 </div>

 {/* Inline Add Subject Form */}
 {isAddingSubject && (
 <div className="p-3 bg-[var(--color-primary-container)] rounded-[var(--radius-md)] border border-[var(--color-primary)] space-y-2 animate-fade-in">
 <div className="flex items-center justify-between">
 <span className="text-label-medium font-semibold text-[var(--color-primary)]">
 Add New Subject to {cls.sectionName}:
 </span>
 <button
 type="button"
 onClick={() => setIsAddingSubject(false)}
 className="p-1 rounded-full hover:bg-[var(--color-surface-2)] text-[var(--color-text-muted)]"
 >
 <X className="w-4 h-4" />
 </button>
 </div>

 <div className="flex gap-2 items-end">
 <label className="flex flex-col gap-1 text-label-small font-semibold text-[var(--color-text-muted)] flex-1">Add subject
 <input
 type="text"
 placeholder="Type subject name..."
 value={newSubjectName}
 onChange={(e) => setNewSubjectName(e.target.value)}
 onKeyDown={(e) => {
 if (e.key === "Enter") handleAddSubjectToSection();
 }}
 className="flex-1 px-3.5 py-2 rounded-[var(--radius-sm)] border border-[var(--glass-border)] bg-[var(--glass-bg)] backdrop-blur-[12px] text-body-medium text-[var(--color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] dark:focus:ring-[var(--color-primary)]"
 /> </label>
 <Button
 size="sm"
 variant="primary"
 isLoading={isSavingSubject}
 onClick={() => handleAddSubjectToSection()}
 className="rounded-[var(--radius-sm)]"
 >
 Save Subject
 </Button>
 </div>

 {/* Quick suggestions */}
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
 className="px-2 py-0.5 rounded-full text-label-small bg-[var(--glass-bg)] backdrop-blur-[12px] border border-[var(--glass-border)] hover:bg-[var(--color-primary-container)] hover:text-[var(--color-primary)] cursor-pointer transition-[transform,opacity]"
 >
 + {s}
 </button>
 ))}
 </div>
 )}
 </div>
 )}

 {/* Subjects Tab Pills */}
 <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 scrollbar-none">
 <button
 type="button"
 onClick={() => setSelectedSubject("ALL")}
 className={`px-4 py-2 rounded-[var(--radius-md)] text-label-medium font-semibold flex items-center gap-1.5 transition-[transform,opacity] whitespace-nowrap cursor-pointer ${
 selectedSubject === "ALL"
 ? "bg-[var(--color-primary)] text-[var(--color-on-primary)] dark:bg-[var(--color-primary)] dark:text-[var(--color-on-primary)] shadow-expressive-sm"
 : "bg-[var(--color-surface-2)] text-[var(--color-text-muted)] dark:bg-[var(--color-surface-2)] dark:text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)] dark:hover:bg-[var(--color-surface-2)]"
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
 className={`px-4 py-2 rounded-[var(--radius-md)] text-label-medium font-semibold flex items-center gap-2 transition-[transform,opacity] whitespace-nowrap cursor-pointer border ${
 isSelected
 ? "bg-[var(--color-primary-container)] text-[var(--color-on-primary-container)] dark:bg-[var(--color-primary-container)] dark:text-[var(--color-on-primary-container)] border-[var(--color-primary)] shadow-[var(--elevation-1)]"
 : "bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-on-surface)] hover:border-[var(--color-primary)] dark:hover:border-[var(--color-primary)]"
 }`}
 >
 <BookOpen
 className={`w-3.5 h-3.5 ${isSelected ? "text-[var(--color-primary)]" : "text-[var(--color-text-muted)]"}`}
 />
 <span>{subj}</span>
 {hasActive && (
 <span
 className="w-2 h-2 rounded-full bg-[var(--color-status-present-accent)] animate-ping"
 title="Active Session Live!"
 />
 )}
 </button>
 );
 })}
 </div>
 </div>

 {/* Selected Subject Context Dashboard */}
 <div className="space-y-4">
 {/* Active Subject Bar & Quick Action Banner */}
 <div className="p-5 rounded-[var(--radius-lg)] bg-[var(--glass-bg)] backdrop-blur-[12px] border border-[var(--glass-border)] space-y-4 shadow-[var(--elevation-1)]">
 <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
 <div>
 <div className="flex items-center gap-2">
 <span className="text-label-small font-bold uppercase tracking-wider text-[var(--color-primary)]">
 Managing Subject:
 </span>
 {activeSessionForSubject && (
 <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-label-small font-bold bg-[var(--color-status-present-bg)] text-[var(--color-status-present)] border border-[var(--color-status-present-accent)]/30">
 <span className="w-2 h-2 rounded-full bg-[var(--color-status-present-accent)] animate-pulse" />
 Live Session Active
 </span>
 )}
 </div>
 <h3 className="text-title-large font-bold text-[var(--color-on-surface)] mt-0.5">
 {selectedSubject === "ALL"
 ? "All Subjects Summary"
 : selectedSubject}
 </h3>
 </div>

 {/* Action Buttons for Selected Subject */}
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
 
 className="rounded-full shadow-expressive-sm"
 >
 Launch{" "}
 {selectedSubject === "ALL" ? "Attendance" : selectedSubject}{" "}
 Session
 </Button>

 <Button
 variant="outline"
 size="sm"
 onClick={handleExportSubjectCSV}
 icon={
 <FileSpreadsheet className="w-4 h-4 text-[var(--color-status-present)]" />
 }
 className="rounded-full"
 >
 Export CSV
 </Button>
 </div>
 )}
 </div>

 {/* Quick KPIs for Subject */}
 <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
 <div className="p-4 rounded-[var(--radius-md)] bg-[var(--glass-bg)] backdrop-blur-[12px] border border-[var(--glass-border)] border-l-4 border-l-[var(--color-primary)] shadow-[var(--card-highlight),var(--elevation-1)]">
 <div className="text-label-small font-semibold text-[var(--color-text-muted)]">
 Sessions Conducted
 </div>
 <div className="text-title-large font-bold text-[var(--color-on-surface)] mt-1">
 {filteredSessions.length}
 </div>
 </div>

 <div className="p-3 rounded-[var(--radius-md)] bg-[var(--color-surface-2)] border border-[var(--color-border)]">
 <div className="text-label-small font-medium text-[var(--color-text-muted)]">
 Total Check-in Logs
 </div>
 <div className="text-title-medium font-bold text-[var(--color-on-surface)] mt-0.5">
 {filteredAttendance.length}
 </div>
 </div>

 <div className="p-3 rounded-[var(--radius-md)] bg-[var(--color-status-present-bg)] border border-[var(--color-status-present-accent)]/25">
 <div className="text-label-small font-medium text-[var(--color-status-present)]">
 Present Rate
 </div>
 <div className="text-title-medium font-bold text-[var(--color-status-present)] mt-0.5">
 {filteredAttendance.length > 0
 ? `${Math.round(
 (filteredAttendance.filter(
 (r) => r.status === "PRESENT",
 ).length /
 filteredAttendance.length) *
 100,
 )}%`
 : "100%"}
 </div>
 </div>

 <div className="p-3 rounded-[var(--radius-md)] bg-[var(--color-status-late-bg)] border border-[var(--color-status-late-accent)]/25">
 <div className="text-label-small font-medium text-[var(--color-status-late)]">
 Late / Absent Logs
 </div>
 <div className="text-title-medium font-bold text-[var(--color-status-late)] mt-0.5">
 {
 filteredAttendance.filter(
 (r) => r.status === "LATE" || r.status === "ABSENT",
 ).length
 }
 </div>
 </div>
 </div>
 </div>

 </div>

 {/* Modal Footer */}
 <div className="pt-4 flex items-center justify-end gap-3 border-t border-[var(--color-border)]">
 <Button variant="outline" onClick={onClose}>
 Close Section View
 </Button>
 </div>
 </div>
 </Modal>
 );
};
