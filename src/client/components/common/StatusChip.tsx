import React from "react";
import { CheckCircle2, Clock, XCircle, FileText } from "lucide-react";

export type AttendanceStatus = "PRESENT" | "LATE" | "ABSENT" | "EXCUSED";

const config: Record<AttendanceStatus, { label: string; icon: React.ElementType; fg: string; bg: string }> = {
  PRESENT: { label: "Present", icon: CheckCircle2, fg: "var(--color-status-present)", bg: "var(--color-status-present-bg)" },
  LATE: { label: "Late", icon: Clock, fg: "var(--color-status-late)", bg: "var(--color-status-late-bg)" },
  ABSENT: { label: "Absent", icon: XCircle, fg: "var(--color-status-absent)", bg: "var(--color-status-absent-bg)" },
  EXCUSED: { label: "Excused", icon: FileText, fg: "var(--color-status-excused)", bg: "var(--color-status-excused-bg)" },
};

export const StatusChip: React.FC<{ status: AttendanceStatus; className?: string }> = ({ status, className = "" }) => {
  const c = config[status];
  const Icon = c.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-pill)] text-label-small font-semibold ${className}`}
      style={{ color: c.fg, backgroundColor: c.bg }}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{c.label}</span>
    </span>
  );
};
