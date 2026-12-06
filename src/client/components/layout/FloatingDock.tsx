/**
 * Floating pill dock: fixed centered translucent iOS bar with spring sliding indicator.
 */
import React from "react";
import { motion } from "motion/react";
import { useAuth } from "../../context/AuthContext";
import { LayoutDashboard, School, ClipboardCheck, Users } from "lucide-react";
import { triggerHaptic } from "../../utils/haptics";

interface FloatingDockProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const FloatingDock: React.FC<FloatingDockProps> = ({ activeTab, setActiveTab }) => {
  const { user } = useAuth();
  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    ...(user?.role !== "STUDENT" ? [{ id: "events", label: "Classes", icon: School }] : []),
    { id: "attendance", label: "Attendance", icon: ClipboardCheck },
    ...(user?.role === "ADMIN" ? [{ id: "users", label: "Directory", icon: Users }] : []),
  ];

  return (
    <nav
      aria-label="Main navigation"
      className="fixed bottom-[calc(env(safe-area-inset-bottom)+12px)] left-4 right-4 mx-auto max-w-[480px] z-30"
    >
      <div className="w-full glass-bar rounded-[var(--radius-pill)] p-1.5">
        <div
          className="relative grid items-stretch"
          style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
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
                className={`press relative z-10 min-w-0 min-h-12 flex flex-col items-center justify-center gap-0.5 px-1.5 py-1.5 rounded-[var(--radius-pill)] transition-colors duration-[var(--motion-base)] ease-[var(--ease-ios)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                  isActive
                    ? "text-[var(--color-on-primary-container)] font-bold"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)]"
                }`}
                title={item.label}
                aria-label={item.label}
              >
                {isActive && (
                  <motion.span
                    layoutId="dock-active-pill"
                    aria-hidden="true"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="pointer-events-none absolute inset-0 rounded-[var(--radius-pill)] bg-[var(--color-primary-container)] border border-[var(--color-accent-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_3px_12px_var(--color-primary-glow)]"
                  />
                )}
                <motion.span
                  animate={{ scale: isActive ? 1.12 : 1, y: isActive ? -1 : 0 }}
                  transition={{ type: "spring", stiffness: 450, damping: 28 }}
                  className="relative z-10 inline-flex items-center justify-center"
                >
                  <Icon
                    className="w-5 h-5 shrink-0"
                    strokeWidth={isActive ? 2.4 : 1.9}
                    aria-hidden="true"
                  />
                </motion.span>
                <span className="relative z-10 text-[0.75rem] leading-none font-semibold truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
