import React from "react";
import { CheckCircle2, Clock, XCircle, FileText } from "lucide-react";

export type AttendanceStatus = "PRESENT" | "LATE" | "ABSENT" | "EXCUSED";

const config: Record<AttendanceStatus, { label: string; icon: React.ElementType; fg: string; bg: string; border: string }> = {
  PRESENT: {
    label: "Present",
    icon: CheckCircle2,
    fg: "var(--color-status-present)",
    bg: "var(--color-status-present-tint)",
    border: "var(--color-status-present-border)",
  },
  LATE: {
    label: "Late",
    icon: Clock,
    fg: "var(--color-status-late)",
    bg: "var(--color-status-late-tint)",
    border: "var(--color-status-late-border)",
  },
  ABSENT: {
    label: "Absent",
    icon: XCircle,
    fg: "var(--color-status-absent)",
    bg: "var(--color-status-absent-tint)",
    border: "var(--color-status-absent-border)",
  },
  EXCUSED: {
    label: "Excused",
    icon: FileText,
    fg: "var(--color-status-excused)",
    bg: "var(--color-status-excused-tint)",
    border: "var(--color-status-excused-border)",
  },
};

export const StatusChip: React.FC<{ status: AttendanceStatus; className?: string }> = ({ status, className = "" }) => {
  const c = config[status];
  const Icon = c.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-pill)] border text-label-small font-semibold whitespace-nowrap ${className}`}
      style={{ color: c.fg, backgroundColor: c.bg, borderColor: c.border }}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{c.label}</span>
    </span>
  );
};
