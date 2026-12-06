import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDebounce } from "../../../hooks/useDebounce";
import {
 AttendanceRecord,
 AttendanceStatus,
} from "../../../../shared/types/attendance";
import { Badge } from "../../../components/common/Badge";
import { StatusChip } from "../../../components/common/StatusChip";
import { JustificationModal } from "./JustificationModal";
import { useAuth } from "../../../context/AuthContext";
import { Button } from "../../../components/common/Button";
import { formatDateTime } from "../../../../shared/utils/date";
import { UserCheck, Search, WifiOff, SlidersHorizontal, X } from "lucide-react";

interface AttendanceTableProps {
 records: AttendanceRecord[];
 onStatusChange?: (id: string, newStatus: AttendanceStatus) => void;
}

export const AttendanceTable: React.FC<AttendanceTableProps> = ({
 records,
 onStatusChange,
}) => {
 const { user } = useAuth();
 const [searchTerm, setSearchTerm] = useState("");
 const searchInputRef = useRef<HTMLInputElement>(null);
 const debouncedSearchTerm = useDebounce(searchTerm, 300);

 useEffect(() => {
 const handleKeyDown = (e: KeyboardEvent) => {
 // Focus search on '/' key, unless we are already typing in an input
 if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
 e.preventDefault();
 searchInputRef.current?.focus();
 }
 };
 window.addEventListener("keydown", handleKeyDown);
 return () => window.removeEventListener("keydown", handleKeyDown);
 }, []);
 const [statusFilter, setStatusFilter] = useState<string>("ALL");
 const [justificationRecord, setJustificationRecord] = useState<AttendanceRecord | null>(null);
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
 className="text-body-medium min-h-12 bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-full px-4 py-2 text-[var(--color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
 >
 <option value="ALL">All Grade Categories</option>
 <option value="JUNIOR_HIGH">Junior High (7-10)</option>
 <option value="SENIOR_HIGH">Senior High (11-12)</option>
 </select>

 <select
 aria-label="Attendance status"
 value={statusFilter}
 onChange={(e) => setStatusFilter(e.target.value)}
 className="text-body-medium min-h-12 bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-full px-4 py-2 text-[var(--color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
 >
 <option value="ALL">All Statuses</option>
 <option value="PRESENT">Present</option>
 <option value="LATE">Late</option>
 <option value="ABSENT">Absent</option>
 <option value="EXCUSED">Excused</option>
 </select>
 </>
 );

 return (
 <div className="space-y-4">
 {/* Table Filters */}
 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
 <div className="relative flex-1 max-w-sm">
 <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-muted)]" />
 <input
 id="attendance-search"
 aria-label="Search attendance records"
ref={searchInputRef}
 type="text"
 placeholder="Search student or section"
 value={searchTerm}
 onChange={(e) => setSearchTerm(e.target.value)}
 className="w-full pl-9 pr-3 py-2 text-body-medium bg-[var(--glass-bg)] backdrop-blur-[12px] border border-[var(--glass-border)] rounded-full text-[var(--color-on-surface)] placeholder-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] shadow-expressive-sm transition-[transform,opacity]"
 />
 </div>

 <div className="hidden sm:flex items-center gap-2 flex-wrap">
{filters}
 </div>

 <button
 type="button"
 onClick={() => setIsFilterSheetOpen(true)}
 aria-label="Open filters"
 aria-expanded={isFilterSheetOpen}
 className="sm:hidden min-h-12 min-w-12 inline-flex items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg)] backdrop-blur-[12px] text-[var(--color-on-surface)]"
 >
 <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
 </button>
 </div>

 {isFilterSheetOpen && (
 <div className="sm:hidden fixed inset-0 z-50 flex items-end" role="dialog" aria-modal="true" aria-label="Filters">
 <div className="absolute inset-0 bg-[#0e1116]/50" onClick={() => setIsFilterSheetOpen(false)} aria-hidden="true" />
 <div className="relative w-full rounded-t-[var(--radius-lg)] border-t border-[var(--glass-border)] bg-[var(--glass-bg)] backdrop-blur-[12px] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3">
 <div className="flex items-center justify-between">
 <h2 className="text-[1rem] font-bold text-[var(--color-on-surface)]">Filters</h2>
 <button type="button" onClick={() => setIsFilterSheetOpen(false)} className="min-h-11 min-w-11 rounded-full text-[var(--color-text-muted)]" aria-label="Close filters">
 <X className="w-5 h-5" aria-hidden="true" />
 </button>
 </div>
 <div className="flex flex-col gap-2 [&_select]:w-full [&_select]:min-h-12">
 {filters}
 </div>
 </div>
 </div>
 )}

 {/* Table Component */}
 <div>
 <div className="hidden min-[640px]:block w-full overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg)] backdrop-blur-[12px] shadow-expressive-sm">
 <table className="w-full text-left text-body-medium border-collapse whitespace-nowrap">
 <thead>
 <tr className="bg-[var(--color-surface-2)] text-[var(--color-text-muted)] border-b border-[var(--color-border)] font-semibold">
 <th className="p-4">Student Details</th>
 <th className="p-4">Class Section / Level</th>
 <th className="p-4">Subject</th>
 <th className="p-4">Check-in Time</th>
 <th className="p-4">Method</th>
 <th className="p-4">Status</th>
 <th className="p-4">Actions</th>
 </tr>
 </thead>
 <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-on-surface)]">
 {filtered.length === 0 ? (
 <tr>
 <td
 colSpan={7}
 className="p-8 text-center text-[var(--color-text-muted)] text-body-medium"
 >
 No attendance records found matching filters.
 </td>
 </tr>
 ) : (
 filtered.map((record) => {
 const isJHS =
 record.category === "JUNIOR_HIGH" ||
 (record.gradeLevel && record.gradeLevel <= 10);
 const section =
 record.sectionName || record.courseTitle || "Class Section";
 const code = record.classCode || record.courseCode || "CLS";

 return (
 <tr
 key={record.id}
 className="hover:bg-[var(--color-surface-2)] dark:hover:bg-[var(--color-surface-2)] transition-[transform,opacity]"
 >
 <td className="p-4">
 <div>
 <span className="font-bold text-[var(--color-on-surface)] flex items-center gap-2 text-label-large">
 {record.studentName}
 {(record as any)._isOfflineSync && (
 <span
 title="Pending Offline Sync"
 className="inline-flex items-center justify-center p-1 bg-[var(--color-status-late-bg)] text-[var(--color-status-late)] rounded-full"
 >
 <WifiOff className="w-3 h-3" />
 </span>
 )}
 </span>
 <span className="text-label-small text-[var(--color-text-muted)] font-mono">
 {record.studentEmail}
 </span>
 </div>
 </td>
 <td className="p-4">
 <div className="space-y-1">
 <div className="flex items-center gap-1.5">
 <span className="font-semibold text-[var(--color-on-surface)] text-label-large">
 {section}
 </span>
 </div>
 <Badge variant={isJHS ? "success" : "primary"}>
 {record.gradeLevel
 ? `Grade ${record.gradeLevel}`
 : code}
 </Badge>
 </div>
 </td>
 <td className="p-4 text-[var(--color-text-muted)] font-medium">
 {record.subject || code}
 </td>
 <td className="p-4 text-[var(--color-text-muted)] whitespace-nowrap">
 {formatDateTime(record.checkInTime)}
 </td>
 <td className="p-4">
 <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--color-surface-2)] text-label-small font-medium text-[var(--color-text-muted)] border border-[var(--color-border)]">
 <><UserCheck className="w-3.5 h-3.5 text-[var(--color-secondary)]" /> {record.method === "GEO_CHECKIN" ? "Live Check-in" : "Manual Override"}</>
 </span>
 </td>
 <td className="p-4">
 <StatusChip status={record.status} />
 </td>
 <td className="p-4">
 {record.status === "ABSENT" && !record.justificationStatus && (
 <Button size="sm" variant="outline" onClick={() => setJustificationRecord(record)}>
 {user?.role === "STUDENT" ? "Justify Absence" : "Review"}
 </Button>
 )}
 {record.justificationStatus && (
 <Button size="sm" variant="outline" onClick={() => setJustificationRecord(record)}>
 {record.justificationStatus === "PENDING" ? "Pending Review" : record.justificationStatus}
 </Button>
 )}
 </td>
 </tr>
 );
 })
 )}
 </tbody>
 </table>
 </div>

 {/* Mobile/Tablet Card Layout */}
 <div className="min-[640px]:hidden space-y-3">
 {filtered.length === 0 ? (
 <div className="p-8 text-center text-[var(--color-text-muted)] text-body-medium bg-[var(--color-surface-2)] rounded-[var(--radius-sm)]">
 No attendance records found matching filters.
 </div>
 ) : (
 filtered.map((record, index) => {
 const isJHS =
 record.category === "JUNIOR_HIGH" ||
 (record.gradeLevel && record.gradeLevel <= 10);
 const section =
 record.sectionName || record.courseTitle || "Class Section";
 const code = record.classCode || record.courseCode || "CLS";
 const avatarTones = [
 { from: "var(--color-primary-container)", to: "color-mix(in srgb, var(--color-primary) 40%, var(--color-surface))", fg: "var(--color-on-primary-container)" },
 { from: "var(--color-secondary-container)", to: "color-mix(in srgb, var(--color-secondary) 40%, var(--color-surface))", fg: "var(--color-on-secondary-container)" },
 { from: "var(--color-status-present-bg)", to: "color-mix(in srgb, var(--color-status-present-accent) 40%, var(--color-surface))", fg: "var(--color-status-present)" },
 { from: "var(--color-status-late-bg)", to: "color-mix(in srgb, var(--color-status-late-accent) 40%, var(--color-surface))", fg: "var(--color-status-late)" },
 { from: "var(--color-status-excused-bg)", to: "color-mix(in srgb, var(--color-status-excused-accent) 40%, var(--color-surface))", fg: "var(--color-status-excused)" },
 ];
 const avatarTone = avatarTones[[...record.studentName].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % avatarTones.length];
 const initials = record.studentName.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();

 return (
 <div
 key={record.id}
 className="p-4 min-h-14 rounded-[var(--radius-lg)] glass-card space-y-3 relative overflow-hidden"
 >
 <div className="flex justify-between items-start gap-3">
 <div className="flex items-start gap-3 min-w-0">
 <span
 className="w-10 h-10 rounded-full inline-flex items-center justify-center font-bold shrink-0"
 style={{ backgroundImage: `linear-gradient(135deg, ${avatarTone.from}, ${avatarTone.to})`, color: avatarTone.fg }}
 aria-hidden="true"
 >
 {initials}
 </span>
 <div className="space-y-0.5 min-w-0">
 <span className="font-bold text-[var(--color-on-surface)] flex items-center gap-2 text-label-large">
 {record.studentName}
 {(record as any)._isOfflineSync && (
 <span
 title="Pending Offline Sync"
 className="inline-flex items-center justify-center p-0.5 bg-[var(--color-status-late-bg)] text-[var(--color-status-late)] rounded-full"
 >
 <WifiOff className="w-3 h-3" />
 </span>
 )}
 </span>
 <span className="text-label-small text-[var(--color-text-muted)] truncate block max-w-[200px] sm:max-w-[300px]">
 {record.studentEmail}
 </span>
 </div>
 </div>
 <StatusChip status={record.status} />
 </div>
 {(record.status === "ABSENT" || record.justificationStatus) && (
 <div className="pt-2 border-t border-[var(--color-border)]">
 <Button size="sm" variant="outline" className="w-full" onClick={() => setJustificationRecord(record)}>
 {!record.justificationStatus ? (user?.role === "STUDENT" ? "Justify Absence" : "Review") : record.justificationStatus === "PENDING" ? "Pending Review" : record.justificationStatus}
 </Button>
 </div>
 )}
 <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-label-small">
 <div>
 <span className="text-[var(--color-text-muted)] block mb-0.5">
 Class / Level
 </span>
 <div className="font-semibold text-[var(--color-on-surface)] flex items-center gap-1.5 flex-wrap">
 {section}
 <Badge variant={isJHS ? "success" : "primary"}>
 {record.gradeLevel ? `Gr ${record.gradeLevel}` : code}
 </Badge>
 </div>
 </div>
 <div>
 <span className="text-[var(--color-text-muted)] block mb-0.5">
 Subject
 </span>
 <span className="font-medium text-[var(--color-on-surface)] truncate block">
 {record.subject || code}
 </span>
 </div>
 <div>
 <span className="text-[var(--color-text-muted)] block mb-0.5">
 Time
 </span>
 <span className="font-medium text-[var(--color-on-surface)] truncate block">
 {formatDateTime(record.checkInTime).replace(", ", "\n")}
 </span>
 </div>
 <div>
 <span className="text-[var(--color-text-muted)] block mb-0.5">
 Method
 </span>
 <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.8125rem] bg-[var(--color-surface-2)] text-[var(--color-text-muted)] border border-[var(--color-border)] font-medium whitespace-nowrap">
 <><UserCheck className="w-3 h-3 text-[var(--color-secondary)]" /> {record.method === "GEO_CHECKIN" ? "Live" : "Manual"}</>
 </span>
 </div>
 </div>
 </div>
 );
 })
 )}
 
 <JustificationModal 
 isOpen={!!justificationRecord} 
 onClose={() => setJustificationRecord(null)} 
 record={justificationRecord} 
 onSuccess={() => {
 setJustificationRecord(null);
 // Assuming parent handles re-fetching or we wait for a refresh
 if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('attendance-updated'));
 }} 
 />
</div>
 </div>
 </div>
 );
};
