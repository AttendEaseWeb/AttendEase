import { fetchJsonWithTimeout, getEmptyStateCopy } from "../../../utils/viewState";
import { clearAppBadge, setAppBadge } from "../../../utils/appBadge";
import { offlineCapableFetch } from "../../../utils/sync";
import { motion } from "motion/react";
import React, { useEffect, useState } from "react";
import { DashboardStats } from "../components/DashboardStats";
import { Card } from "../../../components/common/Card";
import { Button } from "../../../components/common/Button";
import { Badge } from "../../../components/common/Badge";
import { StatCard } from "../../../components/common/StatCard";
import { Avatar } from "../../../components/common/Avatar";
import { StatusChip } from "../../../components/common/StatusChip";
import { ErrorState } from "../../../components/common/ErrorState";
import { Skeleton, StatCardSkeleton } from "../../../components/common/Skeleton";
import { EmptyState } from "../../../components/common/EmptyState";
import { useScrollCollapsed } from "../../../hooks/useScrollCollapsed";
import { AttendanceStats, ExcuseRequest } from "../../../../shared/types/attendance";
import { ClassSession } from "../../../../shared/types/class";
import { useAuth } from "../../../context/AuthContext";
import { CheckCircle2, FileText, XCircle, CalendarDays, Clock3, ChevronRight } from "lucide-react";

interface DashboardPageProps {
  onNavigateToTab: (tab: string) => void;
}

const greetingFor = (hour: number) =>
  hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

const M3_EASE = [0.2, 0, 0, 1] as const;

const dashContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const dashSection = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: M3_EASE } },
};

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigateToTab }) => {
  const { user } = useAuth();
  const isCollapsed = useScrollCollapsed();
  const [stats, setStats] = useState<AttendanceStats | null>(null);
  const [activeSessions, setActiveSessions] = useState<ClassSession[]>([]);
  const [inboxExcuses, setInboxExcuses] = useState<ExcuseRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  useEffect(() => {
    void fetchDashboardData();
    const handleRefresh = () => void fetchDashboardData();
    window.addEventListener("attendease:synced", handleRefresh);
    window.addEventListener("attendance-updated", handleRefresh);
    return () => {
      window.removeEventListener("attendease:synced", handleRefresh);
      window.removeEventListener("attendance-updated", handleRefresh);
    };
  }, [user]);

  const handleStatus = async (id: string, status: "APPROVED" | "REJECTED") => {
    try {
      const res = await offlineCapableFetch(`/api/excuses/${id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setInboxExcuses((prev) => prev.map((e) => (e.id === id ? { ...e, status } : e)));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchDashboardData = async () => {
    setIsLoading(true);
    setDashboardError(null);
    try {
      const studentIdParam = user?.role === "STUDENT" ? `?studentId=${user.id}` : "";
      const canReviewExcuses = user?.role === "INSTRUCTOR" || user?.role === "ADMIN";
      // /api/attendance/stats rejects unscoped INSTRUCTOR requests with 403; skip for instructors.
      const shouldFetchStats = user?.role !== "INSTRUCTOR";
      const [statsData, sessionsData, inboxData] = await Promise.all([
        shouldFetchStats
          ? fetchJsonWithTimeout<AttendanceStats>(`/api/attendance/stats${studentIdParam}`)
          : Promise.resolve(null),
        fetchJsonWithTimeout<ClassSession[]>("/api/sessions"),
        canReviewExcuses && user?.id
          ? fetchJsonWithTimeout<ExcuseRequest[]>(`/api/excuses/instructor/${user.id}`)
          : Promise.resolve([] as ExcuseRequest[]),
      ]);

      setStats(statsData);
      setActiveSessions(
        sessionsData.filter((s) => s.status === "ACTIVE" || s.status === "UPCOMING"),
      );
      setInboxExcuses(inboxData);
    } catch (err: any) {
      console.error("Failed to load dashboard metrics:", err);
      setDashboardError(
        err?.message || "Could not load dashboard data. Check your connection and try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const pendingExcuses = inboxExcuses.filter((excuse) => excuse.status === "PENDING");
  const recentAbsences = (stats?.recentActivity || []).filter((r) => r.status === "ABSENT").slice(0, 4);

  useEffect(() => {
    setAppBadge(pendingExcuses.length);
    return () => clearAppBadge();
  }, [pendingExcuses.length]);

  const roleVariant = user?.role === "ADMIN" ? "rose" : user?.role === "INSTRUCTOR" ? "indigo" : "success";

  return (
    <motion.div
      className="space-y-5"
      variants={dashContainer}
      initial="hidden"
      animate="show"
    >
      {/* Large Greeting Header */}
      <motion.section variants={dashSection} className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1
            className="origin-left font-display text-[1.5rem] leading-8 font-extrabold tracking-tight text-gradient truncate transform-gpu transition-[transform,opacity] duration-[var(--motion-base)] ease-[var(--ease-ios)]"
            style={{
              transform: isCollapsed ? "scale(0.84) translate3d(0, -2px, 0)" : "scale(1) translate3d(0, 0, 0)",
              opacity: isCollapsed ? 0.55 : 1,
            }}
          >
            {greetingFor(new Date().getHours())}, {user?.name?.split(" ")[0] || "there"}
          </h1>
          <div
            className={`mt-1 flex items-center gap-2 flex-wrap transition-[transform,opacity] duration-[var(--motion-base)] ease-[var(--ease-ios)] ${
              isCollapsed ? "opacity-0 -translate-y-1" : "opacity-100 translate-y-0"
            }`}
          >
            <Badge variant={roleVariant} size="sm" className="capitalize">
              {user?.role?.toLowerCase()}
            </Badge>
            <span className="text-[0.875rem] leading-5 text-[var(--color-text-muted)]">
              {new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
            </span>
          </div>
        </div>
      </motion.section>

      {dashboardError && (
        <ErrorState
          message={dashboardError}
          action={
            <Button size="sm" variant="secondary" className="rounded-[var(--radius-pill)]" onClick={fetchDashboardData}>
              Retry
            </Button>
          }
        />
      )}

      {isLoading && (
        <div role="status" aria-label="Loading dashboard" className="space-y-4">
          <Skeleton className="h-44 w-full rounded-[var(--radius-lg)]" />
          <div className="grid grid-cols-2 gap-3">
            <StatCardSkeleton />
            <StatCardSkeleton />
          </div>
        </div>
      )}

      {/* Today / active sessions */}
      {!isLoading && !dashboardError && (
      <motion.div variants={dashSection}>
      <Card title={user?.role === "STUDENT" ? "Upcoming sessions" : "Today"} subtitle="Sessions ready for attendance">
        {activeSessions.length === 0 ? (() => {
          const todayCopy = getEmptyStateCopy("dashboardToday", user?.role);
          return (
            <EmptyState
              icon={<CalendarDays className="w-6 h-6" aria-hidden="true" />}
              title={todayCopy.title}
              description={todayCopy.description}
              action={
                todayCopy.actionLabel ? (
                  <Button
                    size="sm"
                    variant="primary"
                    className="rounded-[var(--radius-pill)]"
                    onClick={() => onNavigateToTab("events")}
                  >
                    {todayCopy.actionLabel}
                  </Button>
                ) : undefined
              }
            />
          );
        })() : (
          <ul className="divide-fade" aria-live="polite">
            {activeSessions.map((session, index) => (
              <li
                key={session.id}
                className="stagger-item min-w-0 min-h-14 py-3 first:pt-0 last:pb-0 px-2 -mx-2 rounded-[var(--radius-sm)] hover:bg-[var(--color-surface-2)]/50 transition-colors flex items-center justify-between gap-3"
                style={{ "--stagger": Math.min(index, 7) } as React.CSSProperties}
              >
                <div className="min-w-0">
                  <h3 className="text-[0.9375rem] font-bold text-[var(--color-on-surface)] truncate">
                    {session.title}
                  </h3>
                  <p className="text-[0.8125rem] leading-4 text-[var(--color-text-muted)] flex items-center gap-1.5 mt-0.5 truncate tabular-nums">
                    <CalendarDays className="w-3.5 h-3.5 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
                    <span className="truncate">{session.sectionName} · {session.startTime}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={session.status === "ACTIVE" ? "success" : "info"}>
                    {session.status}
                  </Badge>
                  <Button
                    size="sm"
                    variant="tonal"
                    className="rounded-[var(--radius-pill)]"
                    onClick={() => onNavigateToTab(user?.role === "STUDENT" ? "attendance" : "events")}
                  >
                    <span>{user?.role === "STUDENT" ? "View" : "Take attendance"}</span>
                    <ChevronRight className="w-3.5 h-3.5 -mr-1 opacity-75" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      </motion.div>
      )}

      {!isLoading && !dashboardError && user?.role !== "STUDENT" && <DashboardStats stats={stats} />}

      {/* Student quick stats (using StatCard with diagonal wash, no thick left border) */}
      {!isLoading && !dashboardError && user?.role === "STUDENT" && stats && ![stats.totalPresent, stats.totalAbsent].some(Boolean) && (
        <p className="text-[0.875rem] text-[var(--color-text-muted)]">No data yet</p>
      )}
      {!isLoading && !dashboardError && user?.role === "STUDENT" && stats && [stats.totalPresent, stats.totalAbsent].some(Boolean) && (
        <div className="grid grid-cols-2 gap-3">
          <StatCard
            title="Present"
            value={stats.totalPresent || 0}
            icon={<CheckCircle2 className="w-4 h-4" />}
            color="emerald"
          />
          <StatCard
            title="Absent"
            value={stats.totalAbsent || 0}
            icon={<XCircle className="w-4 h-4" />}
            color="rose"
          />
        </div>
      )}

      {/* Recent absences for students */}
      {!isLoading && !dashboardError && user?.role === "STUDENT" && stats && (
        <Card title="Recent absences" subtitle="Records that may need an excuse">
          {recentAbsences.length === 0 ? (
            <EmptyState title="No absences" description="Nice — you have no recent absences." />
          ) : (
            <ul className="divide-fade">
              {recentAbsences.map((record, index) => (
                <li
                  key={record.id}
                  className="stagger-item flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 min-h-14"
                  style={{ "--stagger": Math.min(index, 7) } as React.CSSProperties}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-9 h-9 rounded-[14px] border inline-flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: "var(--color-danger-tint)",
                        borderColor: "var(--color-danger-border)",
                        color: "var(--color-status-absent)",
                      }}
                    >
                      <XCircle className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--color-on-surface)] truncate">
                        {record.subject || record.sectionName}
                      </div>
                      <div className="text-body-small text-[var(--color-text-muted)] flex items-center gap-1.5 tabular-nums">
                        <Clock3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{new Date(record.checkInTime).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                  <StatusChip status="ABSENT" />
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {/* Pending excuse inbox */}
      {(user?.role === "INSTRUCTOR" || user?.role === "ADMIN") && pendingExcuses.length > 0 && (
        <Card title="Pending excuse requests" subtitle="Review student-submitted absences">
          <div className="divide-fade">
            {pendingExcuses.map((excuse, index) => (
              <div
                key={excuse.id}
                className="stagger-item py-3.5 first:pt-0 last:pb-0 min-h-14 flex flex-col md:flex-row md:items-center justify-between gap-3"
                style={{ "--stagger": Math.min(index, 7) } as React.CSSProperties}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Avatar name={excuse.studentName} size="md" />
                  <div className="min-w-0">
                    <h4 className="font-display font-bold text-[var(--color-on-surface)] truncate">{excuse.studentName}</h4>
                    <p className="text-body-small text-[var(--color-text-muted)] flex items-center gap-1.5 mt-0.5 tabular-nums">
                      <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{excuse.className} · {excuse.dateOfAbsence}</span>
                    </p>
                    <p className="text-body-small mt-1 text-[var(--color-on-surface)]">
                      <span className="font-semibold text-[var(--color-text-muted)]">Reason:</span>{" "}
                      <span className="italic">&ldquo;{excuse.reason}&rdquo;</span>
                    </p>
                    {excuse.evidenceDataUrl && (
                      <Badge variant="info" className="mt-2">Evidence attached</Badge>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="rounded-[var(--radius-pill)]"
                    onClick={() => handleStatus(excuse.id, "APPROVED")}
                    icon={<CheckCircle2 className="w-4 h-4 text-[var(--color-status-present)]" />}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    className="rounded-[var(--radius-pill)]"
                    onClick={() => handleStatus(excuse.id, "REJECTED")}
                    icon={<XCircle className="w-4 h-4" />}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </motion.div>
  );
};
