import { motion, AnimatePresence } from "motion/react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { usePullToRefresh } from "../../../hooks/usePullToRefresh";
import { AttendanceRecord } from "../../../../shared/types/attendance";
import { AttendanceTable } from "../components/AttendanceTable";
import { ManualCheckInModal } from "../components/ManualCheckInModal";
import { Button } from "../../../components/common/Button";
import { StatCard } from "../../../components/common/StatCard";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageHeader } from "../../../components/layout/PageHeader";
import {
  LedgerRowSkeleton,
  StatCardSkeleton,
} from "../../../components/common/Skeleton";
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
  ClipboardCheck,
} from "lucide-react";
import { ExcuseRequestModal } from "../components/ExcuseRequestModal";
import { exportToExcel, exportToPDF } from "../../../utils/exportUtils";
import {
  computeAttendanceTodayStats,
  fetchJsonWithTimeout,
  getEmptyStateCopy,
  resolveCollectionViewState,
} from "../../../utils/viewState";

const IOS_EASE = [0.2, 0, 0, 1] as const;

export const AttendancePage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useNotification();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isExcuseModalOpen, setIsExcuseModalOpen] = useState(false);

  const fetchRecords = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const studentParam =
        user?.role === "STUDENT" ? `?studentId=${user.id}` : "";
      const data = await fetchJsonWithTimeout<AttendanceRecord[]>(
        `/api/attendance${studentParam}`,
      );
      setRecords(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message || "Could not load attendance logs.");
    } finally {
      setIsLoading(false);
    }
  }, [user?.id, user?.role]);

  useEffect(() => {
    void fetchRecords();
    const handleUpdate = () => void fetchRecords();
    window.addEventListener("attendance-updated", handleUpdate);
    window.addEventListener("attendease:synced", handleUpdate);
    return () => {
      window.removeEventListener("attendance-updated", handleUpdate);
      window.removeEventListener("attendease:synced", handleUpdate);
    };
  }, [fetchRecords]);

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

  const todayStats = useMemo(
    () => computeAttendanceTodayStats(records),
    [records],
  );

  const viewStatus = resolveCollectionViewState({
    isLoading,
    error,
    totalCount: records.length,
  });
  const emptyCopy = getEmptyStateCopy("attendance", user?.role);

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
              aria-label="Submit excuse"
              className="rounded-[var(--radius-pill)] max-[360px]:px-0 max-[360px]:w-11 max-[360px]:gap-0"
            >
              <span className="hidden min-[361px]:inline">Excuse</span>
            </Button>
          ) : undefined
        }
        menu={[
          {
            label: "Refresh",
            icon: <RefreshCw className="w-4 h-4" aria-hidden="true" />,
            onClick: () => void fetchRecords(),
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

      {/* Compact stats: exact skeleton dimensions during loading, real 0/count values once loaded */}
      {viewStatus === "loading" ? (
        <div
          role="status"
          aria-label="Loading attendance stats"
          className="grid grid-cols-2 gap-3 sm:gap-4"
        >
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : viewStatus === "error" ? null : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <StatCard
            title="Present today"
            value={todayStats.presentToday}
            subtitle="Recorded today"
            icon={<CheckCircle2 className="w-4 h-4" />}
            color="emerald"
          />
          <StatCard
            title="Absent / late today"
            value={todayStats.absentOrLateToday}
            subtitle="Recorded today"
            icon={<Clock className="w-4 h-4" />}
            color="amber"
          />
        </div>
      )}

      {/* Main Ledger */}
      <section aria-label="Attendance ledger" className="space-y-3">
        {viewStatus === "ready" && (
          <h2 className="text-[0.875rem] font-semibold text-[var(--color-text-muted)]">
            Attendance ledger
          </h2>
        )}

        {viewStatus === "loading" && (
          <div role="status" aria-label="Loading attendance ledger" className="space-y-3">
            <LedgerRowSkeleton />
            <LedgerRowSkeleton />
            <LedgerRowSkeleton />
          </div>
        )}

        {viewStatus === "error" && (
          <ErrorState
            title="Could not load attendance"
            message={error || "Failed to fetch attendance logs."}
            action={
              <Button
                variant="secondary"
                size="sm"
                className="rounded-[var(--radius-pill)]"
                onClick={() => void fetchRecords()}
              >
                Retry
              </Button>
            }
          />
        )}

        {viewStatus === "empty" && (
          <EmptyState
            icon={<ClipboardCheck className="w-6 h-6" aria-hidden="true" />}
            title={emptyCopy.title}
            description={emptyCopy.description}
          />
        )}

        {viewStatus === "ready" && <AttendanceTable records={records} />}
      </section>

      {/* Manual Entry Modal */}
      <ManualCheckInModal
        isOpen={isManualModalOpen}
        onClose={() => setIsManualModalOpen(false)}
        onSuccess={() => void fetchRecords()}
      />
      <ExcuseRequestModal
        isOpen={isExcuseModalOpen}
        onClose={() => setIsExcuseModalOpen(false)}
      />
    </motion.div>
  );
};
