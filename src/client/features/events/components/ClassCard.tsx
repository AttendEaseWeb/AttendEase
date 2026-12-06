import { offlineCapableFetch } from "../../../utils/sync";
import React, { useState } from "react";
import { ClassSection } from "../../../../shared/types/class";
import { Card } from "../../../components/common/Card";
import { Badge } from "../../../components/common/Badge";
import { Button } from "../../../components/common/Button";
import {
 MoreHorizontal,
 GraduationCap,
 Users,
 
 Edit,
 Trash2,
 ChevronDown,
 ChevronUp,
 UserCheck,
 BookOpen,
} from "lucide-react";
import { useAuth } from "../../../context/AuthContext";

interface ClassCardProps {
 cls: ClassSection;
 onSelectClass?: (cls: ClassSection) => void;
 onCreateSession: (cls: ClassSection) => void;
 onEditClass?: (cls: ClassSection) => void;
 onDeleteClass?: (cls: ClassSection) => void;
}

export const ClassCard: React.FC<ClassCardProps> = ({
 cls,
 onSelectClass,
 onCreateSession,
 onEditClass,
 onDeleteClass,
}) => {
 const { user } = useAuth();
 const [isRosterOpen, setIsRosterOpen] = useState(false);
 const [enrolledStudentNames, setEnrolledStudentNames] = useState<
 { id: string; name: string }[]
 >([]);
 const [isLoadingRoster, setIsLoadingRoster] = useState(false);

 const isJuniorHigh = cls.category === "JUNIOR_HIGH";
 const canManage = user?.role === "ADMIN" || user?.role === "INSTRUCTOR";

 const subjectList =
 cls.subjects && cls.subjects.length > 0
 ? cls.subjects
 : cls.subject
 ? [cls.subject]
 : [];

 const loadRoster = async () => {
 if (
 !isRosterOpen &&
 enrolledStudentNames.length === 0 &&
 cls.enrolledStudentIds?.length > 0
 ) {
 setIsLoadingRoster(true);
 try {
 const res = await offlineCapableFetch("/api/users");
 if (res.ok) {
 const allUsers = await res.json();
 const students = allUsers.filter((u: any) =>
 cls.enrolledStudentIds.includes(u.id),
 );
 setEnrolledStudentNames(students);
 }
 } catch (err) {
 console.error(err);
 } finally {
 setIsLoadingRoster(false);
 }
 }
 setIsRosterOpen(!isRosterOpen);
 };

 return (
 <Card
 variant="filled"
 hoverable
 className="relative group overflow-hidden flex flex-col justify-between border border-[var(--color-border)] shadow-expressive-sm"
 >
 {/* Top Banner Accent */}
 <div
 className={`h-2.5 w-full ${isJuniorHigh ? "bg-[var(--color-status-present-accent)]" : "bg-[var(--color-primary)]"}`}
 />

 <div className="p-5 space-y-4 flex-1">
 {/* Header Badges & Actions */}
 <div className="flex items-start justify-between gap-2">
 <div className="space-y-1">
 <div className="flex items-center gap-2 flex-wrap">
 <Badge variant={isJuniorHigh ? "success" : "primary"}>
 {isJuniorHigh
 ? `Grade ${cls.gradeLevel} • Junior High`
 : `Grade ${cls.gradeLevel} • Senior High`}
 </Badge>
 {cls.strand && (
 <span className="text-label-small font-bold px-2 py-0.5 rounded-md bg-[var(--color-secondary-container)] text-[var(--color-on-secondary-container)]">
 {cls.strand} Strand
 </span>
 )}
 </div>
 <h3 className="text-title-large font-bold text-[var(--color-on-surface)] mt-1">
 {cls.sectionName}
 </h3>
 </div>

 {canManage && (onEditClass || onDeleteClass) && (
 <details className="relative shrink-0">
 <summary
 aria-label="Section actions"
 className="list-none min-h-11 min-w-11 inline-flex items-center justify-center rounded-full text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-2)] cursor-pointer [&::-webkit-details-marker]:hidden"
 >
 <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
 </summary>
 <div className="absolute right-0 z-20 mt-1 w-44 rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg)] backdrop-blur-[12px] p-1.5 shadow-[var(--card-highlight),var(--elevation-3)]">
 {onEditClass && (
 <button
 type="button"
 onClick={() => onEditClass(cls)}
 className="w-full flex items-center gap-2 min-h-11 px-3 rounded-lg text-[0.8125rem] font-medium text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)] text-left"
 >
 <Edit className="w-4 h-4" aria-hidden="true" /> Edit section
 </button>
 )}
 {onDeleteClass && (
 <button
 type="button"
 onClick={() => onDeleteClass(cls)}
 className="w-full flex items-center gap-2 min-h-11 px-3 rounded-lg text-[0.8125rem] font-medium text-[var(--color-status-absent)] hover:bg-[var(--color-status-absent-bg)] text-left"
 >
 <Trash2 className="w-4 h-4" aria-hidden="true" /> Delete section
 </button>
 )}
 </div>
 </details>
 )}
 </div>

 {/* Subjects List Under Section */}
 <div className="space-y-1.5 pt-1">
 <div className="text-label-small font-semibold text-[var(--color-text-muted)] flex items-center gap-1.5">
 <BookOpen className="w-3.5 h-3.5 text-[var(--color-primary)]" />
 Subjects ({subjectList.length}):
 </div>
 <div className="flex flex-wrap gap-1.5">
 {subjectList.length > 0 ? (
 subjectList.map((sub, idx) => (
 <span
 key={`${sub}-${idx}`}
 className="text-label-small font-medium px-2.5 py-1 rounded-full bg-[var(--color-surface-2)] text-[var(--color-on-surface)] border border-[var(--color-border)]"
 >
 {sub}
 </span>
 ))
 ) : (
 <span className="text-label-small italic text-[var(--color-text-muted)]">
 No subjects assigned
 </span>
 )}
 </div>
 </div>

 {/* Instructor Details */}
 <div className="space-y-2 text-body-small text-[var(--color-text-muted)] pt-2 border-t border-[var(--color-border)]">
 <div className="flex items-center gap-2">
 <GraduationCap className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
 <span className="truncate">
 Adviser/Instructor: <strong>{cls.instructorName}</strong>
 </span>
 </div>
 </div>

 {/* Description if present */}
 {cls.description && (
 <p className="text-body-small text-[var(--color-text-muted)] line-clamp-2">
 {cls.description}
 </p>
 )}

 {/* Student Enrolled Roster Accordion */}
 <div className="pt-2 border-t border-[var(--color-border)]">
 <button
 type="button"
 onClick={loadRoster}
 className="w-full flex items-center justify-between text-label-medium text-[var(--color-on-surface)] hover:text-[var(--color-primary)] py-1 transition-colors cursor-pointer"
 >
 <span className="flex items-center gap-2 font-semibold">
 <Users className="w-4 h-4 text-[var(--color-primary)]" />
 Enrolled Students ({cls.enrolledStudentIds?.length || 0})
 </span>
 {isRosterOpen ? (
 <ChevronUp className="w-4 h-4" />
 ) : (
 <ChevronDown className="w-4 h-4" />
 )}
 </button>

 <div
 className={`grid transition-all duration-200 ease-out transform-gpu ${
 isRosterOpen
 ? "grid-rows-[1fr] opacity-100 mt-2"
 : "grid-rows-[0fr] opacity-0 mt-0"
 }`}
 >
 <div className="overflow-hidden">
 <div className="p-3 bg-[var(--color-surface-2)] rounded-[var(--radius-sm)] space-y-1.5 text-label-small">
 {isLoadingRoster ? (
 <p className="text-[var(--color-text-muted)] text-center py-1">
 Loading roster...
 </p>
 ) : enrolledStudentNames.length > 0 ? (
 enrolledStudentNames.map((s) => (
 <div
 key={s.id}
 className="flex items-center gap-2 text-[var(--color-on-surface)]"
 >
 <UserCheck className="w-3.5 h-3.5 text-[var(--color-status-present)]" />
 <span>{s.name}</span>
 </div>
 ))
 ) : (
 <p className="text-[var(--color-text-muted)] italic">
 No students enrolled yet. Edit class to add students.
 </p>
 )}
 </div>
 </div>
 </div>
 </div>
 </div>

 {/* Footer Actions */}
 <div className="p-4 bg-[var(--color-surface-2)] border-t border-[var(--color-border)] flex items-center justify-between gap-2">
 {onSelectClass && (
 <Button
 variant="ghost"
 size="sm"
 className="rounded-full text-[0.8125rem]"
 onClick={() => onSelectClass(cls)}
 >
 View section
 </Button>
 )}

 {canManage && (
 <Button
 variant="primary"
 size={!onSelectClass ? "lg" : "sm"}
 className={`rounded-full shadow-expressive-sm ${!onSelectClass ? "w-full py-4 text-base font-bold" : "text-[0.8125rem]"}`}
 onClick={() => onCreateSession(cls)}
 
 >
 Launch Attendance
 </Button>
 )}
 </div>
 </Card>
 );
};
