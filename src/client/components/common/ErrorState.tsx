import React from "react";
import { AlertCircle } from "lucide-react";
export const ErrorState: React.FC<{ title?: string; message: string; action?: React.ReactNode }> = ({ title = "Something went wrong", message, action }) => (
  <div role="alert" className="flex flex-col items-center justify-center py-10 px-4 text-center rounded-[var(--radius-lg)] bg-[var(--color-error-container)] border border-[var(--color-error)]/30">
    <AlertCircle className="w-7 h-7 text-[var(--color-on-error-container)] mb-2" aria-hidden="true" />
    <h3 className="text-title-small font-bold text-[var(--color-on-error-container)]">{title}</h3>
    <p className="mt-1 text-body-small text-[var(--color-on-error-container)] max-w-sm">{message}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
