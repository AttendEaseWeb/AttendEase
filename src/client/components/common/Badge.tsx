import React from "react";

export interface BadgeProps {
  children: React.ReactNode;
  variant?: "emerald" | "amber" | "rose" | "indigo" | "slate" | "purple" | "success" | "primary" | "info";
  size?: "sm" | "md";
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ children, variant = "indigo", size = "sm", className = "" }) => {
  const tones: Record<string, { fg: string; bg: string; border: string }> = {
    emerald: { fg: "var(--color-status-present)", bg: "var(--color-success-tint)", border: "var(--color-success-border)" },
    success: { fg: "var(--color-status-present)", bg: "var(--color-success-tint)", border: "var(--color-success-border)" },
    amber: { fg: "var(--color-status-late)", bg: "var(--color-warning-tint)", border: "var(--color-warning-border)" },
    rose: { fg: "var(--color-status-absent)", bg: "var(--color-danger-tint)", border: "var(--color-danger-border)" },
    info: { fg: "var(--color-status-excused)", bg: "var(--color-info-tint)", border: "var(--color-info-border)" },
    indigo: { fg: "var(--color-role-instructor)", bg: "var(--color-accent-tint)", border: "var(--color-accent-border)" },
    primary: { fg: "var(--color-role-instructor)", bg: "var(--color-accent-tint)", border: "var(--color-accent-border)" },
    purple: { fg: "var(--color-status-excused)", bg: "var(--color-info-tint)", border: "var(--color-info-border)" },
    slate: { fg: "var(--color-on-surface-variant)", bg: "var(--color-surface-2)", border: "var(--color-outline-variant)" },
  };
  const t = tones[variant] || tones.indigo;
  const sizeStyles = { sm: "px-2.5 py-0.5 text-[0.8125rem] font-semibold", md: "px-3 py-1 text-sm font-semibold" };
  return (
    <span
      className={`inline-flex items-center rounded-[var(--radius-pill)] border whitespace-nowrap ${sizeStyles[size]} ${className}`}
      style={{ color: t.fg, backgroundColor: t.bg, borderColor: t.border }}
    >
      {children}
    </span>
  );
};
