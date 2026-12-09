import React from "react";
import { Inbox, SearchX } from "lucide-react";

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  variant?: "empty" | "no-results";
  className?: string;
}

/**
 * Reusable empty & no-results card:
 * - Icon inside a subtle teal-tinted circle
 * - Title (16px semibold)
 * - Description (14px readable contrast)
 * - Optional primary or secondary action
 */
export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  action,
  icon,
  variant = "empty",
  className = "",
}) => {
  const defaultIcon =
    variant === "no-results" ? (
      <SearchX className="w-6 h-6" aria-hidden="true" />
    ) : (
      <Inbox className="w-6 h-6" aria-hidden="true" />
    );

  return (
    <div
      data-empty-variant={variant}
      className={`glass-card rounded-[var(--radius-lg)] flex flex-col items-center justify-center py-7 px-5 text-center ${className}`}
    >
      <div
        className="w-12 h-12 rounded-full border inline-flex items-center justify-center mb-3 shrink-0"
        style={{
          backgroundColor: "var(--color-accent-tint)",
          borderColor: "var(--color-accent-border)",
          color: "var(--color-primary)",
        }}
        aria-hidden="true"
      >
        {icon ?? defaultIcon}
      </div>
      <h3 className="font-display text-[1rem] leading-6 font-semibold text-[var(--color-on-surface)]">
        {title}
      </h3>
      {description && (
        <p className="mt-1 text-[0.875rem] leading-5 font-normal text-[var(--color-on-surface-variant)] max-w-sm">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};
