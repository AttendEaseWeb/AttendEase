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
      className="fixed bottom-0 inset-x-0 z-30 h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-[var(--color-surface)] border-t border-[var(--color-border)] lg:top-12 lg:left-0 lg:right-auto lg:bottom-0 lg:w-20 lg:h-auto lg:pt-0 lg:border-t-0 lg:border-r"
    >
      <div className="w-full max-w-2xl mx-auto h-full p-1.5 flex items-stretch justify-center gap-1 lg:flex-col lg:justify-start lg:pt-4 lg:mx-0">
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
              className={`relative flex-1 min-w-0 min-h-12 lg:min-h-16 lg:flex-none flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 rounded-xl transition-colors duration-[var(--motion-fast)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                isActive ? "text-[var(--color-on-primary-container)] font-bold" : "text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)]"
              }`}
              title={item.label}
              aria-label={item.label}
            >
              {isActive && (
                <motion.span
                  layoutId="dock-active-pill"
                  className="absolute inset-0 rounded-xl bg-[var(--color-primary-container)] ring-1 ring-[var(--color-primary)]/30"
                  transition={{ type: "spring", stiffness: 320, damping: 30 }}
                />
              )}
              <Icon className="relative z-10 w-5 h-5 shrink-0" strokeWidth={isActive ? 2.5 : 2} aria-hidden="true" />
              <span className="relative z-10 text-[0.8125rem] leading-none font-semibold truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
