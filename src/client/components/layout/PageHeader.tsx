import React from "react";
import { MoreHorizontal } from "lucide-react";
import { useScrollCollapsed } from "../../hooks/useScrollCollapsed";

export interface PageMenuItem {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
}

/**
 * Title row: H1 24px/700 on the left, one primary action on the right.
 * Secondary actions live in the "..." menu.
 */
export const PageHeader: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
  menu?: PageMenuItem[];
}> = ({ title, description, action, menu }) => {
  const isCollapsed = useScrollCollapsed();
  return (
  <div className="flex items-start justify-between gap-3">
    <div className="min-w-0">
      <h1 className={`font-bold tracking-tight text-[var(--color-on-surface)] break-words transition-[font-size,line-height] duration-[250ms] ease-[var(--ease-ios)] ${isCollapsed ? "text-[1.125rem] leading-6" : "text-[1.5rem] leading-8"}`}>{title}</h1>
      {description && (
        <p className={`text-[0.875rem] leading-5 text-[var(--color-text-muted)] truncate transition-opacity duration-[250ms] ease-[var(--ease-ios)] ${isCollapsed ? "opacity-0 h-0 mt-0" : "opacity-100 mt-1"}`}>{description}</p>
      )}
    </div>
    {(action || (menu && menu.length > 0)) && (
      <div className="flex items-center gap-2 shrink-0">
        {menu && menu.length > 0 && (
          <details className="relative group">
            <summary
              aria-label="More actions"
              className="list-none min-h-12 min-w-12 inline-flex items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-on-surface)] cursor-pointer hover:bg-[var(--color-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] [&::-webkit-details-marker]:hidden"
            >
              <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
            </summary>
            <div className="absolute right-0 z-50 mt-2 w-56 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-[var(--card-highlight),var(--elevation-3)]">
              {menu.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={(e) => {
                    item.onClick();
                    (e.currentTarget.closest("details") as HTMLDetailsElement | null)?.removeAttribute("open");
                  }}
                  className="w-full flex items-center gap-3 min-h-12 px-3 rounded-xl text-[0.875rem] font-medium text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)] text-left"
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          </details>
        )}
        {action}
      </div>
    )}
  </div>
  );
};
