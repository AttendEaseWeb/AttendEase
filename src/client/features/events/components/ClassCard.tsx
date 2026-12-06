import { offlineCapableFetch } from "../../../utils/sync";
import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ClassSection } from "../../../../shared/types/class";
import { Card } from "../../../components/common/Card";
import { Badge } from "../../../components/common/Badge";
import { Button } from "../../../components/common/Button";
import { Avatar } from "../../../components/common/Avatar";
import {
  MoreHorizontal,
  GraduationCap,
  Users,
  Edit,
  Trash2,
  ChevronDown,
  BookOpen,
} from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { MenuSheet, MenuSheetItem } from "../../../components/common/MenuSheet";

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
  const [isMenuOpen, setIsMenuOpen] = useState(false);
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
      className="relative group overflow-hidden flex flex-col justify-between p-0!"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `linear-gradient(135deg, ${
            isJuniorHigh ? "var(--color-success-wash)" : "var(--color-accent-wash)"
          } 0%, transparent 55%)`,
        }}
      />

      <div className="relative p-4 sm:p-5 space-y-4 flex-1">
        {/* Header Badges & Actions */}
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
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
            </div>
            <h3 className="text-title-large font-bold text-[var(--color-on-surface)] mt-1 truncate">
              {cls.sectionName}
            </h3>
          </div>

          {canManage && (onEditClass || onDeleteClass) && (
            <>
              <button
                type="button"
                onClick={() => setIsMenuOpen(true)}
                aria-label="Section actions"
                aria-haspopup="dialog"
                aria-expanded={isMenuOpen}
                className="press min-h-11 min-w-11 inline-flex items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] hover:bg-[var(--color-surface-3)] text-[var(--color-on-surface-variant)] transition-colors cursor-pointer shrink-0"
              >
                <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
              </button>
              <MenuSheet open={isMenuOpen} onClose={() => setIsMenuOpen(false)} title={cls.sectionName}>
                {onEditClass && (
                  <MenuSheetItem
                    icon={<Edit className="w-4 h-4" />}
                    onClick={() => {
                      setIsMenuOpen(false);
                      onEditClass(cls);
                    }}
                  >
                    Edit section
                  </MenuSheetItem>
                )}
                {onDeleteClass && (
                  <MenuSheetItem
                    tone="danger"
                    icon={<Trash2 className="w-4 h-4" />}
                    onClick={() => {
                      setIsMenuOpen(false);
                      onDeleteClass(cls);
                    }}
                  >
                    Delete section
                  </MenuSheetItem>
                )}
              </MenuSheet>
            </>
          )}
        </div>

        {/* Subjects List */}
        <div className="space-y-1.5">
          <div className="text-label-small font-semibold text-[var(--color-text-muted)] flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-[var(--color-primary)]" />
            Subjects ({subjectList.length}):
          </div>
          <div className="flex flex-wrap gap-1.5">
            {subjectList.length > 0 ? (
              subjectList.map((sub, idx) => (
                <span
                  key={`${sub}-${idx}`}
                  className="text-label-small font-medium px-2.5 py-1 rounded-[var(--radius-pill)] bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] text-[var(--color-on-surface)]"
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
        <div className="pt-2.5 relative text-body-small text-[var(--color-text-muted)]">
          <hr className="divider-fade absolute top-0 inset-x-0" aria-hidden="true" />
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
            <span className="truncate">
              Adviser/Instructor: <strong className="text-[var(--color-on-surface)]">{cls.instructorName}</strong>
            </span>
          </div>
        </div>

        {cls.description && (
          <p className="text-body-small text-[var(--color-text-muted)] line-clamp-2">
            {cls.description}
          </p>
        )}

        {/* Student Enrolled Roster Accordion */}
        <div className="pt-2 relative">
          <hr className="divider-fade absolute top-0 inset-x-0" aria-hidden="true" />
          <button
            type="button"
            onClick={loadRoster}
            className="w-full min-h-11 flex items-center justify-between text-label-medium text-[var(--color-on-surface)] hover:text-[var(--color-primary)] py-1 transition-opacity cursor-pointer"
          >
            <span className="flex items-center gap-2 font-semibold">
              <Users className="w-4 h-4 text-[var(--color-primary)]" />
              Enrolled Students ({cls.enrolledStudentIds?.length || 0})
            </span>
            <motion.span
              animate={{ rotate: isRosterOpen ? 180 : 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className="inline-flex shrink-0"
              aria-hidden="true"
            >
              <ChevronDown className="w-4 h-4" />
            </motion.span>
          </button>

          <AnimatePresence initial={false}>
            {isRosterOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
                className="mt-2 p-3 bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] rounded-[var(--radius-md)] space-y-2 text-label-small"
              >
                {isLoadingRoster ? (
                  <p className="text-[var(--color-text-muted)] text-center py-1">
                    Loading roster...
                  </p>
                ) : enrolledStudentNames.length > 0 ? (
                  enrolledStudentNames.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center gap-2.5 text-[var(--color-on-surface)]"
                    >
                      <Avatar name={s.name} size="sm" />
                      <span className="truncate">{s.name}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-[var(--color-text-muted)] italic">
                    No students enrolled yet. Edit class to add students.
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="relative p-4 flex items-center justify-between gap-2">
        <hr className="divider-fade absolute top-0 inset-x-0" aria-hidden="true" />
        {onSelectClass && (
          <Button
            variant="ghost"
            size="sm"
            className="rounded-[var(--radius-pill)] text-[0.8125rem]"
            onClick={() => onSelectClass(cls)}
          >
            View section
          </Button>
        )}

        {canManage && (
          <Button
            variant="primary"
            size={!onSelectClass ? "lg" : "sm"}
            className={`rounded-[var(--radius-pill)] ${
              !onSelectClass ? "w-full font-bold" : "text-[0.8125rem]"
            }`}
            onClick={() => onCreateSession(cls)}
          >
            Launch Attendance
          </Button>
        )}
      </div>
    </Card>
  );
};
