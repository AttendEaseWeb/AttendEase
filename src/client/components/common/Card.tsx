import React from "react";
import { motion } from "motion/react";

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
    <motion.div
      id={id}
      whileHover={hoverable ? { y: -3 } : undefined}
      transition={{ type: "spring", stiffness: 360, damping: 28 }}
      className={`${
        variant === "outlined"
          ? "bg-[var(--color-surface)] border border-[var(--color-outline)]"
          : "surface-card"
      } rounded-[var(--radius-lg)] p-4 sm:p-5 transition-[box-shadow] duration-[var(--motion-base)] ease-[var(--ease-ios)] ${
        hoverable ? "hover:shadow-[var(--card-highlight),var(--elevation-2)]" : ""
      } ${className}`}
    >
      {(title || action) && (
        <div className="mb-4 pb-3.5 relative">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              {title && <h2 className="text-title-large font-display font-bold text-[var(--color-on-surface)]">{title}</h2>}
              {subtitle && <p className="text-body-medium font-normal text-[var(--color-text-muted)] mt-0.5">{subtitle}</p>}
            </div>
            {action && <div className="shrink-0">{action}</div>}
          </div>
          <hr className="divider-fade absolute bottom-0 inset-x-0" aria-hidden="true" />
        </div>
      )}
      <div className="text-body-medium text-[var(--color-on-surface)]">{children}</div>
    </motion.div>
  );
};
