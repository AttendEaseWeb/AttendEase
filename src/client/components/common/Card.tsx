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

export const Card: React.FC<CardProps> = ({ children, className = "", title, subtitle, action, id, variant = "filled", hoverable = false }) => {
  return (
    <div
      id={id}
      className={`${variant === "outlined" ? "bg-transparent border border-[var(--color-border)]" : "bg-[var(--color-surface)] border border-[var(--color-border)] shadow-[var(--card-highlight),var(--elevation-1)]"} rounded-[var(--radius-md)] p-5 sm:p-6 transition-[border-color,box-shadow,transform] duration-[var(--motion-base)] ${hoverable ? "hover:border-[var(--color-primary)] hover:shadow-[var(--card-highlight),var(--shadow-glow)]" : ""} ${className}`}
    >
      {(title || action) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-5 pb-4 border-b border-[var(--color-border)] gap-3">
          <div>
            {title && <h2 className="text-title-large text-[var(--color-on-surface)]">{title}</h2>}
            {subtitle && <p className="text-body-medium text-[var(--color-text-muted)] mt-1">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className="text-body-medium text-[var(--color-on-surface)]">{children}</div>
    </div>
  );
};
