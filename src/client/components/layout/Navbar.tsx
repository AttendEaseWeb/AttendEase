import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "../../context/AuthContext";
import { useSchedule } from "../../context/ScheduleContext";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";
import { useTheme } from "../../context/ThemeContext";
import {
  CalendarClock,
  CheckCircle2,
  CloudOff,
  GraduationCap,
  LogOut,
  Monitor,
  Moon,
  Shield,
  Sun,
  UserCheck,
  Wifi,
  WifiOff,
} from "lucide-react";

interface NavbarProps {
  activeTab: string;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab: _activeTab }) => {
  const { user, logout } = useAuth();
  const { setIsScheduleModalOpen } = useSchedule();
  const { mode, setMode } = useTheme();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const isOnline = useOnlineStatus();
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
            className="fixed inset-0 bg-black/20 pointer-events-auto"
            style={{ zIndex: -1 }}
            onClick={() => setIsProfileOpen(false)}
          />
        )}
      </AnimatePresence>
      <header className={`pointer-events-auto w-full rounded-b-[2rem] px-4 sm:px-6 py-2.5 border-b transition-[background-color,border-color,box-shadow] duration-200 ${isProfileOpen ? "bg-transparent border-transparent shadow-none" : "bg-[var(--color-surface)]/95 border-[var(--color-outline-variant)] shadow-[var(--elevation-1)]"}`}>
        <div className="flex items-center justify-between gap-2 sm:gap-4 max-w-7xl mx-auto w-full min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 rounded-xl text-[var(--color-on-primary)] shadow-sm" style={{ background: "var(--color-primary)" }}>
              <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <span className="font-bold text-title-medium sm:text-title-large tracking-tight text-[var(--color-on-surface)]">AttendEase</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 ml-auto">
            <button
              onClick={cycleTheme}
              className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-full text-[var(--color-on-surface-variant)] hover:bg-[var(--color-surface-variant)] transition-colors"
              title={`Theme: ${mode}`}
              aria-label={`Theme: ${mode}. Activate to change.`}
            >
              <ThemeIcon className="w-5 h-5" />
            </button>

            <div
              className={`flex items-center justify-center gap-1.5 p-1.5 sm:px-3 sm:py-1 rounded-full text-label-medium font-bold border shrink-0 ${isOnline ? "bg-[var(--color-status-present-bg)] border-transparent text-[var(--color-status-present)]" : "bg-[var(--color-status-late-bg)] border-transparent text-[var(--color-status-late)]"}`}
              title={isOnline ? "System online" : "System offline (sync paused)"}
            >
              {isOnline ? <Wifi className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" /> : <WifiOff className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />}
              <span aria-hidden="true" className="hidden sm:inline">{isOnline ? "Online" : "Offline"}</span>
              <span className="sr-only">{isOnline ? "Online" : "Offline"}</span>
            </div>

            {!isOnline && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--color-status-late-bg)] text-[var(--color-status-late)] shrink-0" title="Offline mode. Data will sync when reconnected.">
                <CloudOff className="w-3.5 h-3.5 shrink-0" />
                <span className="text-label-small font-bold hidden sm:inline-block tracking-wide uppercase">Offline</span>
              </div>
            )}

            {user && (
              <div className="flex items-center justify-center w-8 h-8 rounded-full border border-[var(--color-outline-variant)] bg-[var(--color-surface-variant)] text-[var(--color-on-surface-variant)] shrink-0" title={`Logged in as ${user.role.toLowerCase()}`}>
                {user.role === "STUDENT" && <GraduationCap className="w-4 h-4 shrink-0" />}
                {user.role === "INSTRUCTOR" && <UserCheck className="w-4 h-4 shrink-0" />}
                {user.role === "ADMIN" && <Shield className="w-4 h-4 shrink-0" />}
              </div>
            )}

            <div className="relative shrink-0" ref={menuRef}>
              <div className="flex items-center pl-1.5 sm:pl-2 border-l border-[var(--color-outline-variant)] shrink-0">
                <button
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="flex items-center gap-2 rounded-full min-h-11 min-w-11 justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                  title="Account info"
                  aria-expanded={isProfileOpen}
                  aria-haspopup="menu"
                >
                  <div className="w-9 h-9 rounded-full bg-[var(--color-primary-container)] text-[var(--color-on-primary-container)] flex items-center justify-center font-bold">
                    {(user?.name || "U").slice(0, 1).toUpperCase()}
                  </div>
                </button>
              </div>

              <AnimatePresence>
                {isProfileOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -8 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute right-0 mt-2 w-72 bg-[var(--color-surface)] border border-[var(--color-outline-variant)] rounded-3xl p-4 shadow-[var(--elevation-3)] z-50"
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

                    <div className="py-3 border-b border-[var(--color-outline-variant)] space-y-2">
                      <div className="flex items-center justify-between text-body-small">
                        <span className="text-[var(--color-on-surface-variant)]">Theme</span>
                        <span className="font-medium text-[var(--color-on-surface)] capitalize">{mode}</span>
                      </div>
                      {user?.studentId && (
                        <div className="flex items-center justify-between text-body-small">
                          <span className="text-[var(--color-on-surface-variant)]">Student ID</span>
                          <span className="font-semibold text-[var(--color-on-surface)]">{user.studentId}</span>
                        </div>
                      )}
                    </div>

                    {user?.role === "INSTRUCTOR" && (
                      <button
                        onClick={() => { setIsProfileOpen(false); setIsScheduleModalOpen(true); }}
                        className="w-full mt-3 flex items-center gap-3 py-2.5 px-4 rounded-full bg-[var(--color-surface-variant)] text-[var(--color-on-surface)] font-medium text-label-large"
                      >
                        <CalendarClock className="w-4 h-4 shrink-0 text-[var(--color-primary)]" />
                        <span>Configure schedule</span>
                      </button>
                    )}
                    <button
                      onClick={() => { setIsProfileOpen(false); logout(); }}
                      className="w-full mt-3 flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-[var(--color-error-container)] text-[var(--color-on-error-container)] font-semibold text-label-large"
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
