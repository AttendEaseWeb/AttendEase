import React, { createContext, useContext, useState, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "info";

interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
}

interface NotificationContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(
  undefined,
);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = "info") => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, message }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const contextValue = useMemo(() => ({ showToast }), [showToast]);

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] lg:bottom-5 inset-x-0 lg:inset-x-auto lg:right-5 z-[110] flex flex-col gap-2 max-w-md w-full mx-auto lg:mx-0 px-4 transform-gpu pointer-events-none [&>*]:pointer-events-auto"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              role={toast.type === "error" ? "alert" : "status"}
              initial={{ opacity: 0, y: 20, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              className="flex items-center justify-between gap-3 p-3.5 glass-strong rounded-[var(--radius-lg)] shadow-[var(--shadow-float)] text-[var(--color-on-surface)] text-body-small font-medium"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-9 h-9 rounded-[12px] border inline-flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor:
                      toast.type === "success"
                        ? "var(--color-success-tint)"
                        : toast.type === "error"
                          ? "var(--color-danger-tint)"
                          : "var(--color-primary-container)",
                    borderColor:
                      toast.type === "success"
                        ? "var(--color-success-border)"
                        : toast.type === "error"
                          ? "var(--color-danger-border)"
                          : "var(--color-accent-border)",
                    color:
                      toast.type === "success"
                        ? "var(--color-status-present)"
                        : toast.type === "error"
                          ? "var(--color-status-absent)"
                          : "var(--color-on-primary-container)",
                  }}
                >
                  {toast.type === "success" && <CheckCircle2 className="w-5 h-5" aria-hidden="true" />}
                  {toast.type === "error" && <AlertCircle className="w-5 h-5" aria-hidden="true" />}
                  {toast.type === "info" && <Info className="w-5 h-5" aria-hidden="true" />}
                </span>
                <span className="break-words">{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                aria-label="Dismiss notification"
                className="press ml-1 p-2 min-h-11 min-w-11 inline-flex items-center justify-center rounded-full text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)] transition-[transform,opacity,background-color] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </NotificationContext.Provider>
  );
};

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error(
      "useNotification must be used within a NotificationProvider",
    );
  }
  return context;
};
