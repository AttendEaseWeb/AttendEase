import React, { useEffect, useId, useState } from "react";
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

function useAnimatedCountUp(value: string | number): string | number {
  const str = String(value);
  const match = str.match(/^([^0-9.-]*)(-?\d+(?:\.\d+)?)(.*)$/);
  const targetNum = match ? Number(match[2]) : null;
  const [display, setDisplay] = useState<string | number>(value);

  useEffect(() => {
    if (targetNum === null || !Number.isFinite(targetNum) || !match) {
      setDisplay(value);
      return;
    }
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      setDisplay(value);
      return;
    }

    const prefix = match[1];
    const decimals = match[2].includes(".") ? match[2].split(".")[1].length : 0;
    const suffix = match[3];
    const start = performance.now();
    const duration = 420;
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = targetNum * eased;
      const formatted = decimals > 0 ? current.toFixed(decimals) : Math.round(current).toString();
      setDisplay(`${prefix}${formatted}${suffix}`);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return typeof value === "number" && typeof display === "string" && /^\d+$/.test(display)
    ? Number(display)
    : display;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  trend,
  color = "indigo",
  progress,
  id,
}) => {
  const gradientId = useId();
  const animatedValue = useAnimatedCountUp(value);

  const tones: Record<string, { fg: string; tint: string; border: string; wash: string; strokeStart: string; strokeEnd: string }> = {
    indigo: {
      fg: "var(--color-on-primary-container)",
      tint: "var(--color-primary-container)",
      border: "var(--color-accent-border)",
      wash: "var(--color-accent-wash)",
      strokeStart: "var(--color-primary)",
      strokeEnd: "var(--color-primary-strong)",
    },
    emerald: {
      fg: "var(--color-status-present)",
      tint: "var(--color-success-tint)",
      border: "var(--color-success-border)",
      wash: "var(--color-success-wash)",
      strokeStart: "var(--color-status-present)",
      strokeEnd: "var(--color-status-present-accent)",
    },
    teal: {
      fg: "var(--color-status-present)",
      tint: "var(--color-success-tint)",
      border: "var(--color-success-border)",
      wash: "var(--color-success-wash)",
      strokeStart: "var(--color-primary)",
      strokeEnd: "var(--color-primary-strong)",
    },
    amber: {
      fg: "var(--color-status-late)",
      tint: "var(--color-warning-tint)",
      border: "var(--color-warning-border)",
      wash: "var(--color-warning-wash)",
      strokeStart: "#D97706",
      strokeEnd: "#F59E0B",
    },
    purple: {
      fg: "var(--color-status-excused)",
      tint: "var(--color-info-tint)",
      border: "var(--color-info-border)",
      wash: "var(--color-info-wash)",
      strokeStart: "var(--color-status-excused)",
      strokeEnd: "var(--color-info-accent)",
    },
    rose: {
      fg: "var(--color-status-absent)",
      tint: "var(--color-danger-tint)",
      border: "var(--color-danger-border)",
      wash: "var(--color-danger-wash)",
      strokeStart: "#DC2626",
      strokeEnd: "#EF4444",
    },
  };
  const t = tones[color] || tones.indigo;
  const pct = progress === undefined ? null : Math.min(100, Math.max(0, progress));
  const radius = 16;
  const circumference = 2 * Math.PI * radius;

  return (
    <motion.div
      id={id}
      whileHover={{ y: -2 }}
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
      className="relative h-full flex flex-col overflow-hidden surface-card rounded-[var(--radius-lg)] p-4 sm:p-5 hover:shadow-[var(--card-highlight),var(--elevation-2)] transition-shadow duration-[var(--motion-base)]"
    >
      {/* Subtle Material 3 tonal corner wash */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: `linear-gradient(135deg, ${t.wash} 0%, transparent 58%)` }}
      />
      <div className="relative flex items-center justify-between gap-2">
        <span className="text-[0.8125rem] font-semibold text-[var(--color-text-muted)] leading-tight">{title}</span>
        <div
          className="w-9 h-9 rounded-[14px] border inline-flex items-center justify-center shrink-0"
          style={{ backgroundColor: t.tint, borderColor: t.border, color: t.fg }}
          aria-hidden="true"
        >
          {icon}
        </div>
      </div>
      <div className="relative mt-2.5 flex items-end justify-between gap-3">
        <div className="min-w-0 flex items-baseline flex-wrap gap-2">
          <span
            className={`font-display text-gradient tabular-nums leading-tight font-extrabold tracking-tight ${
              typeof animatedValue === "string" && animatedValue.length > 6
                ? "text-[1.125rem] sm:text-[1.375rem]"
                : "text-[1.5rem] sm:text-[1.75rem]"
            }`}
          >
            {animatedValue}
          </span>
          {trend && (
            <span
              className="text-[0.75rem] font-bold px-2 py-0.5 rounded-[var(--radius-pill)] border"
              style={{
                backgroundColor: trend.isPositive ? "var(--color-success-tint)" : "var(--color-danger-tint)",
                borderColor: trend.isPositive ? "var(--color-success-border)" : "var(--color-danger-border)",
                color: trend.isPositive ? "var(--color-status-present)" : "var(--color-status-absent)",
              }}
            >
              {trend.value}
            </span>
          )}
        </div>
        {pct !== null && (
          <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0 -rotate-90" role="img" aria-label={`${pct}%`}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={t.strokeStart} />
                <stop offset="100%" stopColor={t.strokeEnd} />
              </linearGradient>
            </defs>
            <circle cx="20" cy="20" r={radius} fill="none" stroke="var(--color-outline-variant)" strokeWidth="4" />
            <motion.circle
              cx="20"
              cy="20"
              r={radius}
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset: circumference - (pct / 100) * circumference }}
              transition={{ duration: 0.55, ease: [0.2, 0, 0, 1] }}
            />
          </svg>
        )}
      </div>
      {subtitle && (
        <p className="relative text-[0.8125rem] leading-4 text-[var(--color-text-muted)] mt-auto pt-1.5 line-clamp-2">
          {subtitle}
        </p>
      )}
    </motion.div>
  );
};
