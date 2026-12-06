import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useDragControls } from "motion/react";

/**
 * Mobile bottom sheet for menus and compact pickers.
 */
export const MenuSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  const dragControls = useDragControls();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="sm:hidden fixed inset-0 z-[105] flex items-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
            className="absolute inset-0 bg-[#060810]/65 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title || "Menu"}
            initial={{ y: 260, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 260, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 650) onClose();
            }}
            className="relative w-full glass-strong rounded-t-[var(--radius-xl)] shadow-[var(--shadow-float)] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          >
            <div
              className="py-2 -mt-1 touch-none cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => dragControls.start(e)}
              aria-hidden="true"
            >
              <div className="sheet-grabber" />
            </div>
            {title && (
              <h2 className="px-2 pb-2.5 text-[1.0625rem] font-bold text-[var(--color-on-surface)]">
                {title}
              </h2>
            )}
            <div className="space-y-1.5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
};

export const MenuSheetItem: React.FC<{
  icon?: React.ReactNode;
  children: React.ReactNode;
  onClick?: () => void;
  tone?: "default" | "danger";
}> = ({ icon, children, onClick, tone = "default" }) => (
  <button
    type="button"
    onClick={onClick}
    className={`press w-full flex items-center gap-3 min-h-12 px-3.5 rounded-[var(--radius-md)] text-[0.9375rem] font-medium text-left transition-[transform,opacity,background-color] cursor-pointer ${
      tone === "danger"
        ? "text-[var(--color-status-absent)] bg-[var(--color-danger-tint)] border border-[var(--color-danger-border)]"
        : "text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)]"
    }`}
  >
    {icon && <span className="shrink-0" aria-hidden="true">{icon}</span>}
    <span className="truncate">{children}</span>
  </button>
);
