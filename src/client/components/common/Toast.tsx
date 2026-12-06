import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

type ToastKind = "info" | "success" | "error";
type ToastItem = { id: string; message: string; kind: ToastKind };
const ToastContext = createContext<{ push: (message: string, kind?: ToastKind) => void } | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((message: string, kind: ToastKind = "info") => {
    const id = crypto.randomUUID();
    setItems((prev) => [...prev, { id, message, kind }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3200);
  }, []);
  const value = useMemo(() => ({ push }), [push]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed top-4 right-4 z-[60] flex flex-col gap-2 w-[min(92vw,360px)]" aria-live="polite" aria-relevant="additions">
        {items.map((t) => (
          <div key={t.id} role="status" className="px-4 py-3 rounded-[var(--radius-md)] shadow-[var(--elevation-2)] border text-body-small"
            style={{
              background: "var(--color-surface)",
              color: "var(--color-on-surface)",
              borderColor: t.kind === "error" ? "var(--color-error)" : t.kind === "success" ? "var(--color-status-present)" : "var(--color-outline-variant)",
            }}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
