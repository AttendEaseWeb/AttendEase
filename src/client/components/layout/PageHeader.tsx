import React, { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { useScrollCollapsed } from "../../hooks/useScrollCollapsed";
import { MenuSheet, MenuSheetItem } from "../common/MenuSheet";

export interface PageMenuItem {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
}

/**
 * Title row: H1 24px/700 on the left, one primary action on the right.
 * Secondary actions live in the "..." menu (bottom sheet on mobile).
 * On scroll the title scales down with transform only, and the description fades.
 */
export const PageHeader: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
  menu?: PageMenuItem[];
}> = ({ title, description, action, menu }) => {
  const isCollapsed = useScrollCollapsed();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1
          className="origin-left text-[1.5rem] leading-8 font-bold tracking-tight text-[var(--color-on-surface)] break-words transform-gpu transition-transform duration-[250ms] ease-[var(--ease-ios)]"
          style={{ transform: isCollapsed ? "scale(0.75)" : "scale(1)" }}
        >
          {title}
        </h1>
        {description && (
          <p
            className={`text-[0.875rem] leading-5 text-[var(--color-text-muted)] truncate transition-opacity duration-[250ms] ease-[var(--ease-ios)] ${
              isCollapsed ? "opacity-0" : "opacity-100 mt-1"
            }`}
          >
            {description}
          </p>
        )}
      </div>
      {(action || (menu && menu.length > 0)) && (
        <div className="flex items-center gap-2 shrink-0">
          {menu && menu.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setIsMenuOpen(true)}
                aria-label="More actions"
                aria-haspopup="dialog"
                aria-expanded={isMenuOpen}
                className="min-h-12 min-w-12 inline-flex items-center justify-center rounded-full glass text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
              >
                <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
              </button>
              <MenuSheet open={isMenuOpen} onClose={() => setIsMenuOpen(false)} title="More actions">
                {menu.map((item) => (
                  <MenuSheetItem
                    key={item.label}
                    icon={item.icon}
                    onClick={() => {
                      setIsMenuOpen(false);
                      item.onClick();
                    }}
                  >
                    {item.label}
                  </MenuSheetItem>
                ))}
              </MenuSheet>
            </>
          )}
          {action}
        </div>
      )}
    </div>
  );
};
