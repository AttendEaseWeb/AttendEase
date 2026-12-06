import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "../../context/AuthContext";
import { useSchedule } from "../../context/ScheduleContext";
import { useTheme } from "../../context/ThemeContext";
import { useInstallPrompt } from "../../hooks/useInstallPrompt";
import { SyncStatus } from "../common/SyncStatus";
import {
  CalendarClock,
  CheckCircle2,
  Download,
  LogOut,
  Monitor,
  Moon,
  Sun,
} from "lucide-react";

interface NavbarProps {
  activeTab: string;
}

/** 48px top bar: logo, title, sync icon, avatar menu. */
export const Navbar: React.FC<NavbarProps> = ({ activeTab: _activeTab }) => {
  const { user, logout } = useAuth();
  const { setIsScheduleModalOpen } = useSchedule();
  const { mode, setMode } = useTheme();
  const { canInstall, promptInstall } = useInstallPrompt();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setIsProfileOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const ThemeIcon = mode === "dark" ? Moon : mode === "light" ? Sun : Monitor;
  const cycleTheme = () => setMode(mode === "system" ? "light" : mode === "light" ? "dark" : "system");

  return (
    <div className="fixed top-0 inset-x-0 z-40 w-full pointer-events-none">
      <AnimatePresence>
        {isProfileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#0e1116]/40 pointer-events-auto"
            style={{ zIndex: -1 }}
            onClick={() => setIsProfileOpen(false)}
          />
        )}
      </AnimatePresence>
      <header className={`pointer-events-auto w-full h-12 px-4 border-b flex items-center transition-[background-color,border-color,box-shadow] duration-200 ${isProfileOpen ? "bg-transparent border-transparent shadow-none" : "bg-[var(--color-surface)] border-[var(--color-border)] shadow-[var(--card-highlight),var(--elevation-1)]"}`}>
        <div className="flex items-center justify-between gap-2 max-w-[1100px] mx-auto w-full min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1 rounded-lg text-[var(--color-on-primary)] gradient-primary">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <span className="font-bold text-body-large tracking-tight text-[var(--color-on-surface)] truncate">AttendEase</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <SyncStatus />

            <div className="relative shrink-0" ref={menuRef}>
              <button
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="flex items-center rounded-full min-h-11 min-w-11 justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                title="Account info"
                aria-label="Account menu"
                aria-expanded={isProfileOpen}
                aria-haspopup="menu"
              >
                <div className="w-8 h-8 rounded-full bg-[var(--color-primary-container)] text-[var(--color-on-primary-container)] ring-1 ring-[var(--color-primary)]/30 flex items-center justify-center font-bold text-label-medium">
                  {(user?.name || "U").slice(0, 1).toUpperCase()}
                </div>
              </button>

              <AnimatePresence>
                {isProfileOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -8 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute right-0 mt-2 w-72 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] p-4 shadow-[var(--card-highlight),var(--elevation-3)] z-50"
                    role="menu"
                  >
                    <div className="flex items-center gap-3 pb-3 border-b border-[var(--color-outline-variant)]">
                      <div className="w-11 h-11 rounded-full bg-[var(--color-primary-container)] text-[var(--color-on-primary-container)] flex items-center justify-center font-bold shrink-0">
                        {(user?.name || "U").slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-title-small text-[var(--color-on-surface)] truncate">{user?.name}</div>
                        <div className="text-body-small text-[var(--color-on-surface-variant)] truncate">{user?.email}</div>
                        <div className="text-label-small text-[var(--color-primary)] font-semibold mt-0.5 capitalize truncate">Role: {user?.role?.toLowerCase()}</div>
                      </div>
                    </div>

                    <div className="py-3 border-b border-[var(--color-outline-variant)] space-y-1">
                      <button
                        type="button"
                        onClick={cycleTheme}
                        className="w-full flex items-center justify-between min-h-11 px-3 rounded-xl text-body-small text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)]"
                      >
                        <span className="flex items-center gap-2"><ThemeIcon className="w-4 h-4 text-[var(--color-primary)]" /> Theme</span>
                        <span className="font-semibold capitalize">{mode}</span>
                      </button>
                      {user?.studentId && (
                        <div className="flex items-center justify-between text-body-small px-3 min-h-9">
                          <span className="text-[var(--color-on-surface-variant)]">Student ID</span>
                          <span className="font-semibold text-[var(--color-on-surface)]">{user.studentId}</span>
                        </div>
                      )}
                    </div>

                    {user?.role === "INSTRUCTOR" && (
                      <button
                        onClick={() => { setIsProfileOpen(false); setIsScheduleModalOpen(true); }}
                        className="w-full mt-3 flex items-center gap-3 min-h-12 py-2.5 px-4 rounded-2xl bg-[var(--color-surface-2)] text-[var(--color-on-surface)] font-medium text-label-large hover:bg-[var(--color-primary-container)]"
                      >
                        <CalendarClock className="w-4 h-4 shrink-0 text-[var(--color-primary)]" />
                        <span>Configure schedule</span>
                      </button>
                    )}
                    {canInstall && (
                      <button
                        onClick={() => { setIsProfileOpen(false); void promptInstall(); }}
                        className="w-full mt-2 flex items-center gap-3 min-h-12 py-2.5 px-4 rounded-2xl bg-[var(--color-surface-2)] text-[var(--color-on-surface)] font-medium text-label-large hover:bg-[var(--color-primary-container)]"
                      >
                        <Download className="w-4 h-4 shrink-0 text-[var(--color-primary)]" />
                        <span>Install app</span>
                      </button>
                    )}
                    <button
                      onClick={() => { setIsProfileOpen(false); logout(); }}
                      className="w-full mt-2 flex items-center justify-center gap-2 min-h-12 py-2.5 px-4 rounded-2xl bg-[var(--color-error-container)] text-[var(--color-on-error-container)] font-semibold text-label-large hover:brightness-105"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>Sign out</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>
    </div>
  );
};
