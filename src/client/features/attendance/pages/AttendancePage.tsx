import { motion, AnimatePresence } from "motion/react";
import React, { useEffect, useMemo, useState } from "react";
import { usePullToRefresh } from "../../../hooks/usePullToRefresh";
import { offlineCapableFetch } from "../../../utils/sync";
import { AttendanceRecord } from "../../../../shared/types/attendance";
import { AttendanceTable } from "../components/AttendanceTable";
import { ManualCheckInModal } from "../components/ManualCheckInModal";
import { Button } from "../../../components/common/Button";
import { StatCard } from "../../../components/common/StatCard";
import { PageHeader } from "../../../components/layout/PageHeader";
import { Skeleton } from "../../../components/common/Skeleton";
import { useAuth } from "../../../context/AuthContext";
import { useNotification } from "../../../context/NotificationContext";
import {
  Plus,
  RefreshCw,
  FileSpreadsheet,
  FileText,
  CheckCircle2,
  Clock,
  Calendar,
} from "lucide-react";
import { ExcuseRequestModal } from "../components/ExcuseRequestModal";
import { exportToExcel, exportToPDF } from "../../../utils/exportUtils";

const IOS_EASE = [0.2, 0, 0, 1] as const;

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
    window.addEventListener("attendance-updated", handleUpdate);
    return () => window.removeEventListener("attendance-updated", handleUpdate);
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
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: IOS_EASE }}
      {...ptr.handlers}
    >
      <AnimatePresence>
        {ptr.pulling && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
            className="flex justify-center"
          >
            <p
              role="status"
              className="bg-[var(--color-surface-card)] border border-[var(--color-outline)] shadow-[var(--elevation-2)] inline-flex items-center gap-2 px-4 py-1.5 rounded-[var(--radius-pill)] text-body-small text-[var(--color-on-surface)] font-medium"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[var(--color-primary)] transition-transform duration-200 ${
                  ptr.distance >= 70 ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
              {ptr.distance >= 70 ? "Release to refresh" : "Pull to refresh"}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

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
          {
            label: "Refresh",
            icon: <RefreshCw className="w-4 h-4" aria-hidden="true" />,
            onClick: fetchRecords,
          },
          ...(user?.role === "STUDENT"
            ? []
            : [
                {
                  label: "Manual override",
                  icon: <Plus className="w-4 h-4" aria-hidden="true" />,
                  onClick: () => setIsManualModalOpen(true),
                },
                {
                  label: "Export Excel",
                  icon: <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />,
                  onClick: handleExportExcel,
                },
                {
                  label: "Export PDF",
                  icon: <FileText className="w-4 h-4" aria-hidden="true" />,
                  onClick: handleExportPDF,
                },
              ]),
        ]}
      />

      {/* Compact stats: max 2 tiles, skeleton while loading, one line when empty */}
      {isLoading ? (
        <div role="status" aria-label="Loading attendance stats" className="grid grid-cols-2 gap-3">
          <Skeleton className="h-24 w-full rounded-[var(--radius-lg)]" />
          <Skeleton className="h-24 w-full rounded-[var(--radius-lg)]" />
        </div>
      ) : records.length === 0 ? (
        <p className="text-[0.875rem] text-[var(--color-text-muted)]">No attendance records yet</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <StatCard
            title="Present / on time"
            value={kpi.present}
            icon={<CheckCircle2 className="w-4 h-4" />}
            color="emerald"
          />
          <StatCard
            title="Late / absent"
            value={kpi.late + (records.length - kpi.present - kpi.late - kpi.excused)}
            icon={<Clock className="w-4 h-4" />}
            color="amber"
          />
        </div>
      )}

      {/* Main Ledger */}
      <section aria-label="Attendance ledger" className="space-y-3">
        <h2 className="text-[0.875rem] font-semibold text-[var(--color-text-muted)]">
          Attendance ledger
        </h2>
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
