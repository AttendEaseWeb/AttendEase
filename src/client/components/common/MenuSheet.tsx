import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, useDragControls } from "motion/react";

/**
 * Mobile bottom sheet for menus. Desktop keeps its popover; render this with
 * `sm:hidden` semantics (the component hides itself at sm+).
 */
export const MenuSheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  const dragControls = useDragControls();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="sm:hidden fixed inset-0 z-[90] flex items-end">
      <div
        className="absolute inset-0 bg-[#060810]/60 backdrop-blur-md"
        onClick={onClose}
        aria-hidden="true"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={title || "Menu"}
        initial={{ y: 260, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
        drag="y"
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 100 || info.velocity.y > 700) onClose();
        }}
        className="relative w-full glass-strong rounded-t-[var(--radius-xl)] shadow-[var(--shadow-float)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <div
          className="py-2 -mt-1 touch-none cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => dragControls.start(e)}
          aria-hidden="true"
        >
          <div className="sheet-grabber" />
        </div>
        {title && (
          <h2 className="px-2 pb-2 text-[1rem] font-bold text-[var(--color-on-surface)]">{title}</h2>
        )}
        <div className="space-y-1">{children}</div>
      </motion.div>
    </div>,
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
    className={`w-full flex items-center gap-3 min-h-12 px-3 rounded-[var(--radius-md)] text-[0.9375rem] font-medium text-left transition-[transform,opacity] ${
      tone === "danger"
        ? "text-[var(--color-status-absent)] hover:bg-[var(--color-status-absent-bg)]"
        : "text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)]"
    }`}
  >
    {icon && <span className="shrink-0" aria-hidden="true">{icon}</span>}
    <span className="truncate">{children}</span>
  </button>
);
