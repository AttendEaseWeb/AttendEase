/**
 * Adaptive Material 3 floating pill navigation bar:
 * - At top / scrolling up: expanded capsule showing icon + label for all tabs.
 * - Scrolling down: compacts into a focused pill showing only the selected tab's label
 *   alongside icon-only controls for the remaining tabs.
 */
import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "../../context/AuthContext";
import { useScrollDirection } from "../../hooks/useScrollCollapsed";
import { LayoutDashboard, School, ClipboardCheck, Users } from "lucide-react";
import { triggerHaptic } from "../../utils/haptics";

interface FloatingDockProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const SPRING_LAYOUT = { type: "spring", stiffness: 400, damping: 32 } as const;

export const FloatingDock: React.FC<FloatingDockProps> = ({ activeTab, setActiveTab }) => {
  const { user } = useAuth();
  const isCompact = useScrollDirection(activeTab);

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    ...(user?.role !== "STUDENT" ? [{ id: "events", label: "Classes", icon: School }] : []),
    { id: "attendance", label: "Attendance", icon: ClipboardCheck },
    ...(user?.role === "ADMIN" ? [{ id: "users", label: "Directory", icon: Users }] : []),
  ];

  return (
    <nav
      aria-label="Main navigation"
      data-compact={isCompact ? "true" : "false"}
      className="fixed bottom-[calc(env(safe-area-inset-bottom)+12px)] inset-x-4 z-30 pointer-events-none flex justify-center"
    >
      <motion.div
        layout
        transition={SPRING_LAYOUT}
        className={`pointer-events-auto bg-[var(--color-surface-card)] border border-[var(--color-outline)] shadow-[var(--elevation-3)] p-1.5 ${
          isCompact
            ? "w-fit max-w-full rounded-[var(--radius-pill)]"
            : "w-full max-w-[440px] rounded-[28px]"
        }`}
      >
        <div className="flex items-center gap-1">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const showLabel = !isCompact || isActive;
            const Icon = item.icon;

            const sizeAndLayoutClasses = isCompact
              ? isActive
                ? "shrink-0 min-h-11 flex-row gap-2 px-4 py-2 rounded-[var(--radius-pill)]"
                : "shrink-0 min-h-11 min-w-11 w-11 flex-row justify-center p-0 rounded-full"
              : "flex-1 min-w-0 min-h-[50px] flex-col gap-0.5 px-2 py-1.5 rounded-[22px]";

            return (
              <motion.button
                key={item.id}
                layout
                transition={SPRING_LAYOUT}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  triggerHaptic(30);
                  setActiveTab(item.id);
                }}
                className={`press relative z-10 flex items-center justify-center cursor-pointer transition-colors duration-[var(--motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${sizeAndLayoutClasses} ${
                  isActive
                    ? "text-[var(--color-on-primary-container)] font-bold"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)]"
                }`}
                title={item.label}
                aria-label={item.label}
              >
                {isActive && (
                  <motion.span
                    layoutId="dock-active-pill"
                    aria-hidden="true"
                    transition={SPRING_LAYOUT}
                    className={`pointer-events-none absolute inset-0 bg-[var(--color-primary-container)] border border-[var(--color-accent-border)] ${
                      isCompact ? "rounded-[var(--radius-pill)]" : "rounded-[22px]"
                    }`}
                  />
                )}

                <motion.span
                  layout="position"
                  animate={{ scale: isActive ? 1.08 : 1 }}
                  transition={{ type: "spring", stiffness: 450, damping: 28 }}
                  className="relative z-10 inline-flex items-center justify-center shrink-0"
                >
                  <Icon
                    className="w-5 h-5 shrink-0"
                    strokeWidth={isActive ? 2.4 : 1.9}
                    aria-hidden="true"
                  />
                </motion.span>

                <AnimatePresence initial={false}>
                  {showLabel && (
                    <motion.span
                      key={`${item.id}-label`}
                      layout="position"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
                      className={`relative z-10 leading-none font-semibold whitespace-nowrap truncate max-w-full ${
                        isCompact ? "text-[0.8125rem]" : "text-[0.72rem]"
                      }`}
                    >
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            );
          })}
        </div>
      </motion.div>
    </nav>
  );
};
