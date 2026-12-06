/**
 * Bottom navigation: icon + label for every item, one active pill, max 5 items.
 */
import React from "react";
import { motion } from "motion/react";
import { useAuth } from "../../context/AuthContext";
import { LayoutDashboard, School, ClipboardCheck, Users, Download } from "lucide-react";
import { triggerHaptic } from "../../utils/haptics";
import { useInstallPrompt } from "../../hooks/useInstallPrompt";

interface FloatingDockProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const FloatingDock: React.FC<FloatingDockProps> = ({ activeTab, setActiveTab }) => {
  const { user } = useAuth();
  const { canInstall, promptInstall } = useInstallPrompt();
  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    ...(user?.role !== "STUDENT" ? [{ id: "events", label: "Classes", icon: School }] : []),
    { id: "attendance", label: "Attendance", icon: ClipboardCheck },
    ...(user?.role === "ADMIN" ? [{ id: "users", label: "Directory", icon: Users }] : []),
  ];

  return (
    <nav
      aria-label="Main navigation"
      className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-1.5rem)] max-w-md pointer-events-none flex justify-center"
    >
      <div className="w-full bg-[var(--color-surface)] border border-[var(--color-border)] shadow-[var(--card-highlight),var(--elevation-3)] rounded-[var(--radius-lg)] p-1.5 flex items-stretch gap-1 pointer-events-auto">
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
              className={`relative flex-1 min-w-0 min-h-12 flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 rounded-2xl transition-colors duration-[var(--motion-fast)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                isActive ? "text-[var(--color-on-primary-container)] font-bold" : "text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)]"
              }`}
              title={item.label}
              aria-label={item.label}
            >
              {isActive && (
                <motion.span
                  layoutId="dock-active-pill"
                  className="absolute inset-0 rounded-2xl bg-[var(--color-primary-container)] ring-1 ring-[var(--color-primary)]/30"
                  transition={{ type: "spring", stiffness: 320, damping: 30 }}
                />
              )}
              <Icon className="relative z-10 w-5 h-5 shrink-0" strokeWidth={isActive ? 2.5 : 2} aria-hidden="true" />
              <span className="relative z-10 text-[0.625rem] leading-none font-semibold truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
        {canInstall && (
          <button
            type="button"
            aria-label="Install app"
            title="Install app"
            onClick={() => {
              triggerHaptic(30);
              void promptInstall();
            }}
            className="relative flex-1 min-w-0 min-h-12 flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 rounded-2xl text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
          >
            <Download className="w-5 h-5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span className="text-[0.625rem] leading-none font-semibold truncate max-w-full">Install</span>
          </button>
        )}
      </div>
    </nav>
  );
};
