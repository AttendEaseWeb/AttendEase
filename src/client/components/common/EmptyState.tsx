import React from "react";
import { Inbox } from "lucide-react";

/** Compact empty state: translucent glass card, tinted icon chip, optional CTA. */
export const EmptyState: React.FC<{ title: string; description?: string; action?: React.ReactNode }> = ({ title, description, action }) => (
  <div className="glass-card rounded-[var(--radius-lg)] flex flex-col items-center justify-center py-6 px-5 text-center">
    <div
      className="w-10 h-10 rounded-[var(--radius-md)] border flex items-center justify-center mb-2.5"
      style={{
        backgroundColor: "var(--color-accent-tint)",
        borderColor: "var(--color-accent-border)",
        color: "var(--color-primary)",
      }}
    >
      <Inbox className="w-5 h-5" aria-hidden="true" />
    </div>
    <h3 className="font-display text-[0.9375rem] font-bold text-[var(--color-on-surface)]">{title}</h3>
    {description && (
      <p className="mt-1 italic font-normal text-[0.8125rem] leading-4 text-[var(--color-text-muted)] max-w-sm">
        {description}
      </p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);
