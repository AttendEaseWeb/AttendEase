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
 * Large iOS title row: H1 24px/700 on the left, one primary action on the right.
 * Secondary actions live in the "..." bottom sheet.
 * Collapses smoothly via transform/opacity only on scroll.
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
    <div className="flex items-start justify-between gap-2 sm:gap-3">
      <div className="min-w-0 flex-1">
        <h1
          className="origin-left font-display text-[1.5rem] leading-8 font-extrabold tracking-tight text-gradient break-words transform-gpu transition-[transform,opacity] duration-[var(--motion-base)] ease-[var(--ease-ios)]"
          style={{
            transform: isCollapsed ? "scale(0.84) translate3d(0, -2px, 0)" : "scale(1) translate3d(0, 0, 0)",
            opacity: isCollapsed ? 0.55 : 1,
          }}
        >
          {title}
        </h1>
        {description && (
          <p
            className={`text-[0.875rem] leading-5 font-normal text-[var(--color-text-muted)] line-clamp-2 break-words mt-0.5 transition-[transform,opacity] duration-[var(--motion-base)] ease-[var(--ease-ios)] ${
              isCollapsed ? "opacity-0 -translate-y-1" : "opacity-100 translate-y-0"
            }`}
          >
            {description}
          </p>
        )}
      </div>
      {(action || (menu && menu.length > 0)) && (
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {menu && menu.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setIsMenuOpen(true)}
                aria-label="More options"
                aria-haspopup="dialog"
                aria-expanded={isMenuOpen}
                className="press min-h-11 min-w-11 inline-flex items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] hover:bg-[var(--color-surface-3)] text-[var(--color-on-surface)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] cursor-pointer shrink-0"
              >
                <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
              </button>
              <MenuSheet open={isMenuOpen} onClose={() => setIsMenuOpen(false)} title="More options">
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
