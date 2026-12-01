/**
 * ------------------------------------------------------------------
 * FLOATING NAVIGATION DOCK
 * ------------------------------------------------------------------
 * This controls the menu bar you see at the bottom of the screen.
 * It allows users to switch between the Dashboard, Classes, and
 * Attendance pages. We added special logic here to make it collapse
 * and hide its text when the user starts scrolling to save screen space!
 * ------------------------------------------------------------------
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

export const FloatingDock: React.FC<FloatingDockProps> = ({
  activeTab,
  setActiveTab,
}) => {
  const { user } = useAuth();
  const { canInstall, promptInstall } = useInstallPrompt();
  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    ...(user?.role !== "STUDENT" ? [{ id: "events", label: "Classes", icon: School }] : []),
    { id: "attendance", label: "Attendance", icon: ClipboardCheck },
    ...(user?.role === "ADMIN"
      ? [{ id: "users", label: "Directory", icon: Users }]
      : []),
  ];

  return (
    <nav
      aria-label="Main navigation"
      className="fixed bottom-[calc(1.75rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-1.5rem)] pointer-events-none flex justify-center"
    >
      <div
        className="bg-white dark:bg-zinc-900 backdrop-blur-2xl border border-zinc-200/90 dark:border-zinc-700/90 ring-1 ring-black/10 dark:ring-white/15 shadow-[0_25px_60px_-10px_rgba(0,0,0,0.22),0_10px_24px_-6px_rgba(0,0,0,0.12)] dark:shadow-[0_28px_70px_-10px_rgba(0,0,0,0.85),0_12px_28px_-6px_rgba(0,0,0,0.6)] rounded-full p-2.5 sm:p-3 flex items-center gap-2 sm:gap-3 pointer-events-auto max-w-full overflow-x-auto no-scrollbar snap-x-scroll"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          const Icon = item.icon;
          const showLabel = isActive;

          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? "page" : undefined}
              onClick={() => {
                triggerHaptic(30);
                setActiveTab(item.id);
              }}
              className={`relative flex min-h-11 items-center justify-center py-3 sm:py-3.5 rounded-full transition-[color,background-color] duration-200 ease-out cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-sys-light-primary ${
                showLabel ? "px-4 sm:px-5" : "px-3.5 sm:px-4.5"
              } ${
                isActive
                  ? "text-m3-sys-light-on-primary-container dark:text-m3-sys-dark-on-primary-container font-bold"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80"
              }`}
              title={item.label}
              aria-label={item.label}
            >
              {isActive && (
                <motion.div
                  layoutId="dock-active-bg"
                  className="absolute inset-0 bg-m3-sys-light-primary-container dark:bg-m3-sys-dark-primary-container ring-1 ring-m3-sys-light-primary/40 dark:ring-m3-sys-dark-primary/50 shadow-md rounded-full"
                  transition={{ type: "spring", stiffness: 280, damping: 28 }}
                />
              )}

              <span className="relative z-10 flex items-center justify-center shrink-0">
                <Icon
                  className="w-6 h-6 sm:w-6.5 sm:h-6.5 shrink-0"
                  strokeWidth={isActive ? 2.5 : 2}
                  aria-hidden="true"
                />
              </span>

              {showLabel && (
                <span className="relative z-10 ml-2.5 whitespace-nowrap font-bold text-sm sm:ml-3 sm:text-base">
                  {item.label}
                </span>
              )}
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
            className="relative flex min-h-11 items-center justify-center py-3 sm:py-3.5 rounded-full transition-[color,background-color] duration-200 ease-out cursor-pointer shrink-0 px-3.5 sm:px-4.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-sys-light-primary text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80"
          >
            <span className="relative z-10 flex items-center justify-center shrink-0">
              <Download className="w-6 h-6 sm:w-6.5 sm:h-6.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="relative z-10 ml-2.5 whitespace-nowrap font-bold text-sm sm:ml-3 sm:text-base">
              Install
            </span>
          </button>
        )}
      </div>
    </nav>
  );
};
