import React from "react";
import { CheckCircle2, Info, XCircle } from "lucide-react";

export const Toast: React.FC<{ message: string; kind?: "info" | "success" | "error" }> = ({ message, kind = "info" }) => {
  const tone =
    kind === "success"
      ? { fg: "var(--color-status-present)", bg: "var(--color-success-tint)", border: "var(--color-success-border)", Icon: CheckCircle2 }
      : kind === "error"
        ? { fg: "var(--color-status-absent)", bg: "var(--color-danger-tint)", border: "var(--color-danger-border)", Icon: XCircle }
        : { fg: "var(--color-primary)", bg: "var(--color-accent-tint)", border: "var(--color-accent-border)", Icon: Info };
  const Icon = tone.Icon;
  return (
    <div
      role="status"
      className="flex items-center gap-3 px-4 py-3 rounded-[var(--radius-lg)] glass-strong shadow-[var(--shadow-float)] text-body-small text-[var(--color-on-surface)]"
    >
      <span
        className="w-8 h-8 rounded-[var(--radius-pill)] border inline-flex items-center justify-center shrink-0"
        style={{ backgroundColor: tone.bg, borderColor: tone.border, color: tone.fg }}
      >
        <Icon className="w-4 h-4" aria-hidden="true" />
      </span>
      <span>{message}</span>
    </div>
  );
};
