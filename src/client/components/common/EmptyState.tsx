import React from "react";
import { Inbox } from "lucide-react";

/** Compact empty state: 32px icon, title, hint, one optional action. Max 160px tall. */
export const EmptyState: React.FC<{ title: string; description?: string; action?: React.ReactNode }> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-3 px-4 text-center max-h-30">
    <div className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--color-primary-container)] flex items-center justify-center mb-2">
      <Inbox className="w-5 h-5 text-[var(--color-primary)]" aria-hidden="true" />
    </div>
    <h3 className="text-[0.875rem] font-bold text-[var(--color-on-surface)]">{title}</h3>
    {description && <p className="mt-0.5 text-[0.8125rem] leading-4 text-[var(--color-text-muted)] max-w-sm">{description}</p>}
    {action && <div className="mt-3">{action}</div>}
  </div>
);
