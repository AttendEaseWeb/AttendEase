/**
 * Adaptive Material 3 floating pill navigation bar:
 * - Default (at top / scrolling up): shows the label ONLY for the selected tab;
 *   other tabs render as icon-only controls.
 * - Scrolling down: hides all tab names and compacts to icon-only pills.
 */
import React from "react";
import { motion, useReducedMotion } from "motion/react";
import { useAuth } from "../../context/AuthContext";
import { useScrollDirection } from "../../hooks/useScrollCollapsed";
import { LayoutDashboard, School, ClipboardCheck, Users } from "lucide-react";
import { triggerHaptic } from "../../utils/haptics";

interface FloatingDockProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const DOCK_EASE = [0.2, 0, 0, 1] as const;

export const FloatingDock: React.FC<FloatingDockProps> = ({ activeTab, setActiveTab }) => {
  const { user } = useAuth();
  const isCompact = useScrollDirection(activeTab);
  const prefersReducedMotion = useReducedMotion();

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    ...(user?.role !== "STUDENT" ? [{ id: "events", label: "Classes", icon: School }] : []),
    { id: "attendance", label: "Attendance", icon: ClipboardCheck },
    ...(user?.role === "ADMIN" ? [{ id: "users", label: "Directory", icon: Users }] : []),
  ];

  const transitionDuration = prefersReducedMotion ? 0.01 : 0.22;

  return (
    <nav
      aria-label="Main navigation"
      data-compact={isCompact ? "true" : "false"}
      className="fixed bottom-[calc(env(safe-area-inset-bottom)+28px)] inset-x-4 z-30 pointer-events-none flex justify-center"
    >
      <div className="pointer-events-auto w-fit max-w-full bg-[var(--color-surface-card)] border border-[var(--color-outline)] shadow-[var(--elevation-3)] rounded-[var(--radius-pill)] p-1.5">
        <div className="flex items-center gap-1.5">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const showLabel = !isCompact && isActive;
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  triggerHaptic(30);
                  setActiveTab(item.id);
                }}
                className={`press relative z-10 shrink-0 h-12 min-h-11 min-w-11 flex items-center justify-center rounded-[var(--radius-pill)] cursor-pointer transition-[padding,background-color,color,border-color] duration-[220ms] ease-[cubic-bezier(0.2,0,0,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                  showLabel ? "px-5" : "px-3"
                } ${
                  isActive
                    ? "bg-[var(--color-primary-container)] border border-[var(--color-accent-border)] text-[var(--color-on-primary-container)] font-semibold"
                    : "border border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)]"
                }`}
                title={item.label}
                aria-label={item.label}
              >
                <Icon
                  className="w-[22px] h-[22px] shrink-0"
                  strokeWidth={isActive ? 2.3 : 1.9}
                  aria-hidden="true"
                />

                <motion.span
                  initial={false}
                  animate={{
                    width: showLabel ? "auto" : 0,
                    opacity: showLabel ? 1 : 0,
                    marginLeft: showLabel ? 9 : 0,
                  }}
                  transition={{ duration: transitionDuration, ease: DOCK_EASE }}
                  aria-hidden={!showLabel}
                  className="overflow-hidden whitespace-nowrap font-display text-[0.9375rem] leading-none font-semibold tracking-[-0.01em]"
                >
                  {item.label}
                </motion.span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
