/**
 * Navigation: 64px bottom bar on mobile (max 4 items, icon + label, active pill),
 * side rail at 1024px+.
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
      <div className="w-full glass-strong rounded-[var(--radius-pill)] shadow-[var(--shadow-float)] p-1.5 flex items-stretch justify-center gap-1">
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
              className={`relative flex-1 min-w-0 min-h-12 flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 rounded-full transition-[transform,opacity] duration-[var(--motion-fast)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                isActive ? "text-[var(--color-on-primary-container)] font-bold" : "text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)]"
              }`}
              title={item.label}
              aria-label={item.label}
            >
              {isActive && (
                <motion.span
                  layoutId="dock-active-pill"
                  className="absolute inset-0 rounded-full bg-[var(--color-primary-container)]"
                  transition={{ type: "spring", stiffness: 300, damping: 32, mass: 0.9 }}
                />
              )}
              <Icon className={`relative z-10 w-5 h-5 shrink-0 ${isActive ? "text-[var(--color-primary)]" : "opacity-60"}`} strokeWidth={isActive ? 2.5 : 2} aria-hidden="true" />
              <span className="relative z-10 text-[0.8125rem] leading-none font-semibold truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
