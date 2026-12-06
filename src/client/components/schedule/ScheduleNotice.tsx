import React from "react";
import { useSchedule } from "../../context/ScheduleContext";
import { useAuth } from "../../context/AuthContext";
import { CalendarClock, X, Settings } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export const ScheduleNotice: React.FC = () => {
  const { isConfigured, hideNotice, setHideNotice, setIsScheduleModalOpen } =
    useSchedule();
  const { user } = useAuth();

  if (user?.role !== "INSTRUCTOR" || isConfigured || hideNotice) {
    return null;
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
        className="overflow-hidden"
      >
        <div
          className="relative glass-card border border-[var(--color-warning-border)] rounded-[var(--radius-lg)] p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 overflow-hidden"
          style={{
            backgroundImage: "linear-gradient(135deg, var(--color-warning-wash) 0%, transparent 65%)",
          }}
        >
          <button
            type="button"
            onClick={() => setHideNotice(true)}
            className="press absolute top-2 right-2 min-h-11 min-w-11 inline-flex items-center justify-center text-[var(--color-status-late)] hover:bg-[var(--color-warning-tint)] rounded-full transition-[transform,opacity] cursor-pointer"
            title="Hide for now"
            aria-label="Hide schedule notice"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-start gap-3 pr-10">
            <div
              className="w-10 h-10 rounded-[var(--radius-md)] border inline-flex items-center justify-center shrink-0"
              style={{
                backgroundColor: "var(--color-warning-tint)",
                borderColor: "var(--color-warning-border)",
                color: "var(--color-status-late)",
              }}
            >
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-title-small font-bold text-[var(--color-on-surface)]">
                Set up your class schedule
              </h3>
              <p className="text-body-small text-[var(--color-text-muted)] mt-0.5">
                Configure your schedule to automatically highlight ongoing classes and subjects.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsScheduleModalOpen(true)}
            className="press flex items-center gap-2 px-4 min-h-11 border rounded-[var(--radius-pill)] text-label-large font-semibold transition-[transform,opacity] shrink-0 w-full sm:w-auto justify-center cursor-pointer"
            style={{
              backgroundColor: "var(--color-warning-tint)",
              borderColor: "var(--color-warning-border)",
              color: "var(--color-status-late)",
            }}
          >
            <Settings className="w-4 h-4" />
            Configure Schedule
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
