import { offlineCapableFetch } from "../../../utils/sync";
import { clearAppBadge, setAppBadge } from "../../../utils/appBadge";
import { motion } from "motion/react";
import React, { useEffect, useState } from "react";
import { DashboardStats } from "../components/DashboardStats";
import { Card } from "../../../components/common/Card";
import { Button } from "../../../components/common/Button";
import { Badge } from "../../../components/common/Badge";
import { Skeleton } from "../../../components/common/Skeleton";
import { EmptyState } from "../../../components/common/EmptyState";
import { AttendanceStats } from "../../../../shared/types/attendance";
import { ExcuseRequest } from "../../../../shared/types/attendance";
import { ClassSession } from "../../../../shared/types/class";
import { useAuth } from "../../../context/AuthContext";
import { CheckCircle2, FileText, XCircle, CalendarDays, Clock3 } from "lucide-react";

interface DashboardPageProps {
  onNavigateToTab: (tab: string) => void;
}

const greetingFor = (hour: number) =>
  hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigateToTab }) => {
  const { user } = useAuth();
  const [stats, setStats] = useState<AttendanceStats | null>(null);
  const [activeSessions, setActiveSessions] = useState<ClassSession[]>([]);
  const [inboxExcuses, setInboxExcuses] = useState<ExcuseRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardData();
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
      const [statsRes, sessionsRes, inboxRes] = await Promise.all([
        offlineCapableFetch(`/api/attendance/stats${studentIdParam}`),
        offlineCapableFetch("/api/sessions"),
        canReviewExcuses ? offlineCapableFetch(`/api/excuses/instructor/${user.id}`) : Promise.resolve(null),
      ]);

      if (statsRes.ok) setStats(await statsRes.json());
      if (sessionsRes.ok) {
        const sessionsData = await sessionsRes.json();
        setActiveSessions(sessionsData.filter((s: ClassSession) => s.status === "ACTIVE" || s.status === "UPCOMING"));
      }
      if (inboxRes?.ok) setInboxExcuses(await inboxRes.json());
    } catch (err) {
      console.error("Failed to load dashboard metrics:", err);
      setDashboardError("Could not load dashboard data. Check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const pendingExcuses = inboxExcuses.filter((excuse) => excuse.status === "PENDING");
  const recentAbsences = (stats?.recentActivity || []).filter((r) => r.status === "ABSENT").slice(0, 4);
  const rate = stats?.attendanceRate ?? 0;
  const ringRadius = 26;
  const ringLength = 2 * Math.PI * ringRadius;

  useEffect(() => {
    setAppBadge(pendingExcuses.length);
    return () => clearAppBadge();
  }, [pendingExcuses.length]);

  return (
    <motion.div className="space-y-6" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: "easeOut" }}>
      {/* Compact greeting */}
      <section className="relative overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-7 shadow-[var(--card-highlight),var(--shadow-glow)]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-[var(--color-primary-container)] px-3 py-1 text-label-medium font-semibold text-[var(--color-on-primary-container)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]" aria-hidden="true" />
              <span className="capitalize">{user?.role?.toLowerCase()}</span>
              <span aria-hidden="true">·</span>
              <span>{new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span>
            </div>
            <h1 className="text-display-small font-bold tracking-tight text-[var(--color-on-surface)] break-words">
              {greetingFor(new Date().getHours())}, {user?.name?.split(" ")[0] || "there"}
            </h1>
            <p className="text-body-medium text-[var(--color-text-muted)] max-w-xl">
              {user?.role === "STUDENT"
                ? "Your attendance at a glance, plus anything that needs a follow-up."
                : "Here is what needs your attention today."}
            </p>
          </div>

          {stats && (
            <div className="flex items-center gap-4 shrink-0 rounded-[var(--radius-md)] bg-[var(--color-surface-2)] border border-[var(--color-border)] p-4">
              <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90" role="img" aria-label={`Attendance rate ${rate}%`}>
                <circle cx="32" cy="32" r={ringRadius} fill="none" stroke="var(--color-border)" strokeWidth="6" />
                <motion.circle
                  cx="32" cy="32" r={ringRadius} fill="none" stroke="var(--color-primary)" strokeWidth="6" strokeLinecap="round"
                  strokeDasharray={ringLength}
                  initial={{ strokeDashoffset: ringLength }}
                  animate={{ strokeDashoffset: ringLength - (Math.min(100, Math.max(0, rate)) / 100) * ringLength }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                />
              </svg>
              <div>
                <div className="text-label-medium font-semibold text-[var(--color-text-muted)]">Attendance rate</div>
                <div className="text-title-large font-bold text-[var(--color-on-surface)]">{rate}%</div>
              </div>
            </div>
          )}
        </div>
      </section>

      {dashboardError && (
        <div role="alert" className="rounded-2xl border border-[var(--color-error)]/30 bg-[var(--color-error-container)] p-4 text-body-medium text-[var(--color-on-error-container)]">
          {dashboardError}
        </div>
      )}

      {isLoading && (
        <div role="status" aria-label="Loading dashboard" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-32 w-full sm:col-span-2" />
          <Skeleton className="h-32 w-full sm:col-span-2" />
        </div>
      )}

      {/* Admin / teacher overview */}
      {user?.role !== "STUDENT" && <DashboardStats stats={stats} />}

      {/* Student quick stats */}
      {user?.role === "STUDENT" && stats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Present", value: stats.totalPresent, tone: "present" },
            { label: "Late", value: stats.totalLate, tone: "late" },
            { label: "Absent", value: stats.totalAbsent, tone: "absent" },
            { label: "Excused", value: stats.totalExcused, tone: "excused" },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-[var(--radius-md)] border border-[var(--color-border)] border-l-4 bg-[var(--color-surface)] p-4 shadow-[var(--card-highlight),var(--elevation-1)]"
              style={{ borderLeftColor: `var(--color-status-${item.tone}-accent)` }}
            >
              <div className="text-label-medium font-semibold text-[var(--color-text-muted)]">{item.label}</div>
              <div className="text-title-large font-bold mt-1" style={{ color: `var(--color-status-${item.tone})` }}>{item.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Today / active sessions */}
      <Card title={user?.role === "STUDENT" ? "Upcoming sessions" : "Today"} subtitle="Sessions ready for attendance">
        {activeSessions.length === 0 ? (
          <EmptyState title="Nothing scheduled" description="Active and upcoming sessions will appear here." />
        ) : (
          <ul className="space-y-3" aria-live="polite">
            {activeSessions.map((session) => (
              <li key={session.id} className="min-w-0 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="text-title-small font-bold break-words text-[var(--color-on-surface)]">{session.title}</h3>
                    <p className="text-body-small text-[var(--color-text-muted)] break-words flex items-center gap-1.5 mt-1">
                      <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      {session.sectionName} · {session.subject} · {session.date} at {session.startTime}
                    </p>
                  </div>
                  <Badge variant={session.status === "ACTIVE" ? "success" : "primary"}>{session.status}</Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Recent absences for students */}
      {user?.role === "STUDENT" && stats && (
        <Card title="Recent absences" subtitle="Records that may need an excuse">
          {recentAbsences.length === 0 ? (
            <EmptyState title="No absences" description="Nice — you have no recent absences." />
          ) : (
            <ul className="space-y-3">
              {recentAbsences.map((record) => (
                <li key={record.id} className="flex items-start gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4 min-h-14">
                  <span className="w-9 h-9 rounded-xl bg-[var(--color-status-absent-bg)] text-[var(--color-status-absent)] inline-flex items-center justify-center shrink-0">
                    <XCircle className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--color-on-surface)]">{record.subject || record.sectionName}</div>
                    <div className="text-body-small text-[var(--color-text-muted)] flex items-center gap-1.5">
                      <Clock3 className="w-3.5 h-3.5" aria-hidden="true" />
                      {new Date(record.checkInTime).toLocaleDateString()}
                    </div>
                  </div>
                  <Badge variant="rose">Absent</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {/* Pending excuse inbox */}
      {(user?.role === "INSTRUCTOR" || user?.role === "ADMIN") && pendingExcuses.length > 0 && (
        <Card title="Pending excuse requests" subtitle="Review student-submitted absences">
          <div className="space-y-3">
            {pendingExcuses.map((excuse) => (
              <div key={excuse.id} className="p-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-2)] flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="min-w-0">
                  <h4 className="font-bold text-[var(--color-on-surface)]">{excuse.studentName}</h4>
                  <p className="text-body-small text-[var(--color-text-muted)] flex items-center gap-1.5 mt-1">
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    {excuse.className} · {excuse.dateOfAbsence}
                  </p>
                  <p className="text-body-small mt-1 text-[var(--color-on-surface)]">Reason: {excuse.reason}</p>
                  {excuse.evidenceDataUrl && <Badge variant="indigo" className="mt-2">Evidence attached</Badge>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button size="sm" variant="secondary" onClick={() => handleStatus(excuse.id, "APPROVED")} icon={<CheckCircle2 className="w-4 h-4" />}>
                    Approve
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => handleStatus(excuse.id, "REJECTED")} icon={<XCircle className="w-4 h-4" />}>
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
