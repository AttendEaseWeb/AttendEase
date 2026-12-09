import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDebounce } from "../../../hooks/useDebounce";
import {
  AttendanceRecord,
  AttendanceStatus,
} from "../../../../shared/types/attendance";
import { Avatar } from "../../../components/common/Avatar";
import { Badge } from "../../../components/common/Badge";
import { StatusChip } from "../../../components/common/StatusChip";
import { MenuSheet } from "../../../components/common/MenuSheet";
import { EmptyState } from "../../../components/common/EmptyState";
import { JustificationModal } from "./JustificationModal";
import { useAuth } from "../../../context/AuthContext";
import { Button } from "../../../components/common/Button";
import { formatDateTime } from "../../../../shared/utils/date";
import { UserCheck, Search, WifiOff, SlidersHorizontal } from "lucide-react";
import { isPlaceholderStudentEmail } from "../../../../shared/utils/student";
import { getNoResultsCopy } from "../../../utils/viewState";

interface AttendanceTableProps {
  records: AttendanceRecord[];
  onStatusChange?: (id: string, newStatus: AttendanceStatus) => void;
}

export const AttendanceTable: React.FC<AttendanceTableProps> = ({
  records,
}) => {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Focus search on '/' key, unless we are already typing in an input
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

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [justificationRecord, setJustificationRecord] =
    useState<AttendanceRecord | null>(null);
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [gradeCategoryFilter, setGradeCategoryFilter] = useState<string>("ALL");

  const filtered = useMemo(() => {
    const query = debouncedSearchTerm.toLowerCase();
    return records.filter((record) => {
      const code = record.classCode || record.courseCode || "";
      const section = record.sectionName || record.courseTitle || "";
      const matchesSearch =
        record.studentName.toLowerCase().includes(query) ||
        record.studentEmail.toLowerCase().includes(query) ||
        code.toLowerCase().includes(query) ||
        section.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "ALL" || record.status === statusFilter;
      const isJHS =
        record.category === "JUNIOR_HIGH" ||
        (record.gradeLevel && record.gradeLevel <= 10);
      const matchesCategory =
        gradeCategoryFilter === "ALL" ||
        (gradeCategoryFilter === "JUNIOR_HIGH" && isJHS) ||
        (gradeCategoryFilter === "SENIOR_HIGH" && !isJHS);

      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [records, debouncedSearchTerm, statusFilter, gradeCategoryFilter]);

  const filters = (
    <>
      <select
        aria-label="Grade category"
        value={gradeCategoryFilter}
        onChange={(e) => setGradeCategoryFilter(e.target.value)}
        className="glass-input !rounded-[var(--radius-pill)] !min-h-11 px-4 py-2 text-body-medium"
      >
        <option value="ALL">All Grade Categories</option>
        <option value="JUNIOR_HIGH">Junior High (7-10)</option>
        <option value="SENIOR_HIGH">Senior High (11-12)</option>
      </select>

      <select
        aria-label="Attendance status"
        value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value)}
        className="glass-input !rounded-[var(--radius-pill)] !min-h-11 px-4 py-2 text-body-medium"
      >
        <option value="ALL">All Statuses</option>
        <option value="PRESENT">Present</option>
        <option value="LATE">Late</option>
        <option value="ABSENT">Absent</option>
        <option value="EXCUSED">Excused</option>
      </select>
    </>
  );

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setGradeCategoryFilter("ALL");
  };

  const noResults = getNoResultsCopy(debouncedSearchTerm, "No matching attendance records");

  if (records.length === 0) return null;

  return (
    <div className="space-y-4">
      {/* Search & Filters */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-muted)] pointer-events-none z-10"
            aria-hidden="true"
          />
          <input
            id="attendance-search"
            aria-label="Search attendance records"
            ref={searchInputRef}
            type="text"
            placeholder="Search student or section"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full glass-input !rounded-[var(--radius-pill)] !min-h-12 pl-10 pr-4 py-2 text-body-medium"
          />
        </div>

        <div className="hidden sm:flex items-center gap-2 flex-wrap">
          {filters}
        </div>

        <button
          type="button"
          onClick={() => setIsFilterSheetOpen(true)}
          aria-label="Filters"
          aria-expanded={isFilterSheetOpen}
          className="sm:hidden press min-h-12 min-w-12 inline-flex items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] text-[var(--color-on-surface)]"
        >
          <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Mobile Bottom Sheet Filters */}
      <MenuSheet
        open={isFilterSheetOpen}
        onClose={() => setIsFilterSheetOpen(false)}
        title="Filters"
      >
        <div className="space-y-3 pt-1">
          <div className="flex flex-col gap-2.5 [&_select]:w-full [&_select]:!rounded-[var(--radius-md)] [&_select]:!min-h-12">
            {filters}
          </div>
          <Button
            type="button"
            variant="primary"
            onClick={() => setIsFilterSheetOpen(false)}
            className="w-full rounded-[var(--radius-pill)]"
          >
            Show {filtered.length} result{filtered.length === 1 ? "" : "s"}
          </Button>
        </div>
      </MenuSheet>

      {/* Glass Card Rows (Responsive across 360px-desktop, zero horizontal scroll) */}
      {filtered.length === 0 ? (
        <EmptyState
          variant="no-results"
          title={noResults.title}
          description={noResults.description}
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="rounded-[var(--radius-pill)]"
              onClick={clearFilters}
            >
              {noResults.actionLabel}
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((record, index) => {
            const isJHS =
              record.category === "JUNIOR_HIGH" ||
              (record.gradeLevel && record.gradeLevel <= 10);
            const section =
              record.sectionName || record.courseTitle || "Class Section";
            const code = record.classCode || record.courseCode || "CLS";
            const showJustification =
              (record.status === "ABSENT" && !record.justificationStatus) ||
              Boolean(record.justificationStatus);
            const justificationLabel = !record.justificationStatus
              ? user?.role === "STUDENT"
                ? "Justify Absence"
                : "Review"
              : record.justificationStatus === "PENDING"
                ? "Pending Review"
                : record.justificationStatus;

            return (
              <div
                key={record.id}
                style={{ "--stagger": Math.min(index, 7) } as React.CSSProperties}
                className="stagger-item surface-card rounded-[var(--radius-lg)] p-4 sm:p-5 space-y-3.5 hover:border-[var(--color-outline)] transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={record.studentName} size="md" />
                    <div className="space-y-0.5 min-w-0">
                      <span className="font-display font-bold text-[var(--color-on-surface)] flex items-center gap-2 text-label-large">
                        <span className="truncate">{record.studentName}</span>
                        {(record as any)._isOfflineSync && (
                          <span
                            title="Pending Offline Sync"
                            className="inline-flex items-center justify-center p-1 rounded-full border shrink-0"
                            style={{
                              backgroundColor: "var(--color-warning-tint)",
                              borderColor: "var(--color-warning-border)",
                              color: "var(--color-status-late)",
                            }}
                          >
                            <WifiOff className="w-3 h-3" aria-hidden="true" />
                          </span>
                        )}
                      </span>
                      {!isPlaceholderStudentEmail(record.studentEmail) && (
                        <span className="text-label-small text-[var(--color-text-muted)] truncate block">
                          {record.studentEmail}
                        </span>
                      )}
                    </div>
                  </div>
                  <StatusChip status={record.status} />
                </div>

                <hr className="divider-fade" aria-hidden="true" />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-2.5 gap-x-4 text-label-small">
                  <div className="min-w-0">
                    <span className="text-[var(--color-text-subtle)] block mb-1">
                      Class / Level
                    </span>
                    <div className="font-semibold text-[var(--color-on-surface)] flex items-center gap-1.5 flex-wrap">
                      <span className="truncate">{section}</span>
                      <Badge variant={isJHS ? "success" : "primary"}>
                        {record.gradeLevel ? `Gr ${record.gradeLevel}` : code}
                      </Badge>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <span className="text-[var(--color-text-subtle)] block mb-1">
                      Subject
                    </span>
                    <span className="font-medium text-[var(--color-on-surface)] truncate block">
                      {record.subject || code}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <span className="text-[var(--color-text-subtle)] block mb-1">
                      Check-in Time
                    </span>
                    <span className="font-mono text-[0.8125rem] font-medium text-[var(--color-on-surface)] tabular-nums block truncate">
                      {formatDateTime(record.checkInTime)}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <span className="text-[var(--color-text-subtle)] block mb-1">
                      Method
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-pill)] text-[0.8125rem] bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] text-[var(--color-text-muted)] font-medium whitespace-nowrap">
                      <UserCheck
                        className="w-3.5 h-3.5 text-[var(--color-primary)]"
                        aria-hidden="true"
                      />
                      {record.method === "GEO_CHECKIN"
                        ? "Live Check-in"
                        : "Manual Override"}
                    </span>
                  </div>
                </div>

                {showJustification && (
                  <div className="pt-1 flex justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full sm:w-auto rounded-[var(--radius-pill)]"
                      onClick={() => setJustificationRecord(record)}
                    >
                      {justificationLabel}
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <JustificationModal
        isOpen={!!justificationRecord}
        onClose={() => setJustificationRecord(null)}
        record={justificationRecord}
        onSuccess={() => {
          setJustificationRecord(null);
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("attendance-updated"));
          }
        }}
      />
    </div>
  );
};
