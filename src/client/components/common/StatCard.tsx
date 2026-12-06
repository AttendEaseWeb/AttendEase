import React, { useId } from "react";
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
  const gradientId = useId();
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
      className="relative overflow-hidden glass-card rounded-[var(--radius-lg)] p-4 sm:p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),var(--elevation-1)]"
    >
      {/* diagonal semantic wash */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: `linear-gradient(135deg, ${t.bg} 0%, transparent 55%)`, opacity: 0.9 }}
      />
      <div className="relative flex items-center justify-between gap-2">
        <span className="text-[0.8125rem] font-semibold text-[var(--color-text-muted)] leading-tight">{title}</span>
        <div className="p-1.5 rounded-xl shrink-0 hidden sm:block" style={{ backgroundColor: t.bg, color: t.fg }}>{icon}</div>
      </div>
      <div className="relative mt-2 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <span className="text-gradient text-[1.25rem] sm:text-[1.5rem] leading-tight font-bold tracking-tight">{value}</span>
          {trend && <span className="ml-2 text-[0.8125rem] font-bold px-2 py-0.5 rounded-full align-middle" style={{ backgroundColor: trend.isPositive ? "var(--color-status-present-bg)" : "var(--color-status-absent-bg)", color: trend.isPositive ? "var(--color-status-present)" : "var(--color-status-absent)" }}>{trend.value}</span>}
        </div>
        {pct !== null && (
          <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0 -rotate-90" role="img" aria-label={`${pct}%`}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--color-primary)" />
                <stop offset="100%" stopColor="var(--color-primary-gradient-end)" />
              </linearGradient>
            </defs>
            <circle cx="20" cy="20" r={radius} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="4" />
            <motion.circle
              cx="20" cy="20" r={radius} fill="none" stroke={`url(#${gradientId})`} strokeWidth="4" strokeLinecap="round"
              style={{ filter: "drop-shadow(0 0 4px var(--color-primary-glow))" }}
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset: circumference - (pct / 100) * circumference }}
              transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
            />
          </svg>
        )}
      </div>
      {subtitle && <p className="relative text-[0.8125rem] leading-4 text-[var(--color-text-muted)] mt-1.5 line-clamp-2">{subtitle}</p>}
    </div>
  );
};
