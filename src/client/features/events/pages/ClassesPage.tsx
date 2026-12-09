import { offlineCapableFetch } from "../../../utils/sync";
import React, { useEffect, useMemo, useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useDebounce } from "../../../hooks/useDebounce";
import {
  ClassSection,
  ClassSession,
  GradeCategory,
  GradeLevel,
} from "../../../../shared/types/class";
import { ClassCard } from "../components/ClassCard";
import { PageHeader } from "../../../components/layout/PageHeader";
import { MenuSheet, MenuSheetItem } from "../../../components/common/MenuSheet";
import { StatCard } from "../../../components/common/StatCard";
import { ClassFormModal } from "../components/ClassFormModal";
import { SectionDetailModal } from "../components/SectionDetailModal";
import { TakeAttendanceModal } from "../components/TakeAttendanceModal";
import { AddUserModal } from "../../users/components/AddUserModal";
import { ManualCheckInModal } from "../../attendance/components/ManualCheckInModal";
import { Button } from "../../../components/common/Button";
import { Skeleton, StatCardSkeleton } from "../../../components/common/Skeleton";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import {
  fetchJsonWithTimeout,
  getEmptyStateCopy,
  getNoResultsCopy,
  resolveCollectionViewState,
} from "../../../utils/viewState";
import { useAuth } from "../../../context/AuthContext";
import { useNotification } from "../../../context/NotificationContext";
import { useSchedule } from "../../../context/ScheduleContext";
import {
  Plus,
  UserPlus,
  Search,
  School,
  Users,
  ChevronDown,
  ChevronRight,
  MoreHorizontal,
  Edit,
  Trash2,
  Star,
  SlidersHorizontal,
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

  const [selectedSectionForView, setSelectedSectionForView] =
    useState<ClassSection | null>(null);
  const [isSectionDetailOpen, setIsSectionDetailOpen] = useState(false);

  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [attendanceModalClass, setAttendanceModalClass] =
    useState<ClassSection | null>(null);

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

  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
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
  const [selectedGradeFilter, setSelectedGradeFilter] = useState<number>(0);
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [sectionMenu, setSectionMenu] = useState<ClassSection | null>(null);
  useEffect(() => {
    if (!selectedGradeFilter) return;
    document
      .getElementById(`grade-chip-${selectedGradeFilter}`)
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [selectedGradeFilter]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetchData();
    const handleRefresh = () => void fetchData();
    window.addEventListener("attendease:synced", handleRefresh);
    window.addEventListener("attendance-updated", handleRefresh);
    return () => {
      window.removeEventListener("attendease:synced", handleRefresh);
      window.removeEventListener("attendance-updated", handleRefresh);
    };
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [loadedClasses, loadedSessions] = await Promise.all([
        fetchJsonWithTimeout<ClassSection[]>("/api/classes"),
        fetchJsonWithTimeout<ClassSession[]>("/api/sessions"),
      ]);
      setClasses(loadedClasses);
      setSessions(loadedSessions);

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
        initialExpanded[g.level] = g.level === 7 || hasSections;
      });
      setExpandedGrades(initialExpanded);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not load class sections.";
      setError(message);
      showToast(message, "error");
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
    setExpandedGrades((prev) => ({ ...prev, [grade]: true }));
    setIsClassModalOpen(true);
  };

  const isAdmin = user?.role === "ADMIN";
  const isInstructor = user?.role === "INSTRUCTOR";
  const canManage = isInstructor || isAdmin;

  const searchQueryLower = debouncedSearchQuery.toLowerCase();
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

  const activeGradeGroups = GRADE_GROUPS.filter((g) => {
    if (categoryFilter !== "ALL" && g.category !== categoryFilter) return false;
    if (selectedGradeFilter > 0 && g.level !== selectedGradeFilter)
      return false;
    return (classesByGrade.get(g.level) || []).length > 0;
  });

  const viewStatus = resolveCollectionViewState({
    isLoading,
    error,
    totalCount: classes.length,
    filteredCount: activeGradeGroups.length,
  });

  const clearFilters = () => {
    setSearchQuery("");
    setCategoryFilter("ALL");
    setSelectedGradeFilter(0);
  };

  const activeFilterLabel = debouncedSearchQuery.trim()
    ? debouncedSearchQuery.trim()
    : selectedGradeFilter > 0
      ? `Grade ${selectedGradeFilter}`
      : categoryFilter === "JUNIOR_HIGH"
        ? "Junior High"
        : categoryFilter === "SENIOR_HIGH"
          ? "Senior High"
          : "";

  const emptyCopy = getEmptyStateCopy("classes", user?.role);
  const noResultsCopy = getNoResultsCopy(activeFilterLabel, "sections");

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
  const renderCategoryTabs = (layoutPrefix: string) => (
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
            type="button"
            onClick={() => applyCategory(option.id)}
            className={`press relative px-4 py-2 min-h-11 rounded-[var(--radius-pill)] text-label-large font-semibold transition-colors shrink-0 cursor-pointer ${
              isSelected
                ? "text-[var(--color-on-primary)]"
                : "bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] text-[var(--color-on-surface-variant)] hover:text-[var(--color-on-surface)] hover:bg-[var(--color-surface-3)]"
            }`}
          >
            {isSelected && (
              <motion.span
                layoutId={`${layoutPrefix}-category-pill`}
                aria-hidden="true"
                transition={{ type: "spring", stiffness: 420, damping: 30 }}
                className="pointer-events-none absolute inset-0 rounded-[var(--radius-pill)] accent-gradient shadow-[var(--elevation-1)]"
              />
            )}
            <span className="relative z-10">{option.label}</span>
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
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
    >
      <PageHeader
        title="Classes"
        description="Sections, subjects and student rosters."
        action={
          canManage ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleOpenCreateForGrade(defaultCreateGrade)}
              icon={<Plus className="w-4 h-4" aria-hidden="true" />}
              aria-label="Add section"
              className="rounded-[var(--radius-pill)] max-[360px]:px-0 max-[360px]:w-11 max-[360px]:gap-0"
            >
              <span className="hidden min-[361px]:inline">Add</span>
            </Button>
          ) : undefined
        }
        menu={
          canManage
            ? [
                {
                  label: "Add student",
                  icon: <UserPlus className="w-4 h-4" aria-hidden="true" />,
                  onClick: () => setIsAddStudentOpen(true),
                },
              ]
            : undefined
        }
      />

      {activeSection && currentActiveEntry && (
        <div className="space-y-3">
          <h3 className="text-title-medium font-bold text-[var(--color-on-surface)] flex items-center gap-2">
            <Star className="w-5 h-5 text-[var(--color-status-late)] fill-[var(--color-status-late-accent)]/25" />
            Ongoing Class Right Now
          </h3>
          <div
            className="surface-card border border-[var(--color-warning-border)] rounded-[var(--radius-lg)] relative overflow-hidden p-3 sm:p-4"
            style={{
              backgroundImage: "linear-gradient(135deg, var(--color-warning-wash) 0%, transparent 60%)",
            }}
          >
            <div className="mb-3 flex justify-end">
              <span
                className="px-3 py-1 rounded-[var(--radius-pill)] border text-label-small font-bold tabular-nums"
                style={{
                  backgroundColor: "var(--color-warning-tint)",
                  borderColor: "var(--color-warning-border)",
                  color: "var(--color-status-late)",
                }}
              >
                {currentActiveEntry.subject} ({formatTime12h(currentActiveEntry.startTime)} -{" "}
                {formatTime12h(currentActiveEntry.endTime)})
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              <ClassCard
                cls={activeSection}
                onCreateSession={handleCreateQuickSession}
              />
            </div>
          </div>
        </div>
      )}

      {/* Compact stats — hidden on empty or error to prevent "0 sections" contradiction */}
      {viewStatus === "loading" && (
        <div role="status" aria-label="Loading class stats" className="grid grid-cols-2 gap-3">
          <StatCardSkeleton withSubtitle={false} />
          <StatCardSkeleton withSubtitle={false} />
        </div>
      )}

      {(viewStatus === "ready" || viewStatus === "no-results") && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <StatCard
              title="Sections"
              value={classes.length}
              icon={<School className="w-4 h-4" />}
              color="indigo"
            />
            <StatCard
              title="Enrolled students"
              value={classCounts.enrolledTotal}
              icon={<Users className="w-4 h-4" />}
              color="emerald"
            />
          </div>

          {/* Search & Grade Filtering Navigation — rendered only when sections exist */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="hidden sm:flex items-center gap-2">
                {renderCategoryTabs("desktop")}
              </div>

              <div className="flex items-center gap-2 flex-1 sm:max-w-xs">
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-muted)] pointer-events-none z-10"
                    aria-hidden="true"
                  />
                  <input
                    id="classes-search"
                    aria-label="Search classes"
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search sections or subjects"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="glass-input w-full pl-10 pr-4 py-2 text-body-medium rounded-[var(--radius-pill)]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setIsFilterSheetOpen(true)}
                  aria-label="Filters"
                  aria-expanded={isFilterSheetOpen}
                  className="press sm:hidden min-h-12 min-w-12 inline-flex items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] text-[var(--color-on-surface)] shrink-0 cursor-pointer"
                >
                  <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <MenuSheet
              open={isFilterSheetOpen}
              onClose={() => setIsFilterSheetOpen(false)}
              title="Filter classes"
            >
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap gap-2">{renderCategoryTabs("sheet")}</div>
                <Button
                  type="button"
                  onClick={() => setIsFilterSheetOpen(false)}
                  className="w-full rounded-[var(--radius-pill)]"
                >
                  Show results
                </Button>
              </div>
            </MenuSheet>

            {/* Grade Level Quick Chip Selector Row */}
            <div className="pt-3 relative flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <hr className="divider-fade absolute top-0 inset-x-0" aria-hidden="true" />
              <div className="-mx-4 px-4 pr-8 sm:mx-0 sm:px-0 sm:pr-8 scroll-pl-4 sm:scroll-pl-0 flex items-center gap-2 overflow-x-auto no-scrollbar snap-x-scroll pb-1 [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]">
                <span className="text-label-small uppercase tracking-wider text-[var(--color-text-muted)] font-semibold mr-1 shrink-0">
                  Grades:
                </span>
                {GRADE_GROUPS.map((g) => {
                  const count = classCounts.perGrade.get(g.level) || 0;
                  const isSelected = selectedGradeFilter === g.level;
                  const isDimmed = count === 0 && !isSelected;
                  return (
                    <button
                      key={g.level}
                      type="button"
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
                      className={`press snap-start shrink-0 px-3.5 py-1.5 min-h-11 rounded-[var(--radius-pill)] text-label-medium font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                        isSelected
                          ? "accent-gradient text-[var(--color-on-primary)] shadow-[var(--elevation-1)]"
                          : isDimmed
                            ? "bg-[var(--color-surface)] border border-dashed border-[var(--color-outline-variant)] text-[var(--color-text-subtle)] hover:bg-[var(--color-surface-2)]"
                            : "bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] text-[var(--color-on-surface)] hover:bg-[var(--color-surface-3)]"
                      }`}
                    >
                      <span>{g.title}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-[var(--radius-pill)] text-[0.8125rem] font-bold tabular-nums ${
                          isSelected
                            ? "bg-white/20 dark:bg-black/20 text-[var(--color-on-primary)]"
                            : isDimmed
                              ? "bg-[var(--color-surface-2)] text-[var(--color-text-subtle)]"
                              : "bg-[var(--color-surface-3)] text-[var(--color-text-muted)]"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeGradeGroups.length > 0 && (
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={allGradesExpanded ? collapseAllGrades : expandAllGrades}
                    className="press min-h-11 px-3.5 rounded-[var(--radius-pill)] text-[0.8125rem] font-semibold text-[var(--color-primary)] hover:bg-[var(--color-accent-tint)] cursor-pointer"
                  >
                    {allGradesExpanded ? "Collapse all" : "Expand all"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Main Grouped Grade Level Collapsible Inset Lists */}
      {viewStatus === "loading" ? (
        <div role="status" aria-label="Loading class sections" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="glass-card rounded-[var(--radius-lg)] p-5 space-y-3">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-11 w-full" />
            </div>
          ))}
        </div>
      ) : viewStatus === "error" ? (
        <ErrorState
          title="Could not load classes"
          message={error ?? "Unable to reach the server right now."}
          action={
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="rounded-[var(--radius-pill)]"
              onClick={() => void fetchData()}
            >
              Retry
            </Button>
          }
        />
      ) : viewStatus === "empty" ? (
        <EmptyState
          icon={<School className="w-6 h-6" aria-hidden="true" />}
          title={emptyCopy.title}
          description={emptyCopy.description}
          action={
            canManage && emptyCopy.actionLabel ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleOpenCreateForGrade(defaultCreateGrade)}
                icon={<Plus className="w-4 h-4" aria-hidden="true" />}
                className="rounded-[var(--radius-pill)]"
              >
                {emptyCopy.actionLabel}
              </Button>
            ) : undefined
          }
        />
      ) : viewStatus === "no-results" ? (
        <EmptyState
          variant="no-results"
          title={noResultsCopy.title}
          description={noResultsCopy.description}
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="rounded-[var(--radius-pill)]"
              onClick={clearFilters}
            >
              {noResultsCopy.actionLabel}
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {activeGradeGroups.map((group) => {
            const gradeClasses = classesByGrade.get(group.level) || [];
            const isExpanded = searchQuery ? true : !!expandedGrades[group.level];
            const hasClasses = gradeClasses.length > 0;

            return (
              <div
                key={group.level}
                className="glass-card rounded-[var(--radius-lg)] px-4 py-1.5 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => hasClasses && toggleGradeExpand(group.level)}
                  aria-expanded={hasClasses ? isExpanded : undefined}
                  disabled={!hasClasses}
                  className="w-full min-h-12 px-1 flex items-center justify-between gap-3 text-left disabled:cursor-default cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="font-display font-bold text-[0.9375rem] text-[var(--color-on-surface)] truncate">
                      {group.title}
                    </span>
                    <span className="text-[0.8125rem] text-[var(--color-text-muted)] shrink-0 tabular-nums">
                      {gradeClasses.length} {gradeClasses.length === 1 ? "section" : "sections"}
                    </span>
                  </span>
                  {hasClasses && (
                    <motion.span
                      animate={{ rotate: isExpanded ? 180 : 0 }}
                      transition={{ type: "spring", stiffness: 360, damping: 28 }}
                      className="inline-flex shrink-0"
                      aria-hidden="true"
                    >
                      <ChevronDown
                        className={`w-5 h-5 ${
                          isExpanded ? "text-[var(--color-primary)]" : "text-[var(--color-text-muted)]"
                        }`}
                      />
                    </motion.span>
                  )}
                </button>

                <AnimatePresence initial={false}>
                  {hasClasses && isExpanded && (
                    <motion.ul
                      key={`grade-list-${group.level}`}
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
                      className="divide-fade pb-2 pt-1"
                    >
                      {gradeClasses.map((cls, index) => {
                        const subjects = (
                          cls.subjects?.length
                            ? cls.subjects
                            : cls.subject
                              ? [cls.subject]
                              : []
                        )
                          .slice(0, 2)
                          .join(", ");
                        return (
                          <li
                            key={cls.id}
                            className="stagger-item py-3 px-2 -mx-2 rounded-[var(--radius-sm)] hover:bg-[var(--color-surface-2)]/45 transition-colors space-y-2.5"
                            style={{ "--stagger": Math.min(index, 7) } as React.CSSProperties}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => handleViewSection(cls)}
                                className="min-w-0 min-h-11 flex-1 text-left cursor-pointer"
                              >
                                <span className="block font-display font-semibold text-[0.9375rem] text-[var(--color-on-surface)] truncate">
                                  {cls.sectionName}
                                </span>
                                <span className="block text-[0.8125rem] text-[var(--color-text-muted)] truncate mt-0.5 tabular-nums">
                                  {subjects ? subjects : <span className="italic">No subjects</span>} · {cls.enrolledStudentIds?.length || 0} students
                                </span>
                              </button>
                              <ChevronRight className="w-4 h-4 shrink-0 text-[var(--color-text-muted)]" aria-hidden="true" />
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                              <Button
                                variant="secondary"
                                size="sm"
                                className="rounded-[var(--radius-pill)]"
                                onClick={() => handleViewSection(cls)}
                              >
                                View section
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                className="rounded-[var(--radius-pill)]"
                                onClick={() => handleCreateQuickSession(cls)}
                              >
                                Launch attendance
                              </Button>
                              {canManage && (
                                <button
                                  type="button"
                                  onClick={() => setSectionMenu(cls)}
                                  aria-label={`Actions for ${cls.sectionName}`}
                                  aria-haspopup="dialog"
                                  className="press ml-auto min-h-11 min-w-11 inline-flex items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] hover:bg-[var(--color-surface-3)] text-[var(--color-on-surface-variant)] cursor-pointer transition-colors"
                                >
                                  <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      <MenuSheet
        open={!!sectionMenu}
        onClose={() => setSectionMenu(null)}
        title={sectionMenu?.sectionName}
      >
        <MenuSheetItem
          icon={<Edit className="w-4 h-4" />}
          onClick={() => {
            const c = sectionMenu;
            setSectionMenu(null);
            if (c) handleOpenEdit(c);
          }}
        >
          Edit section
        </MenuSheetItem>
        <MenuSheetItem
          tone="danger"
          icon={<Trash2 className="w-4 h-4" />}
          onClick={() => {
            const c = sectionMenu;
            setSectionMenu(null);
            if (c) handleDeleteClass(c);
          }}
        >
          Delete section
        </MenuSheetItem>
      </MenuSheet>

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
        }}
        onOpenManualCheckIn={handleOpenManualFromSection}
        onSectionUpdated={fetchData}
      />

      <ManualCheckInModal
        isOpen={isManualModalOpen}
        onClose={() => {
          setIsManualModalOpen(false);
        }}
        onSuccess={fetchData}
      />

      <AddUserModal
        isOpen={isAddStudentOpen}
        onClose={() => setIsAddStudentOpen(false)}
        onUserAdded={fetchData}
        defaultRole="STUDENT"
      />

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
