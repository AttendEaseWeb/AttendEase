import React from "react";
import { motion } from "motion/react";

export interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  trend?: { value: string; isPositive: boolean };
  color?: "indigo" | "emerald" | "amber" | "purple" | "rose" | "teal";
  progress?: number;
  id?: string;
}

export const StatCard: React.FC<StatCardProps> = ({ title, value, subtitle, icon, trend, color = "indigo", progress, id }) => {
  const tones: Record<string, { fg: string; bg: string; accent: string }> = {
    indigo: { fg: "var(--color-primary)", bg: "var(--color-primary-container)", accent: "var(--color-primary)" },
    emerald: { fg: "var(--color-status-present)", bg: "var(--color-status-present-bg)", accent: "var(--color-status-present-accent)" },
    teal: { fg: "var(--color-status-present)", bg: "var(--color-status-present-bg)", accent: "var(--color-status-present-accent)" },
    amber: { fg: "var(--color-status-late)", bg: "var(--color-status-late-bg)", accent: "var(--color-status-late-accent)" },
    purple: { fg: "var(--color-on-secondary-container)", bg: "var(--color-secondary-container)", accent: "var(--color-secondary)" },
    rose: { fg: "var(--color-status-absent)", bg: "var(--color-status-absent-bg)", accent: "var(--color-status-absent-accent)" },
  };
  const t = tones[color];
  const pct = progress === undefined ? null : Math.min(100, Math.max(0, progress));
  const radius = 16;
  const circumference = 2 * Math.PI * radius;

  return (
    <div
      id={id}
      className="bg-[var(--color-surface)] border border-[var(--color-border)] border-l-4 rounded-[var(--radius-md)] p-4 shadow-[var(--card-highlight),var(--elevation-1)]"
      style={{ borderLeftColor: t.accent }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[0.8125rem] font-semibold text-[var(--color-text-muted)] leading-tight">{title}</span>
        <div className="p-1.5 rounded-lg shrink-0 hidden sm:block" style={{ backgroundColor: t.bg, color: t.fg }}>{icon}</div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[1.25rem] sm:text-[1.5rem] leading-tight font-bold tracking-tight text-[var(--color-on-surface)]">{value}</span>
          {trend && <span className="ml-2 text-label-small font-bold px-2 py-0.5 rounded-full align-middle" style={{ backgroundColor: trend.isPositive ? "var(--color-status-present-bg)" : "var(--color-status-absent-bg)", color: trend.isPositive ? "var(--color-status-present)" : "var(--color-status-absent)" }}>{trend.value}</span>}
        </div>
        {pct !== null && (
          <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0 -rotate-90" role="img" aria-label={`${pct}%`}>
            <circle cx="20" cy="20" r={radius} fill="none" stroke="var(--color-surface-2)" strokeWidth="4" />
            <motion.circle
              cx="20" cy="20" r={radius} fill="none" stroke={t.accent} strokeWidth="4" strokeLinecap="round"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset: circumference - (pct / 100) * circumference }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            />
          </svg>
        )}
      </div>
      {subtitle && <p className="text-[0.8125rem] leading-4 text-[var(--color-text-muted)] mt-1.5 line-clamp-2">{subtitle}</p>}
    </div>
  );
};
