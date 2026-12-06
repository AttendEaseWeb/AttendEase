import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "../../context/AuthContext";
import { useSchedule } from "../../context/ScheduleContext";
import { useTheme } from "../../context/ThemeContext";
import { useInstallPrompt } from "../../hooks/useInstallPrompt";
import { SyncStatus } from "../common/SyncStatus";
import { MenuSheet, MenuSheetItem } from "../common/MenuSheet";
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

  const close = () => setIsProfileOpen(false);

  const accountHeader = (
    <div className="flex items-center gap-3 pb-3 border-b border-[var(--glass-border)]">
      <div className="w-11 h-11 rounded-full bg-[var(--color-primary-container)] text-[var(--color-on-primary-container)] flex items-center justify-center font-bold shrink-0">
        {(user?.name || "U").slice(0, 1).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-bold text-[0.9375rem] text-[var(--color-on-surface)] truncate">{user?.name}</div>
        <div className="text-[0.8125rem] text-[var(--color-text-muted)] truncate">{user?.email}</div>
        <div className="text-[0.8125rem] text-[var(--color-primary)] font-semibold mt-0.5 capitalize truncate">Role: {user?.role?.toLowerCase()}</div>
      </div>
    </div>
  );

  const themeRow = (
    <button
      type="button"
      onClick={cycleTheme}
      className="w-full flex items-center justify-between min-h-12 px-3 rounded-[var(--radius-md)] text-[0.875rem] text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)]"
    >
      <span className="flex items-center gap-2"><ThemeIcon className="w-4 h-4 text-[var(--color-primary)]" /> Theme</span>
      <span className="font-semibold capitalize">{mode}</span>
    </button>
  );

  const studentIdRow = user?.studentId && (
    <div className="flex items-center justify-between text-[0.875rem] px-3 min-h-10">
      <span className="text-[var(--color-text-muted)]">Student ID</span>
      <span className="font-semibold text-[var(--color-on-surface)]">{user.studentId}</span>
    </div>
  );

  const profileActions = (
    <>
      {user?.role === "INSTRUCTOR" && (
        <MenuSheetItem
          icon={<CalendarClock className="w-4 h-4 text-[var(--color-primary)]" />}
          onClick={() => { close(); setIsScheduleModalOpen(true); }}
        >
          Configure schedule
        </MenuSheetItem>
      )}
      {canInstall && (
        <MenuSheetItem
          icon={<Download className="w-4 h-4 text-[var(--color-primary)]" />}
          onClick={() => { close(); void promptInstall(); }}
        >
          Install app
        </MenuSheetItem>
      )}
      <MenuSheetItem
        tone="danger"
        icon={<LogOut className="w-4 h-4" />}
        onClick={() => { close(); logout(); }}
      >
        Sign out
      </MenuSheetItem>
    </>
  );

  return (
    <div className="fixed top-0 inset-x-0 z-40 w-full pointer-events-none">
      <AnimatePresence>
        {isProfileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="hidden sm:block fixed inset-0 bg-[#060810]/40 pointer-events-auto"
            style={{ zIndex: -1 }}
            onClick={close}
          />
        )}
      </AnimatePresence>
      <header className="pointer-events-auto w-full h-[calc(3rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-4 glass-strong rounded-b-[var(--radius-xl)] shadow-[var(--shadow-float)] flex items-center transition-[transform,opacity] duration-200">
        <div className="flex items-center justify-between gap-2 max-w-[1100px] mx-auto w-full min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1 rounded-lg text-[var(--color-on-primary)] accent-gradient">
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
                <div className="w-8 h-8 rounded-full bg-[var(--color-primary-container)] text-[var(--color-on-primary-container)] ring-1 ring-[var(--color-primary)]/30 flex items-center justify-center font-bold text-[0.8125rem]">
                  {(user?.name || "U").slice(0, 1).toUpperCase()}
                </div>
              </button>

              {/* Desktop popover */}
              <AnimatePresence>
                {isProfileOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -8 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="hidden sm:block absolute right-0 mt-2 w-72 glass-strong rounded-[var(--radius-lg)] p-4 shadow-[var(--shadow-float)] z-50"
                    role="menu"
                  >
                    {accountHeader}
                    <div className="py-2 border-b border-[var(--glass-border)] space-y-1">
                      {themeRow}
                      {studentIdRow}
                    </div>
                    <div className="pt-2">{profileActions}</div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Mobile bottom sheet */}
              <MenuSheet open={isProfileOpen} onClose={close} title="Account">
                {accountHeader}
                <div className="pt-1">{themeRow}{studentIdRow}</div>
                {profileActions}
              </MenuSheet>
            </div>
          </div>
        </div>
      </header>
    </div>
  );
};
