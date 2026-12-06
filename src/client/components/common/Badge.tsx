import React from "react";

export interface BadgeProps {
  children: React.ReactNode;
  variant?: "emerald" | "amber" | "rose" | "indigo" | "slate" | "purple" | "success" | "primary";
  size?: "sm" | "md";
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ children, variant = "indigo", size = "sm", className = "" }) => {
  const tones: Record<string, { fg: string; bg: string; border: string }> = {
    emerald: { fg: "var(--color-status-present)", bg: "var(--color-status-present-bg)", border: "transparent" },
    success: { fg: "var(--color-status-present)", bg: "var(--color-status-present-bg)", border: "transparent" },
    amber: { fg: "var(--color-status-late)", bg: "var(--color-status-late-bg)", border: "transparent" },
    rose: { fg: "var(--color-status-absent)", bg: "var(--color-status-absent-bg)", border: "transparent" },
    indigo: { fg: "var(--color-on-primary-container)", bg: "var(--color-primary-container)", border: "transparent" },
    primary: { fg: "var(--color-on-primary-container)", bg: "var(--color-primary-container)", border: "transparent" },
    purple: { fg: "var(--color-on-secondary-container)", bg: "var(--color-secondary-container)", border: "transparent" },
    slate: { fg: "var(--color-on-surface-variant)", bg: "var(--color-surface-variant)", border: "transparent" },
  };
  const t = tones[variant] || tones.indigo;
  const sizeStyles = { sm: "px-2.5 py-1 text-[0.8125rem] font-semibold", md: "px-3 py-1 text-sm font-semibold" };
  return (
    <span className={`inline-flex items-center rounded-[var(--radius-pill)] border whitespace-nowrap ${sizeStyles[size]} ${className}`} style={{ color: t.fg, backgroundColor: t.bg, borderColor: t.border }}>
      {children}
    </span>
  );
};
