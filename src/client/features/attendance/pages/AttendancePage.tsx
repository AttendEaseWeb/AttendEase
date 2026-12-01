import { motion } from "motion/react";
import React, { useEffect, useMemo, useState } from "react";
import { usePullToRefresh } from "../../../hooks/usePullToRefresh";
import { offlineCapableFetch } from "../../../utils/sync";
import { AttendanceRecord } from "../../../../shared/types/attendance";
import { AttendanceTable } from "../components/AttendanceTable";
import { ManualCheckInModal } from "../components/ManualCheckInModal";
import { Button } from "../../../components/common/Button";
import { Card } from "../../../components/common/Card";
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
      {/* Page Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-cyan-500/10 border border-m3-sys-light-outline-variant/30 dark:border-m3-sys-dark-outline-variant/30 p-6 sm:p-8">
        <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-gradient-to-br from-emerald-500/20 to-teal-500/20 rounded-full blur-3xl opacity-50 pointer-events-none" />
        
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-5">
            <div className="p-3.5 bg-m3-sys-light-surface dark:bg-m3-sys-dark-surface rounded-2xl shadow-sm border border-m3-sys-light-outline-variant/20 flex-shrink-0">
               <ClipboardCheck className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <h2 className="text-headline-medium font-bold text-m3-sys-light-on-surface dark:text-m3-sys-dark-on-surface tracking-tight">
                Attendance Log Records
              </h2>
              <p className="text-body-large text-m3-sys-light-on-surface-variant dark:text-m3-sys-dark-on-surface-variant mt-2 max-w-2xl leading-relaxed">
                Real-time verified student presence, location logs, and session activity audits.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchRecords}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Refresh
            </Button>
            
            {user?.role === "STUDENT" ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsExcuseModalOpen(true)}
                icon={<Calendar className="w-4 h-4" />}
                className="rounded-full"
              >
                Excuse Request
              </Button>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportExcel}
                  icon={<FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />}
                >
                  Excel
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportPDF}
                  icon={<FileText className="w-3.5 h-3.5 text-rose-600" />}
                >
                  PDF
                </Button>
              </>
            )}

            {(user?.role === "INSTRUCTOR" || user?.role === "ADMIN") && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsManualModalOpen(true)}
                icon={<Plus className="w-4 h-4" />}
                className="rounded-full shadow-expressive-sm"
              >
                Manual Override
              </Button>
            )}
          </div>
        </div>
      </div>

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
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 shadow-expressive-sm">
          <div className="text-label-small font-semibold text-emerald-700 dark:text-emerald-400">
            Present On-Time
          </div>
          <div className="text-title-large font-bold text-emerald-800 dark:text-emerald-300 mt-1">
            {kpi.present}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 shadow-expressive-sm">
          <div className="text-label-small font-semibold text-amber-700 dark:text-amber-400">
            Late Arrivals
          </div>
          <div className="text-title-large font-bold text-amber-800 dark:text-amber-300 mt-1">
            {kpi.late}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/20 shadow-expressive-sm">
          <div className="text-label-small font-semibold text-purple-700 dark:text-purple-400">
            Excused / Other
          </div>
          <div className="text-title-large font-bold text-purple-800 dark:text-purple-300 mt-1">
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
