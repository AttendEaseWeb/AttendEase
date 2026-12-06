import React from "react";
import { Inbox } from "lucide-react";
export const EmptyState: React.FC<{ title: string; description?: string; action?: React.ReactNode }> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
    <div className="w-14 h-14 rounded-2xl bg-[var(--color-primary-container)] flex items-center justify-center mb-4">
      <Inbox className="w-7 h-7 text-[var(--color-primary)]" aria-hidden="true" />
    </div>
    <h3 className="text-title-small text-[var(--color-on-surface)] font-bold">{title}</h3>
    {description && <p className="mt-1 text-body-small text-[var(--color-text-muted)] max-w-sm">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);
