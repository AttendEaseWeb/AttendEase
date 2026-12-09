import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "../../context/AuthContext";
import { useSchedule } from "../../context/ScheduleContext";
import { useNotification } from "../../context/NotificationContext";
import { countPendingLocalFirst } from "../../localfirst/sync";
import { useTheme } from "../../context/ThemeContext";
import { useInstallPrompt } from "../../hooks/useInstallPrompt";
import { useScrollCollapsed } from "../../hooks/useScrollCollapsed";
import { SyncStatus } from "../common/SyncStatus";
import { SyncStatusPanel } from "../common/SyncStatusPanel";
import { Avatar } from "../common/Avatar";
import { Badge } from "../common/Badge";
import { MenuSheet, MenuSheetItem } from "../common/MenuSheet";
import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Download,
  LogOut,
  RefreshCw,
  Monitor,
  Moon,
  Sun,
} from "lucide-react";

interface NavbarProps {
  activeTab: string;
}

const TAB_TITLES: Record<string, string> = {
  dashboard: "Dashboard",
  events: "Classes",
  attendance: "Attendance",
  users: "Directory",
};

/** Sticky translucent iOS top bar with collapsing large-title mirror on scroll. */
export const Navbar: React.FC<NavbarProps> = ({ activeTab }) => {
  const { user, logout } = useAuth();
  const { showToast } = useNotification();
  const { setIsScheduleModalOpen } = useSchedule();
  const { mode, setMode } = useTheme();
  const { canInstall, promptInstall } = useInstallPrompt();
  const isCollapsed = useScrollCollapsed();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isSyncOpen, setIsSyncOpen] = useState(false);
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
  const roleVariant = user?.role === "ADMIN" ? "rose" : user?.role === "INSTRUCTOR" ? "indigo" : "success";
  const pageTitle = TAB_TITLES[activeTab] || "AttendEase";

  const accountHeader = (
    <div className="flex items-center gap-3 pb-3 relative">
      <Avatar name={user?.name || "U"} size="lg" singleInitial />
      <div className="min-w-0 flex-1">
        <div className="font-display font-bold text-[0.9375rem] text-[var(--color-on-surface)] truncate">{user?.name}</div>
        <div className="text-[0.8125rem] font-normal text-[var(--color-text-muted)] truncate">{user?.email}</div>
        <div className="mt-1.5">
          <Badge variant={roleVariant} size="sm" className="capitalize">
            {user?.role?.toLowerCase()}
          </Badge>
        </div>
      </div>
      <hr className="divider-fade absolute bottom-0 inset-x-0" aria-hidden="true" />
    </div>
  );

  const themeRow = (
    <button
      type="button"
      onClick={cycleTheme}
      className="press w-full flex items-center justify-between min-h-12 px-3 rounded-[var(--radius-md)] text-[0.875rem] text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)] transition-colors cursor-pointer"
    >
      <span className="flex items-center gap-2.5">
        <ThemeIcon className="w-4 h-4 text-[var(--color-primary)]" aria-hidden="true" />
        <span>Appearance</span>
      </span>
      <span className="flex items-center gap-1 font-semibold capitalize text-[var(--color-text-muted)]">
        {mode}
        <ChevronRight className="w-4 h-4 opacity-60" aria-hidden="true" />
      </span>
    </button>
  );

  const studentIdRow = user?.studentId && (
    <div className="flex items-center justify-between text-[0.875rem] px-3 min-h-11">
      <span className="text-[var(--color-text-muted)]">Student ID</span>
      <span className="font-mono font-semibold text-[var(--color-on-surface)] tabular-nums">{user.studentId}</span>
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
        icon={<RefreshCw className="w-4 h-4 text-[var(--color-primary)]" />}
        onClick={() => { close(); setIsSyncOpen(true); }}
      >
        Sync status
      </MenuSheetItem>
      <MenuSheetItem
        tone="danger"
        icon={<LogOut className="w-4 h-4" />}
        onClick={async () => {
          close();
          const pending = await countPendingLocalFirst().catch(() => 0);
          if (pending > 0) {
            showToast(`Sync ${pending} pending item${pending === 1 ? "" : "s"} first — they would be lost on logout.`, "error");
            return;
          }
          await logout();
        }}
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
            transition={{ duration: 0.2 }}
            className="hidden sm:block fixed inset-0 bg-black/50 pointer-events-auto"
            style={{ zIndex: -1 }}
            onClick={close}
          />
        )}
      </AnimatePresence>
      <header className="pointer-events-auto w-full min-h-[calc(3.25rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-4 glass-bar rounded-b-[var(--radius-xl)] border-t-0 flex items-center">
        <div className="relative flex items-center justify-between gap-2 max-w-[1100px] mx-auto w-full min-w-0 h-[3.25rem]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-[10px] inline-flex items-center justify-center text-[var(--color-on-primary)] accent-gradient shadow-[var(--elevation-1)] shrink-0">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            </div>
            <span
              className={`font-display font-extrabold text-[1.0625rem] tracking-tight text-[var(--color-on-surface)] truncate transition-[transform,opacity] duration-[var(--motion-base)] ease-[var(--ease-ios)] ${
                isCollapsed ? "opacity-0 -translate-y-1 sm:opacity-100 sm:translate-y-0" : "opacity-100 translate-y-0"
              }`}
            >
              AttendEase
            </span>
          </div>

          {/* Collapsed compact screen title on scroll (mobile/compact view) */}
          <span
            aria-hidden={!isCollapsed}
            className={`sm:hidden pointer-events-none absolute left-1/2 -translate-x-1/2 font-display font-bold text-[0.9375rem] tracking-tight text-[var(--color-on-surface)] transition-[transform,opacity] duration-[var(--motion-base)] ease-[var(--ease-ios)] ${
              isCollapsed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1"
            }`}
          >
            {pageTitle}
          </span>

          <div className="flex items-center gap-1 shrink-0">
            <SyncStatus />

            <div className="relative shrink-0" ref={menuRef}>
              <button
                type="button"
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="press flex items-center rounded-full min-h-11 min-w-11 justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] cursor-pointer"
                title="Account info"
                aria-label="Account menu"
                aria-expanded={isProfileOpen}
                aria-haspopup="menu"
              >
                <Avatar name={user?.name || "U"} size="sm" singleInitial />
              </button>

              {/* Desktop popover */}
              <AnimatePresence>
                {isProfileOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.94, y: -8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -6 }}
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    className="hidden sm:block absolute right-0 mt-2 w-72 glass-strong rounded-[var(--radius-lg)] p-4 shadow-[var(--shadow-float)] z-50"
                    role="menu"
                  >
                    {accountHeader}
                    <div className="py-2 space-y-1 relative">
                      {themeRow}
                      {studentIdRow}
                      <hr className="divider-fade mt-1" aria-hidden="true" />
                    </div>
                    <div className="pt-2 space-y-1">{profileActions}</div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Mobile bottom sheet */}
              <MenuSheet open={isProfileOpen} onClose={close} title="Account">
                {accountHeader}
                <div className="pt-1 divide-fade">{themeRow}{studentIdRow}</div>
                <div className="pt-2 space-y-1.5">{profileActions}</div>
              </MenuSheet>
              <MenuSheet open={isSyncOpen} onClose={() => setIsSyncOpen(false)} title="Sync status">
                <SyncStatusPanel />
              </MenuSheet>
            </div>
          </div>
        </div>
      </header>
    </div>
  );
};
