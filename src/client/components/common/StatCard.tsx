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
  const tones: Record<string, { fg: string; bg: string }> = {
    indigo: { fg: "var(--color-primary)", bg: "var(--color-primary-container)" },
    emerald: { fg: "var(--color-status-present)", bg: "var(--color-status-present-bg)" },
    teal: { fg: "var(--color-status-present)", bg: "var(--color-status-present-bg)" },
    amber: { fg: "var(--color-status-late)", bg: "var(--color-status-late-bg)" },
    purple: { fg: "var(--color-on-secondary-container)", bg: "var(--color-secondary-container)" },
    rose: { fg: "var(--color-status-absent)", bg: "var(--color-status-absent-bg)" },
  };
  const t = tones[color];
  return (
    <div id={id} className="bg-[var(--color-surface)] border border-[var(--color-outline-variant)] rounded-[var(--radius-lg)] p-5 shadow-[var(--elevation-1)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-title-small font-semibold text-[var(--color-on-surface-variant)] truncate">{title}</span>
        <div className="p-2.5 rounded-[var(--radius-md)] shrink-0" style={{ backgroundColor: t.bg, color: t.fg }}>{icon}</div>
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-display-small font-bold tracking-tight text-[var(--color-on-surface)]">{value}</span>
        {trend && <span className="text-label-small font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: trend.isPositive ? "var(--color-status-present-bg)" : "var(--color-status-absent-bg)", color: trend.isPositive ? "var(--color-status-present)" : "var(--color-status-absent)" }}>{trend.value}</span>}
      </div>
      {progress !== undefined && (
        <div className="mt-3 w-full bg-[var(--color-surface-variant)] h-2 rounded-full overflow-hidden" aria-hidden="true">
          <motion.div initial={{ width: 0 }} animate={{ width: `${Math.min(100, Math.max(0, progress))}%` }} transition={{ duration: 0.2 }} className="h-full rounded-full" style={{ backgroundColor: t.fg }} />
        </div>
      )}
      {subtitle && <p className="text-body-small text-[var(--color-on-surface-variant)] mt-2 truncate">{subtitle}</p>}
    </div>
  );
};
