import React from "react";
import { Inbox } from "lucide-react";
export const EmptyState: React.FC<{ title: string; description?: string; action?: React.ReactNode }> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
    <div className="w-12 h-12 rounded-full bg-[var(--color-surface-variant)] flex items-center justify-center mb-3">
      <Inbox className="w-6 h-6 text-[var(--color-on-surface-variant)]" aria-hidden="true" />
    </div>
    <h3 className="text-title-small text-[var(--color-on-surface)] font-semibold">{title}</h3>
    {description && <p className="mt-1 text-body-small text-[var(--color-on-surface-variant)] max-w-sm">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);
