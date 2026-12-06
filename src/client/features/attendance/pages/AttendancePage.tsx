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
 transition={{ duration: 0.4 }}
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
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsManualModalOpen(true)}
              icon={<Plus className="w-4 h-4" />}
              className="rounded-full"
            >
              Manual override
            </Button>
          )
        }
        menu={[
          { label: "Refresh", icon: <RefreshCw className="w-4 h-4" aria-hidden="true" />, onClick: fetchRecords },
          ...(user?.role === "STUDENT"
            ? []
            : [
                { label: "Export Excel", icon: <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />, onClick: handleExportExcel },
                { label: "Export PDF", icon: <FileText className="w-4 h-4" aria-hidden="true" />, onClick: handleExportPDF },
              ]),
        ]}
      />

      {/* KPI Metrics Summary Strip */}
 <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
 <div className="p-4 rounded-2xl bg-expressive-surface border border-m3-sys-light-outline-variant/30 shadow-expressive-sm">
 <div className="text-label-small font-semibold text-m3-sys-light-on-surface-variant">
 Total Logs
 </div>
 <div className="text-title-large font-bold text-m3-sys-light-on-surface dark:text-m3-sys-dark-on-surface mt-1">
 {records.length}
 </div>
 </div>
 <div className="p-4 rounded-2xl bg-[var(--color-status-present-bg)] border border-[var(--color-status-present)]/20 shadow-expressive-sm">
 <div className="text-label-small font-semibold text-[var(--color-status-present)]">
 Present On-Time
 </div>
 <div className="text-title-large font-bold text-[var(--color-status-present)] mt-1">
 {kpi.present}
 </div>
 </div>
 <div className="p-4 rounded-2xl bg-[var(--color-status-late-bg)] border border-[var(--color-status-late)]/20 shadow-expressive-sm">
 <div className="text-label-small font-semibold text-[var(--color-status-late)]">
 Late Arrivals
 </div>
 <div className="text-title-large font-bold text-[var(--color-status-late)] mt-1">
 {kpi.late}
 </div>
 </div>
 <div className="p-4 rounded-2xl bg-[var(--color-status-excused-bg)] border border-[var(--color-status-excused)]/20 shadow-expressive-sm">
 <div className="text-label-small font-semibold text-[var(--color-status-excused)]">
 Excused / Other
 </div>
 <div className="text-title-large font-bold text-[var(--color-status-excused)] mt-1">
 {kpi.excused}
 </div>
 </div>
 </div>

 {/* Main Table */}
 <Card
 title="Detailed Check-in Ledger"
 subtitle="Search and filter verified student logs"
 >
 <AttendanceTable records={records} />
 </Card>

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
