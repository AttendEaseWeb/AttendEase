import { offlineCapableFetch } from "../../../utils/sync";
import React, { useEffect, useMemo, useState, useRef } from "react";
import { motion } from "motion/react";
import { useDebounce } from "../../../hooks/useDebounce";
import {
 ClassSection,
 ClassSession,
 GradeCategory,
 GradeLevel,
} from "../../../../shared/types/class";
import { ClassCard } from "../components/ClassCard";
import { PageHeader } from "../../../components/layout/PageHeader";
import { ClassFormModal } from "../components/ClassFormModal";
import { SectionDetailModal } from "../components/SectionDetailModal";
import { TakeAttendanceModal } from "../components/TakeAttendanceModal";
import { AddUserModal } from "../../users/components/AddUserModal";
import { ManualCheckInModal } from "../../attendance/components/ManualCheckInModal";
import { Button } from "../../../components/common/Button";
import { Card } from "../../../components/common/Card";
import { Badge } from "../../../components/common/Badge";
import { Skeleton } from "../../../components/common/Skeleton";
import { EmptyState } from "../../../components/common/EmptyState";
import { useAuth } from "../../../context/AuthContext";
import { useNotification } from "../../../context/NotificationContext";
import { useSchedule } from "../../../context/ScheduleContext";
import {
 Plus,
 UserPlus,
 GraduationCap,
 
 Search,
 School,
 BookOpen,
 ChevronDown,
 ChevronUp,
 ChevronsUpDown,
 ChevronRight,
 Layers,
 MoreHorizontal,
 Edit,
 Trash2,
 Star,
 SlidersHorizontal,
 X,
} from "lucide-react";

interface ClassesPageProps {}

interface GradeGroup {
 level: GradeLevel;
 title: string;
 category: GradeCategory;
 description: string;
 badgeColor: string;
}

const GRADE_GROUPS: GradeGroup[] = [
 {
 level: 7,
 title: "Grade 7",
 category: "JUNIOR_HIGH",
 description: "Junior High School - Introductory Subjects & Foundations",
 badgeColor: "bg-[var(--color-primary)] text-[var(--color-on-primary)]",
 },
 {
 level: 8,
 title: "Grade 8",
 category: "JUNIOR_HIGH",
 description: "Junior High School - Intermediate Core Curriculum",
 badgeColor: "bg-[var(--color-primary)] text-[var(--color-on-primary)]",
 },
 {
 level: 9,
 title: "Grade 9",
 category: "JUNIOR_HIGH",
 description: "Junior High School - Advanced Core & Science Track",
 badgeColor: "bg-[var(--color-primary)] text-[var(--color-on-primary)]",
 },
 {
 level: 10,
 title: "Grade 10",
 category: "JUNIOR_HIGH",
 description: "Junior High School - Moving Up & Senior High Prep",
 badgeColor: "bg-[var(--color-primary)] text-[var(--color-on-primary)]",
 },
 {
 level: 11,
 title: "Grade 11",
 category: "SENIOR_HIGH",
 description: "Senior High School - STEM, ABM, HUMSS, TVL, GAS Track",
 badgeColor: "bg-[var(--color-primary)] text-[var(--color-on-primary)]",
 },
 {
 level: 12,
 title: "Grade 12",
 category: "SENIOR_HIGH",
 description: "Senior High School - Capstone Research & Graduation Track",
 badgeColor: "bg-[var(--color-primary)] text-[var(--color-on-primary)]",
 },
];

export const ClassesPage: React.FC<ClassesPageProps> = ({}) => {
 const { user } = useAuth();
 const { showToast } = useNotification();
 const { currentActiveEntry } = useSchedule();

 const [classes, setClasses] = useState<ClassSection[]>([]);
 const [sessions, setSessions] = useState<ClassSession[]>([]);
 const [selectedClassToEdit, setSelectedClassToEdit] =
 useState<ClassSection | null>(null);
 const [defaultCreateGrade, setDefaultCreateGrade] = useState<GradeLevel>(7);
 const [isClassModalOpen, setIsClassModalOpen] = useState(false);
 const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);

 // Section Detail View Modal State
 const [selectedSectionForView, setSelectedSectionForView] =
 useState<ClassSection | null>(null);
 const [isSectionDetailOpen, setIsSectionDetailOpen] = useState(false);

 // Attendance Session Modals
 const [isManualModalOpen, setIsManualModalOpen] = useState(false);
 const [attendanceModalClass, setAttendanceModalClass] =
 useState<ClassSection | null>(null);

 // Collapsible Grade Cards State
 const [expandedGrades, setExpandedGrades] = useState<Record<number, boolean>>(
 {
 7: true,
 8: false,
 9: false,
 10: false,
 11: false,
 12: false,
 },
 );

 // Filter States
 const [searchQuery, setSearchQuery] = useState("");
 const searchInputRef = useRef<HTMLInputElement>(null);
 const debouncedSearchQuery = useDebounce(searchQuery, 300);

 useEffect(() => {
 const handleKeyDown = (e: KeyboardEvent) => {
 if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
 e.preventDefault();
 searchInputRef.current?.focus();
 }
 };
 window.addEventListener("keydown", handleKeyDown);
 return () => window.removeEventListener("keydown", handleKeyDown);
 }, []);
 const [categoryFilter, setCategoryFilter] = useState<"ALL" | GradeCategory>(
 "ALL",
 );
 const [selectedGradeFilter, setSelectedGradeFilter] = useState<number>(0); // 0 = all grades
 const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
 useEffect(() => {
 if (!selectedGradeFilter) return;
 document
 .getElementById(`grade-chip-${selectedGradeFilter}`)
 ?.scrollIntoView({ inline: "center", block: "nearest" });
 }, [selectedGradeFilter]);
 const [isLoading, setIsLoading] = useState(true);

 useEffect(() => {
 fetchData();
 }, []);

 const fetchData = async () => {
 setIsLoading(true);
 try {
 const [classesRes, sessionsRes] = await Promise.all([
 offlineCapableFetch("/api/classes"),
 offlineCapableFetch("/api/sessions"),
 ]);
 if (classesRes.ok) {
 const loadedClasses: ClassSection[] = await classesRes.json();
 setClasses(loadedClasses);

 // Auto-expand grade levels that have sections if desired, or keep current state
 const initialExpanded: Record<number, boolean> = {
 7: true,
 8: true,
 9: true,
 10: true,
 11: true,
 12: true,
 };
 GRADE_GROUPS.forEach((g) => {
 const hasSections = loadedClasses.some(
 (c) => Number(c.gradeLevel) === g.level,
 );
 // Expand grade 7 or grades with existing sections
 initialExpanded[g.level] = g.level === 7 || hasSections;
 });
 setExpandedGrades(initialExpanded);
 }
 if (sessionsRes.ok) setSessions(await sessionsRes.json());
 } catch {
 showToast("Error loading class sections", "error");
 } finally {
 setIsLoading(false);
 }
 };

 const toggleGradeExpand = (gradeLevel: number) => {
 setExpandedGrades((prev) => ({
 ...prev,
 [gradeLevel]: !prev[gradeLevel],
 }));
 };

 const expandAllGrades = () => {
 const allExpanded: Record<number, boolean> = {};
 GRADE_GROUPS.forEach((g) => {
 allExpanded[g.level] = true;
 });
 setExpandedGrades(allExpanded);
 };

 const collapseAllGrades = () => {
 const allCollapsed: Record<number, boolean> = {};
 GRADE_GROUPS.forEach((g) => {
 allCollapsed[g.level] = false;
 });
 setExpandedGrades(allCollapsed);
 };

 const handleCreateQuickSession = (cls: ClassSection) => {
 setAttendanceModalClass(cls);
 };

 const handleDeleteClass = async (cls: ClassSection) => {
 if (
 !window.confirm(
 `Are you sure you want to delete class section "${cls.sectionName}"?`,
 )
 )
 return;

 try {
 const res = await offlineCapableFetch(`/api/classes/${cls.id}`, {
 method: "DELETE",
 });
 if (res.ok) {
 showToast(`Deleted class section ${cls.sectionName}`, "info");
 fetchData();
 } else {
 const data = await res.json().catch(() => ({}));
 showToast(data.error || "Failed to delete class section", "error");
 }
 } catch {
 showToast("Error deleting class section", "error");
 }
 };

 const handleOpenEdit = (cls: ClassSection) => {
 setSelectedClassToEdit(cls);
 setDefaultCreateGrade(cls.gradeLevel);
 setIsClassModalOpen(true);
 };

 const handleViewSection = (cls: ClassSection) => {
 setSelectedSectionForView(cls);
 setIsSectionDetailOpen(true);
 };

 
 const handleOpenManualFromSection = (_session: ClassSession) => {
 setIsManualModalOpen(true);
 };

 const handleOpenCreateForGrade = (grade: GradeLevel) => {
 setSelectedClassToEdit(null);
 setDefaultCreateGrade(grade);
 // Auto-expand the target grade level card when creating a section for it
 setExpandedGrades((prev) => ({ ...prev, [grade]: true }));
 setIsClassModalOpen(true);
 };

 const isAdmin = user?.role === "ADMIN";
 const isInstructor = user?.role === "INSTRUCTOR";
 const canManage = isInstructor || isAdmin;

 // One pass over classes: per-grade lists (search-filtered), per-grade counts,
 // category totals and enrolled total, instead of repeated filters per render.
 const searchQueryLower = searchQuery.toLowerCase();
 const classesByGrade = useMemo(() => {
 const byGrade = new Map<GradeLevel, ClassSection[]>();
 for (const cls of classes) {
 if (searchQueryLower) {
 const query = searchQueryLower;
 const matchSubjects =
 cls.subjects?.some((s) => s.toLowerCase().includes(query)) ||
 cls.subject?.toLowerCase().includes(query);
 const matches =
 cls.sectionName.toLowerCase().includes(query) ||
 matchSubjects ||
 cls.instructorName.toLowerCase().includes(query) ||
 (cls.strand && cls.strand.toLowerCase().includes(query));
 if (!matches) continue;
 }
 const level = Number(cls.gradeLevel) as GradeLevel;
 const list = byGrade.get(level);
 if (list) list.push(cls);
 else byGrade.set(level, [cls]);
 }
 return byGrade;
 }, [classes, searchQueryLower]);

 const classCounts = useMemo(() => {
 let junior = 0;
 let senior = 0;
 let enrolledTotal = 0;
 const perGrade = new Map<GradeLevel, number>();
 for (const cls of classes) {
 if (cls.category === "JUNIOR_HIGH") junior++;
 else if (cls.category === "SENIOR_HIGH") senior++;
 enrolledTotal += cls.enrolledStudentIds?.length || 0;
 const level = Number(cls.gradeLevel) as GradeLevel;
 perGrade.set(level, (perGrade.get(level) || 0) + 1);
 }
 return { junior, senior, enrolledTotal, perGrade };
 }, [classes]);

 // Determine active grade groups to render based on filters and user role
 const activeGradeGroups = GRADE_GROUPS.filter((g) => {
 if (categoryFilter !== "ALL" && g.category !== categoryFilter) return false;
 if (selectedGradeFilter > 0 && g.level !== selectedGradeFilter)
 return false;

 // Administrators see ALL 6 grade level cards for complete system overview
 if (isAdmin) return true;

 // Instructors & Students: Collapsible grade level cards are HIDDEN until a class is created for that grade level
 return (classCounts.perGrade.get(g.level) || 0) > 0;
 });

 const activeSection = currentActiveEntry
 ? classes.find((c) => c.id === currentActiveEntry.sectionId)
 : null;

 const formatTime12h = (time24: string) => {
 if (!time24) return "";
 const [hours, minutes] = time24.split(":");
 const h = parseInt(hours, 10);
 const ampm = h >= 12 ? "PM" : "AM";
 const h12 = h % 12 || 12;
 return `${h12}:${minutes} ${ampm}`;
 };

 const applyCategory = (id: "ALL" | GradeCategory) => {
 setCategoryFilter(id);
 setSelectedGradeFilter(0);
 };
 const categoryTabs = (
 <>
 {([
 { id: "ALL", label: `All (${classes.length})` },
 { id: "JUNIOR_HIGH", label: "Junior High" },
 { id: "SENIOR_HIGH", label: "Senior High" },
 ] as const).map((option) => {
 const isSelected = categoryFilter === option.id && selectedGradeFilter === 0;
 return (
 <button
 key={option.id}
 onClick={() => applyCategory(option.id)}
 className={`px-4 py-2 min-h-11 rounded-full text-label-large font-medium transition-all shrink-0 ${
 isSelected
 ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
 : "bg-[var(--color-surface-2)] text-[var(--color-on-surface-variant)] hover:brightness-95"
 }`}
 >
 {option.label}
 </button>
 );
 })}
 </>
 );

 const expandableLevels = activeGradeGroups
 .filter((g) => (classesByGrade.get(g.level) || []).length > 0)
 .map((g) => g.level);
 const allGradesExpanded =
 expandableLevels.length > 0 && expandableLevels.every((level) => expandedGrades[level]);

 return (
 <motion.div className="space-y-8" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
 {/* Page title row */}
      <PageHeader
        title="Classes"
        description="Sections, subjects and student rosters."
        action={
          canManage ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleOpenCreateForGrade(defaultCreateGrade)}
              icon={<Plus className="w-4 h-4" />}
              className="rounded-full"
            >
              Add
            </Button>
          ) : undefined
        }
        menu={
          canManage
            ? [{ label: "Add student", icon: <UserPlus className="w-4 h-4" aria-hidden="true" />, onClick: () => setIsAddStudentOpen(true) }]
            : undefined
        }
      />

      {activeSection && currentActiveEntry && (
 <div className="mb-8">
 <h3 className="text-title-medium font-bold text-m3-sys-light-on-surface dark:text-m3-sys-dark-on-surface mb-3 flex items-center gap-2">
 <Star className="w-5 h-5 text-[var(--color-status-late)] fill-[var(--color-status-late-accent)]/20" />
 Ongoing Class Right Now
 </h3>
 <div className="ring-2 ring-[var(--color-status-late-accent)]/50 rounded-3xl relative overflow-hidden bg-[var(--color-status-late-bg)]/60">
 <div className="absolute top-0 right-0 px-3 py-1 bg-[var(--color-status-late-bg)] text-[var(--color-status-late)] border border-[var(--color-status-late)]/30 font-bold text-label-small rounded-bl-xl shadow-sm z-10">
 {currentActiveEntry.subject} (
 {formatTime12h(currentActiveEntry.startTime)} -{" "}
 {formatTime12h(currentActiveEntry.endTime)})
 </div>
 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-0">
 <div className="md:col-span-1 lg:col-span-1 p-3">
 <ClassCard
 cls={activeSection}
 onCreateSession={handleCreateQuickSession}
 />
 </div>
 </div>
 </div>
 </div>
 )}

 {/* Compact stats: max 2 tiles, skeleton while loading, one line when empty */}
      {isLoading ? (
        <div role="status" aria-label="Loading class stats" className="grid grid-cols-2 gap-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : classes.length === 0 ? (
        <p className="text-[0.875rem] text-[var(--color-text-muted)]">No sections yet</p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] border-l-4 border-l-[var(--color-primary)] shadow-[var(--card-highlight),var(--elevation-1)]">
            <div className="text-[0.8125rem] font-semibold text-[var(--color-text-muted)]">Sections</div>
            <div className="text-[1.25rem] leading-7 font-bold text-[var(--color-on-surface)] mt-1">{classes.length}</div>
          </div>
          <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] border-l-4 border-l-[var(--color-status-present-accent)] shadow-[var(--card-highlight),var(--elevation-1)]">
            <div className="text-[0.8125rem] font-semibold text-[var(--color-text-muted)]">Enrolled students</div>
            <div className="text-[1.25rem] leading-7 font-bold text-[var(--color-on-surface)] mt-1">{classCounts.enrolledTotal}</div>
          </div>
        </div>
      )}

      {/* Grade Category & Level Filtering Navigation */}
 <div className="space-y-4">
 {/* Top Category Tabs & Search Bar */}
 <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
 <div className="hidden sm:flex items-center gap-2">
 {categoryTabs}
 </div>

 {/* Search Input */}
 <div className="flex items-end gap-2 flex-1 sm:max-w-xs">
 <div className="relative flex-1 min-w-0">
 <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-m3-sys-light-on-surface-variant" />
 <input
 id="classes-search"
 aria-label="Search classes"
ref={searchInputRef}
 type="text"
 placeholder="Search sections or subjects"
 value={searchQuery}
 onChange={(e) => setSearchQuery(e.target.value)}
 className="w-full min-h-12 pl-9 pr-3 py-2 text-body-medium bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-full text-[var(--color-on-surface)] placeholder-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
 />
 </div>
 <button
 type="button"
 onClick={() => setIsFilterSheetOpen(true)}
 aria-label="Open filters"
 aria-expanded={isFilterSheetOpen}
 className="sm:hidden min-h-12 min-w-12 inline-flex items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-on-surface)] shrink-0"
 >
 <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
 </button>
 </div>
 </div>

 {isFilterSheetOpen && (
 <div className="sm:hidden fixed inset-0 z-50 flex items-end" role="dialog" aria-modal="true" aria-label="Filter classes">
 <div className="absolute inset-0 bg-[#0e1116]/50" onClick={() => setIsFilterSheetOpen(false)} aria-hidden="true" />
 <div className="relative w-full rounded-t-[var(--radius-lg)] border-t border-[var(--color-border)] bg-[var(--color-surface)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3">
 <div className="flex items-center justify-between">
 <h2 className="text-[1rem] font-bold text-[var(--color-on-surface)]">Filter classes</h2>
 <button type="button" onClick={() => setIsFilterSheetOpen(false)} className="min-h-11 min-w-11 rounded-full text-[var(--color-text-muted)]" aria-label="Close filters">
 <X className="w-5 h-5 mx-auto" aria-hidden="true" />
 </button>
 </div>
 <div className="flex flex-wrap gap-2">{categoryTabs}</div>
 <button type="button" onClick={() => setIsFilterSheetOpen(false)} className="w-full min-h-12 rounded-2xl gradient-primary text-[var(--color-on-primary)] font-semibold active:scale-[0.98] transition-transform">
 Show results
 </button>
 </div>
 </div>
 )}

 {/* Grade Level Quick Chip Selector Row & Global Collapse/Expand Controls */}
 <div className="pt-3 border-t border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
 <div className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1 [mask-image:linear-gradient(to_right,black_calc(100%-16px),transparent)]">
 <span className="text-label-small uppercase tracking-wider text-m3-sys-light-on-surface-variant font-semibold mr-1 shrink-0">
 Grade Chips:
 </span>
 {GRADE_GROUPS.map((g) => {
 const count = classCounts.perGrade.get(g.level) || 0;
 const isSelected = selectedGradeFilter === g.level;
 return (
 <button
 key={g.level}
 id={`grade-chip-${g.level}`}
 onClick={() => {
 if (isSelected) {
 setSelectedGradeFilter(0);
 } else {
 setSelectedGradeFilter(g.level);
 setCategoryFilter("ALL");
 setExpandedGrades((prev) => ({
 ...prev,
 [g.level]: true,
 }));
 }
 }}
 className={`snap-start shrink-0 px-3 py-2 min-h-11 rounded-full text-label-medium font-medium transition-all flex items-center gap-1.5 border ${
 isSelected
 ? "bg-m3-sys-light-primary dark:bg-m3-sys-dark-primary text-m3-sys-light-on-primary dark:text-m3-sys-dark-on-primary border-transparent shadow-sm"
 : "bg-m3-sys-light-surface dark:bg-m3-sys-dark-surface border-m3-sys-light-outline-variant/40 hover:bg-m3-sys-light-surface-variant/40 text-m3-sys-light-on-surface dark:text-m3-sys-dark-on-surface"
 }`}
 >
 <span>{g.title}</span>
 <span
 className={`px-1.5 py-0.2 rounded-full text-[0.8125rem] font-bold ${isSelected ? "bg-[var(--color-surface)]/30 text-[var(--color-on-primary)]" : "bg-m3-sys-light-surface-variant text-m3-sys-light-on-surface-variant"}`}
 >
 {count}
 </span>
 </button>
 );
 })}
 </div>

 <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto pt-1 sm:pt-0">
 <button
 onClick={allGradesExpanded ? collapseAllGrades : expandAllGrades}
 className="min-h-11 px-3 rounded-full text-[0.8125rem] font-semibold text-[var(--color-primary)] hover:bg-[var(--color-primary-container)]"
 >
 {allGradesExpanded ? "Collapse all" : "Expand all"}
 </button>
 </div>
 </div>
 </div>

 {/* Main Grouped Grade Level Collapsible Cards */}
 {isLoading ? (
 <div role="status" aria-label="Loading class sections" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
 {Array.from({ length: 6 }).map((_, i) => (
 <div key={i} className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
 <Skeleton className="h-4 w-1/2" />
 <Skeleton className="h-6 w-3/4" />
 <Skeleton className="h-4 w-1/3" />
 <Skeleton className="h-11 w-full" />
 </div>
 ))}
 </div>
 ) : activeGradeGroups.length === 0 ? (
        <EmptyState
          title="No sections yet"
          description={canManage ? "Create a section to start tracking attendance." : "No class sections are available for this view."}
          action={
            canManage ? (
              <Button variant="primary" size="sm" onClick={() => handleOpenCreateForGrade(defaultCreateGrade)} icon={<Plus className="w-4 h-4" />} className="rounded-full">
                Create section
              </Button>
            ) : undefined
          }
        />
      ) : (
 <div className="space-y-4">
 {activeGradeGroups.map((group) => {
 const gradeClasses = classesByGrade.get(group.level) || [];
 const isExpanded = searchQuery ? true : !!expandedGrades[group.level];
 const hasClasses = gradeClasses.length > 0;

 return (
 <div key={group.level} className="border-b border-[var(--color-border)] last:border-b-0">
 <button
 type="button"
 onClick={() => hasClasses && toggleGradeExpand(group.level)}
 aria-expanded={hasClasses ? isExpanded : undefined}
 disabled={!hasClasses}
 className="w-full min-h-12 px-1 flex items-center justify-between gap-3 text-left disabled:cursor-default"
 >
 <span className="flex items-center gap-2 min-w-0">
 <span className="font-semibold text-[0.875rem] text-[var(--color-on-surface)] truncate">{group.title}</span>
 <span className="text-[0.8125rem] text-[var(--color-text-muted)] shrink-0">
 {gradeClasses.length} {gradeClasses.length === 1 ? "section" : "sections"}
 </span>
 </span>
 {hasClasses &&
 (isExpanded ? (
 <ChevronUp className="w-5 h-5 text-[var(--color-primary)] shrink-0" aria-hidden="true" />
 ) : (
 <ChevronDown className="w-5 h-5 text-[var(--color-text-muted)] shrink-0" aria-hidden="true" />
 ))}
 </button>

 {hasClasses && isExpanded && (
 <ul className="pb-2">
 {gradeClasses.map((cls) => {
 const subjects = (cls.subjects?.length ? cls.subjects : cls.subject ? [cls.subject] : [])
 .slice(0, 2)
 .join(", ");
 return (
 <li
 key={cls.id}
 className="py-3 border-b border-[var(--color-border)] last:border-b-0 space-y-2"
 >
 <div className="flex items-start justify-between gap-3">
 <button
 type="button"
 onClick={() => handleViewSection(cls)}
 className="min-w-0 flex-1 text-left"
 >
 <span className="block font-semibold text-[0.875rem] text-[var(--color-on-surface)] truncate">
 {cls.sectionName}
 </span>
 <span className="block text-[0.8125rem] text-[var(--color-text-muted)] truncate mt-0.5">
 {subjects || "No subjects"} · {cls.enrolledStudentIds?.length || 0} students
 </span>
 </button>
 <ChevronRight className="w-4 h-4 shrink-0 text-[var(--color-text-muted)] mt-1" aria-hidden="true" />
 </div>

 <div className="flex items-center gap-2">
 <Button
 variant="ghost"
 size="sm"
 onClick={() => handleViewSection(cls)}
 >
 View section
 </Button>
 <Button
 variant="primary"
 size="sm"
 className="rounded-full"
 onClick={() => handleCreateQuickSession(cls)}
 >
 Launch attendance
 </Button>
 {canManage && (
 <details className="relative ml-auto">
 <summary
 aria-label={`Actions for ${cls.sectionName}`}
 className="list-none min-h-11 min-w-11 inline-flex items-center justify-center rounded-full text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-2)] cursor-pointer [&::-webkit-details-marker]:hidden"
 >
 <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
 </summary>
 <div className="absolute right-0 z-20 mt-1 w-44 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-[var(--card-highlight),var(--elevation-3)]">
 <button
 type="button"
 onClick={() => handleOpenEdit(cls)}
 className="w-full flex items-center gap-2 min-h-11 px-3 rounded-lg text-[0.8125rem] font-medium text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)] text-left"
 >
 <Edit className="w-4 h-4" aria-hidden="true" /> Edit section
 </button>
 <button
 type="button"
 onClick={() => handleDeleteClass(cls)}
 className="w-full flex items-center gap-2 min-h-11 px-3 rounded-lg text-[0.8125rem] font-medium text-[var(--color-status-absent)] hover:bg-[var(--color-status-absent-bg)] text-left"
 >
 <Trash2 className="w-4 h-4" aria-hidden="true" /> Delete section
 </button>
 </div>
 </details>
 )}
 </div>
 </li>
 );
 })}
 </ul>
 )}
 </div>
 );
})}
 </div>
 )}

 {/* Class Section Create/Edit Modal */}
 <ClassFormModal
 isOpen={isClassModalOpen}
 onClose={() => {
 setIsClassModalOpen(false);
 setSelectedClassToEdit(null);
 }}
 onSuccess={fetchData}
 initialClass={selectedClassToEdit}
 defaultGradeLevel={defaultCreateGrade}
 currentUserRole={user?.role}
 currentUserId={user?.id}
 currentUserName={user?.name}
 />

 {/* Section Detail & Subject Management Screen/Modal */}
 <SectionDetailModal
 isOpen={isSectionDetailOpen}
 onClose={() => {
 setIsSectionDetailOpen(false);
 setSelectedSectionForView(null);
 }}
 cls={selectedSectionForView}
 onOpenEditSection={(clsToEdit) => {
 setIsSectionDetailOpen(false);
 handleOpenEdit(clsToEdit);
 }} onOpenManualCheckIn={handleOpenManualFromSection}
 onSectionUpdated={fetchData}
 />

 

 {/* Manual Check-in Modal */}
 <ManualCheckInModal
 isOpen={isManualModalOpen}
 onClose={() => {
 setIsManualModalOpen(false);
 }}
 onSuccess={fetchData}
 />

 {/* Add Student / Account Modal */}
 <AddUserModal
 isOpen={isAddStudentOpen}
 onClose={() => setIsAddStudentOpen(false)}
 onUserAdded={fetchData}
 defaultRole="STUDENT"
 />

 {/* Take Attendance Modal */}
 <TakeAttendanceModal
 isOpen={!!attendanceModalClass}
 onClose={() => setAttendanceModalClass(null)}
 onSuccess={() => {
 fetchData();
 setAttendanceModalClass(null);
 }}
 cls={attendanceModalClass}
 />
 </motion.div>
 );
};
