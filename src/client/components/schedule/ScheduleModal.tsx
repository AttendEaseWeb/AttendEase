import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useSchedule } from "../../context/ScheduleContext";
import { offlineCapableFetch } from "../../utils/sync";
import { useAuth } from "../../context/AuthContext";
import { Modal } from "../common/Modal";
import { Skeleton } from "../common/Skeleton";
import { Button } from "../common/Button";
import { Plus, Trash2, CalendarClock } from "lucide-react";
import { ClassSection } from "../../../shared/types/class";

const DAYS_OF_WEEK = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

interface ScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ScheduleModal: React.FC<ScheduleModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { schedule, addEntry, removeEntry, updateEntry } = useSchedule();
  const { user } = useAuth();
  const [sections, setSections] = useState<ClassSection[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<number>(
    new Date().getDay() === 0
      ? 1
      : new Date().getDay() > 5
        ? 1
        : new Date().getDay(),
  );

  useEffect(() => {
    if (isOpen && user) {
      const fetchSections = async () => {
        setIsLoading(true);
        try {
          const response = await offlineCapableFetch("/api/classes");
          const data = await response.json();
          const mySections = data.filter(
            (s: ClassSection) => s.instructorId === user.id,
          );
          setSections(mySections);
        } catch (error) {
          console.error("Failed to load sections", error);
        } finally {
          setIsLoading(false);
        }
      };
      fetchSections();
    }
  }, [isOpen, user]);

  const handleAddEntry = () => {
    if (sections.length === 0) return;

    addEntry({
      dayOfWeek: activeTab,
      startTime: "08:00",
      endTime: "09:00",
      sectionId: sections[0].id,
      subject: sections[0].subjects[0] || "General",
    });
  };

  const currentDayEntries = schedule
    .filter((e) => e.dayOfWeek === activeTab)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <CalendarClock className="w-5 h-5 text-[var(--color-primary)]" />
          <span>My Class Schedule</span>
        </div>
      }
      maxWidth="lg"
    >
      <div className="flex flex-col space-y-5">
        <p className="text-body-medium text-[var(--color-text-muted)]">
          Configure your weekly schedule here. Classes matching the current time
          will be automatically highlighted on your Dashboard and Classes tabs.
        </p>

        {/* Days of Week Tabs */}
        <div className="flex overflow-x-auto pb-1 gap-2 no-scrollbar snap-x-scroll">
          {[1, 2, 3, 4, 5].map((day) => {
            const isSelected = activeTab === day;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setActiveTab(day)}
                className={`press relative px-4 min-h-11 rounded-[var(--radius-pill)] whitespace-nowrap font-semibold text-label-large transition-colors shrink-0 cursor-pointer ${
                  isSelected
                    ? "text-[var(--color-on-primary)]"
                    : "bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)] hover:bg-[var(--color-surface-3)]"
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="schedule-day-pill"
                    aria-hidden="true"
                    transition={{ type: "spring", stiffness: 420, damping: 30 }}
                    className="pointer-events-none absolute inset-0 rounded-[var(--radius-pill)] accent-gradient shadow-[0_6px_16px_var(--color-primary-glow)]"
                  />
                )}
                <span className="relative z-10">{DAYS_OF_WEEK[day]}</span>
              </button>
            );
          })}
        </div>

        {/* Entries List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-title-small font-semibold text-[var(--color-on-surface)]">
              {DAYS_OF_WEEK[activeTab]}'s Schedule
            </h4>
            <Button
              variant="tonal"
              size="sm"
              className="rounded-[var(--radius-pill)]"
              icon={<Plus className="w-4 h-4" />}
              onClick={handleAddEntry}
              disabled={sections.length === 0}
            >
              Add Slot
            </Button>
          </div>

          {isLoading ? (
            <div role="status" aria-label="Loading sections" className="py-2 space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : sections.length === 0 ? (
            <div className="py-8 text-center glass-card rounded-[var(--radius-lg)] text-[var(--color-text-muted)]">
              You don't have any sections assigned to you yet.
            </div>
          ) : currentDayEntries.length === 0 ? (
            <div className="py-8 text-center glass-card rounded-[var(--radius-lg)] text-[var(--color-text-muted)]">
              No classes scheduled for {DAYS_OF_WEEK[activeTab]}.
            </div>
          ) : (
            <div className="space-y-3">
              <AnimatePresence>
                {currentDayEntries.map((entry) => (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
                    className="flex flex-col sm:flex-row gap-3 p-4 surface-card rounded-[var(--radius-lg)] items-start sm:items-center"
                  >
                    <div className="flex items-end gap-2 w-full sm:w-auto shrink-0">
                      <label className="flex flex-col gap-1 text-label-small font-semibold text-[var(--color-text-muted)]">
                        Start
                        <input
                          type="time"
                          value={entry.startTime}
                          onChange={(e) =>
                            updateEntry(entry.id, {
                              ...entry,
                              startTime: e.target.value,
                            })
                          }
                          className="glass-input min-h-11 px-3 py-1.5 text-body-medium tabular-nums"
                          required
                        />
                      </label>
                      <span className="text-[var(--color-text-muted)] pb-3">-</span>
                      <label className="flex flex-col gap-1 text-label-small font-semibold text-[var(--color-text-muted)]">
                        End
                        <input
                          type="time"
                          value={entry.endTime}
                          onChange={(e) =>
                            updateEntry(entry.id, {
                              ...entry,
                              endTime: e.target.value,
                            })
                          }
                          className="glass-input min-h-11 px-3 py-1.5 text-body-medium tabular-nums"
                          required
                        />
                      </label>
                    </div>

                    <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        aria-label="Class section"
                        value={entry.sectionId}
                        onChange={(e) => {
                          const newSection = sections.find(
                            (s) => s.id === e.target.value,
                          );
                          updateEntry(entry.id, {
                            ...entry,
                            sectionId: e.target.value,
                            subject: newSection?.subjects[0] || entry.subject,
                          });
                        }}
                        className="glass-input px-3 py-2 text-body-medium"
                      >
                        {sections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.sectionName}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="Subject"
                        value={entry.subject}
                        onChange={(e) =>
                          updateEntry(entry.id, {
                            ...entry,
                            subject: e.target.value,
                          })
                        }
                        className="glass-input px-3 py-2 text-body-medium"
                      >
                        {sections
                          .find((s) => s.id === entry.sectionId)
                          ?.subjects.map((sub) => (
                            <option key={sub} value={sub}>
                              {sub}
                            </option>
                          )) || (
                          <option value={entry.subject}>{entry.subject}</option>
                        )}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeEntry(entry.id)}
                      className="press p-2 min-h-11 min-w-11 inline-flex items-center justify-center rounded-full border border-[var(--color-danger-border)] bg-[var(--color-danger-tint)] text-[var(--color-status-absent)] transition-[transform,opacity] ml-auto shrink-0 cursor-pointer"
                      title="Remove slot"
                      aria-label="Remove slot"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>

        <div className="pt-4 relative flex justify-end">
          <hr className="divider-fade absolute top-0 inset-x-0" aria-hidden="true" />
          <Button onClick={onClose} className="rounded-[var(--radius-pill)] min-w-32">Done</Button>
        </div>
      </div>
    </Modal>
  );
};
