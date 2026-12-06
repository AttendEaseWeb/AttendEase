import React from "react";

export interface CardProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  id?: string;
  variant?: "filled" | "outlined";
  hoverable?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = "",
  title,
  subtitle,
  action,
  id,
  variant = "filled",
  hoverable = false,
}) => {
  return (
    <div
      id={id}
      className={`${
        variant === "outlined"
          ? "bg-transparent border border-[var(--glass-border)] shadow-[var(--card-highlight)]"
          : "glass-card"
      } rounded-[var(--radius-lg)] p-4 sm:p-5 transition-[transform,opacity] duration-[var(--motion-base)] ease-[var(--ease-ios)] ${
        hoverable ? "hover:-translate-y-0.5 hover:shadow-[var(--card-highlight),var(--shadow-float)]" : ""
      } ${className}`}
    >
      {(title || action) && (
        <div className="mb-4 pb-3.5 relative">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              {title && <h2 className="text-title-large text-[var(--color-on-surface)]">{title}</h2>}
              {subtitle && <p className="text-body-medium text-[var(--color-text-muted)] mt-0.5">{subtitle}</p>}
            </div>
            {action && <div className="shrink-0">{action}</div>}
          </div>
          <hr className="divider-fade absolute bottom-0 inset-x-0" aria-hidden="true" />
        </div>
      )}
      <div className="text-body-medium text-[var(--color-on-surface)]">{children}</div>
    </div>
  );
};
