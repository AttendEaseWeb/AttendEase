import React from "react";
import { AlertCircle } from "lucide-react";

export const ErrorState: React.FC<{ title?: string; message: string; action?: React.ReactNode }> = ({
  title = "Something went wrong",
  message,
  action,
}) => (
  <div
    role="alert"
    className="flex flex-col items-center justify-center py-8 px-5 text-center rounded-[var(--radius-lg)] glass-card border border-[var(--color-danger-border)]"
    style={{ backgroundImage: "linear-gradient(135deg, var(--color-danger-wash) 0%, transparent 65%)" }}
  >
    <span
      className="w-11 h-11 rounded-[var(--radius-md)] border inline-flex items-center justify-center mb-3"
      style={{
        backgroundColor: "var(--color-danger-tint)",
        borderColor: "var(--color-danger-border)",
        color: "var(--color-status-absent)",
      }}
    >
      <AlertCircle className="w-6 h-6" aria-hidden="true" />
    </span>
    <h3 className="text-title-small font-bold text-[var(--color-on-surface)]">{title}</h3>
    <p className="mt-1 text-body-small text-[var(--color-text-muted)] max-w-sm">{message}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
