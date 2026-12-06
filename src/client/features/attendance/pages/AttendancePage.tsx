import { motion } from "motion/react";
import React, { useEffect, useMemo, useState } from "react";
import { usePullToRefresh } from "../../../hooks/usePullToRefresh";
import { offlineCapableFetch } from "../../../utils/sync";
import { AttendanceRecord } from "../../../../shared/types/attendance";
import { AttendanceTable } from "../components/AttendanceTable";
import { ManualCheckInModal } from "../components/ManualCheckInModal";
import { Button } from "../../../components/common/Button";
import { Card } from "../../../components/common/Card";
import { PageHeader } from "../../../components/layout/PageHeader";
import { Skeleton } from "../../../components/common/Skeleton";
import { useAuth } from "../../../context/AuthContext";
import { useNotification } from "../../../context/NotificationContext";
import {
 Plus,
 RefreshCw,
 FileSpreadsheet,
 FileText,
 ClipboardCheck,
} from "lucide-react";
import { ExcuseRequestModal } from "../components/ExcuseRequestModal";
import { Calendar } from "lucide-react";
import { exportToExcel, exportToPDF } from "../../../utils/exportUtils";

export const AttendancePage: React.FC = () => {
 const { user } = useAuth();
 const { showToast } = useNotification();
 const [records, setRecords] = useState<AttendanceRecord[]>([]);
 const [isManualModalOpen, setIsManualModalOpen] = useState(false);
 const [isLoading, setIsLoading] = useState(true);
 const [isExcuseModalOpen, setIsExcuseModalOpen] = useState(false);


 useEffect(() => {
 fetchRecords();
 const handleUpdate = () => fetchRecords();
 window.addEventListener('attendance-updated', handleUpdate);
 return () => window.removeEventListener('attendance-updated', handleUpdate);
 }, [user]);

 const fetchRecords = async () => {
 setIsLoading(true);
 try {
 const studentParam =
 user?.role === "STUDENT" ? `?studentId=${user.id}` : "";
 const res = await offlineCapableFetch(`/api/attendance${studentParam}`);
 if (res.ok) {
 setRecords(await res.json());
 }
 } catch {
 showToast("Error loading attendance logs", "error");
 } finally {
 setIsLoading(false);
 }
 };

 const handleExportExcel = async () => {
 if (records.length === 0) {
 showToast("No attendance records available to export", "error");
 return;
 }
 await exportToExcel(records);
 showToast("Exported Excel Report!", "success");
 };

 const handleExportPDF = async () => {
 if (records.length === 0) {
 showToast("No attendance records available to export", "error");
 return;
 }
 await exportToPDF(records);
 showToast("Exported PDF Report!", "success");
 };

 const kpi = useMemo(() => {
 let present = 0;
 let late = 0;
 let excused = 0;
 for (const r of records) {
 if (r.status === "PRESENT") present++;
 else if (r.status === "LATE") late++;
 else if (r.status === "EXCUSED" || r.status === "ABSENT") excused++;
 }
 return { present, late, excused };
 }, [records]);

 const ptr = usePullToRefresh(fetchRecords);

 return (
 <motion.div
 className="space-y-6"
 initial={{ opacity: 0, y: 15 }}
 animate={{ opacity: 1, y: 0 }}
 transition={{ duration: 0.2 }}
 {...ptr.handlers}
 >
 {ptr.pulling && (
 <p role="status" className="text-center text-body-small text-m3-sys-light-on-surface-variant">
 {ptr.distance >= 70 ? "Release to refresh" : "Pull to refresh"}
 </p>
 )}
 {/* Page title row */}
      <PageHeader
        title="Attendance"
        description="Verified presence, location logs and session activity."
        action={
          user?.role === "STUDENT" ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsExcuseModalOpen(true)}
              icon={<Calendar className="w-4 h-4" />}
              className="rounded-full"
            >
              Excuse
            </Button>
          ) : undefined
        }
        menu={[
          { label: "Refresh", icon: <RefreshCw className="w-4 h-4" aria-hidden="true" />, onClick: fetchRecords },
          ...(user?.role === "STUDENT"
            ? []
            : [
                { label: "Manual override", icon: <Plus className="w-4 h-4" aria-hidden="true" />, onClick: () => setIsManualModalOpen(true) },
                { label: "Export Excel", icon: <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />, onClick: handleExportExcel },
                { label: "Export PDF", icon: <FileText className="w-4 h-4" aria-hidden="true" />, onClick: handleExportPDF },
              ]),
        ]}
      />

      {/* Compact stats: max 2 tiles, skeleton while loading, one line when empty */}
      {isLoading ? (
        <div role="status" aria-label="Loading attendance stats" className="grid grid-cols-2 gap-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : records.length === 0 ? (
        <p className="text-[0.875rem] text-[var(--color-text-muted)]">No attendance records yet</p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] border-l-4 border-l-[var(--color-status-present-accent)] shadow-[var(--card-highlight),var(--elevation-1)]">
            <div className="text-[0.8125rem] font-semibold text-[var(--color-text-muted)]">Present / on time</div>
            <div className="text-[1.25rem] leading-7 font-bold text-[var(--color-status-present)] mt-1">{kpi.present}</div>
          </div>
          <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] border-l-4 border-l-[var(--color-status-late-accent)] shadow-[var(--card-highlight),var(--elevation-1)]">
            <div className="text-[0.8125rem] font-semibold text-[var(--color-text-muted)]">Late / absent</div>
            <div className="text-[1.25rem] leading-7 font-bold text-[var(--color-status-late)] mt-1">{kpi.late + (records.length - kpi.present - kpi.late - kpi.excused)}</div>
          </div>
        </div>
      )}

      {/* Main Table */}
 <section aria-label="Attendance ledger" className="space-y-2">
 <h2 className="text-[0.875rem] font-semibold text-[var(--color-text-muted)]">Attendance ledger</h2>
 <AttendanceTable records={records} />
 </section>

 {/* Manual Entry Modal */}
 <ManualCheckInModal
 isOpen={isManualModalOpen}
 onClose={() => setIsManualModalOpen(false)}
 onSuccess={fetchRecords}
 />
 <ExcuseRequestModal 
 isOpen={isExcuseModalOpen}
 onClose={() => setIsExcuseModalOpen(false)}
 />
 </motion.div>
 );
};
