import React from "react";
import { CheckCircle2, Info, XCircle } from "lucide-react";

export const Toast: React.FC<{ message: string; kind?: "info" | "success" | "error" }> = ({ message, kind = "info" }) => {
  const tone =
    kind === "success"
      ? { fg: "var(--color-status-present)", bg: "var(--color-status-present-bg)", Icon: CheckCircle2 }
      : kind === "error"
        ? { fg: "var(--color-status-absent)", bg: "var(--color-status-absent-bg)", Icon: XCircle }
        : { fg: "var(--color-primary)", bg: "var(--color-primary-container)", Icon: Info };
  const Icon = tone.Icon;
  return (
    <div
      role="status"
      className="flex items-center gap-3 px-4 py-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--card-highlight),var(--elevation-2)] text-body-small text-[var(--color-on-surface)]"
    >
      <span className="w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0" style={{ backgroundColor: tone.bg, color: tone.fg }}>
        <Icon className="w-4 h-4" aria-hidden="true" />
      </span>
      <span>{message}</span>
    </div>
  );
};
