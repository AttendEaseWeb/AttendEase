/**
 * Floating pill dock: fixed centered translucent iOS bar with spring sliding indicator.
 */
import React from "react";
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

  const activeIndex = Math.max(
    0,
    navItems.findIndex((item) => item.id === activeTab),
  );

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
          {/* Compositor-only sliding pill indicator (translateX + 300ms iOS spring) */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 rounded-[var(--radius-pill)] border border-[var(--color-accent-border)] bg-[var(--color-accent-tint)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_16px_var(--color-primary-glow)] transition-transform duration-300 ease-[var(--ease-ios)] will-change-transform"
            style={{
              width: `${100 / navItems.length}%`,
              transform: `translate3d(${activeIndex * 100}%, 0, 0)`,
            }}
          />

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
                className={`press relative z-10 min-w-0 min-h-12 flex flex-col items-center justify-center gap-0.5 px-1.5 py-1.5 rounded-[var(--radius-pill)] transition-opacity duration-[var(--motion-base)] ease-[var(--ease-ios)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                  isActive
                    ? "text-[var(--color-primary)] font-bold opacity-100"
                    : "text-[var(--color-on-surface)] opacity-60 hover:opacity-85"
                }`}
                title={item.label}
                aria-label={item.label}
              >
                <Icon
                  className="w-5 h-5 shrink-0"
                  strokeWidth={isActive ? 2.4 : 1.9}
                  aria-hidden="true"
                />
                <span className="text-[0.75rem] leading-none font-semibold truncate max-w-full">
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
