/**
 * Collapsible floating bottom pill navigation bar with native pointer swipe gestures:
 * - Swipe left  -> collapses to a 54px hamburger circle docked bottom-left
 * - Swipe right -> collapses to a 54px hamburger circle docked bottom-right
 * - Swipe down  -> collapses to a 54px hamburger circle docked bottom-center
 * - Tap circle  -> morphs back into the full centered navigation bar
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useAuth } from "../../context/AuthContext";
import { useNavDock } from "../../context/NavDockContext";
import { useScrollDirection } from "../../hooks/useScrollCollapsed";
import {
  ChevronDown,
  ClipboardCheck,
  LayoutDashboard,
  Menu,
  School,
  Users,
} from "lucide-react";
import { triggerHaptic } from "../../utils/haptics";
import {
  COLLAPSED_CIRCLE_SIZE_PX,
  DRAG_CLICK_CANCEL_PX,
  dampDragOffset,
  evaluateSwipeCollapse,
  isPointInBottomSystemZone,
} from "../../utils/navDockState";

interface FloatingDockProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const MORPH_EASE = [0.22, 1, 0.36, 1] as const;

export const FloatingDock: React.FC<FloatingDockProps> = ({
  activeTab,
  setActiveTab,
}) => {
  const { user } = useAuth();
  const {
    navState,
    isCollapsed,
    isKeyboardOpen,
    focusRequest,
    clearFocusRequest,
    collapseTo,
    collapseToLast,
    expand,
  } = useNavDock();
  const isCompact = useScrollDirection(activeTab);
  const prefersReducedMotion = useReducedMotion();

  const trackRef = useRef<HTMLDivElement>(null);
  const circleButtonRef = useRef<HTMLButtonElement>(null);
  const activeTabButtonRef = useRef<HTMLButtonElement>(null);

  const [trackWidth, setTrackWidth] = useState(0);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [isDragging, setIsDragging] = useState(false);

  const dragMovedRef = useRef(false);
  const cleanupListenersRef = useRef<(() => void) | null>(null);

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    ...(user?.role !== "STUDENT"
      ? [{ id: "events", label: "Classes", icon: School }]
      : []),
    { id: "attendance", label: "Attendance", icon: ClipboardCheck },
    ...(user?.role === "ADMIN"
      ? [{ id: "users", label: "Directory", icon: Users }]
      : []),
  ];

  // Measure horizontal gutter-to-gutter track width so left/right dock aligns with page margins
  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const measure = () => setTrackWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Move keyboard/screen-reader focus when state changes via user/keyboard trigger
  useEffect(() => {
    if (!focusRequest) return;
    const rafId = requestAnimationFrame(() => {
      if (focusRequest === "to-circle") {
        circleButtonRef.current?.focus();
      } else if (focusRequest === "to-active-tab") {
        activeTabButtonRef.current?.focus();
      }
      clearFocusRequest();
    });
    return () => cancelAnimationFrame(rafId);
  }, [focusRequest, isCollapsed, clearFocusRequest]);

  // Clean up any dangling global pointer listeners on unmount
  useEffect(() => {
    return () => {
      cleanupListenersRef.current?.();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isCollapsed || isKeyboardOpen) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    const viewportH =
      typeof window !== "undefined" ? window.innerHeight : 0;
    if (isPointInBottomSystemZone(e.clientY, viewportH)) {
      return;
    }

    cleanupListenersRef.current?.();
    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    const startTime = performance.now();
    dragMovedRef.current = false;

    const onPointerMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      const dist = Math.hypot(dx, dy);

      if (dist > DRAG_CLICK_CANCEL_PX) {
        dragMovedRef.current = true;
        setIsDragging(true);
        setDragOffset(dampDragOffset(dx, dy));
      }
    };

    const finishGesture = (endEvent: PointerEvent, cancelled: boolean) => {
      if (endEvent.pointerId !== pointerId) return;
      cleanup();

      const dx = endEvent.clientX - startX;
      const dy = endEvent.clientY - startY;
      const durationMs = performance.now() - startTime;

      setIsDragging(false);
      setDragOffset({ x: 0, y: 0 });

      if (!cancelled && dragMovedRef.current) {
        const target = evaluateSwipeCollapse({
          dx,
          dy,
          durationMs,
          startY,
          viewportHeight:
            typeof window !== "undefined" ? window.innerHeight : undefined,
        });
        if (target) {
          triggerHaptic(20);
          collapseTo(target, { moveFocus: true });
        }
      }

      if (dragMovedRef.current) {
        window.setTimeout(() => {
          dragMovedRef.current = false;
        }, 60);
      }
    };

    const onPointerUp = (upEvent: PointerEvent) => finishGesture(upEvent, false);
    const onPointerCancel = (cancelEvent: PointerEvent) =>
      finishGesture(cancelEvent, true);

    const cleanup = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      cleanupListenersRef.current = null;
    };

    cleanupListenersRef.current = cleanup;
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragMovedRef.current) {
      e.preventDefault();
      e.stopPropagation();
      dragMovedRef.current = false;
    }
  };

  const maxOffset = Math.max(0, (trackWidth - COLLAPSED_CIRCLE_SIZE_PX) / 2);
  const dockX =
    navState === "collapsed-left"
      ? -maxOffset
      : navState === "collapsed-right"
        ? maxOffset
        : 0;

  const morphTransition = isDragging
    ? { duration: 0 }
    : prefersReducedMotion
      ? { duration: 0.01 }
      : { duration: 0.25, ease: MORPH_EASE };

  const fadeTransition = prefersReducedMotion
    ? { duration: 0.14 }
    : { duration: 0.16, ease: MORPH_EASE };

  return (
    <div
      data-nav-state={navState}
      data-keyboard-open={isKeyboardOpen ? "true" : "false"}
      className={`fixed bottom-[calc(env(safe-area-inset-bottom)+24px)] inset-x-4 sm:inset-x-6 z-30 pointer-events-none transition-opacity duration-200 ${
        isKeyboardOpen ? "opacity-0" : "opacity-100"
      }`}
    >
      <div
        ref={trackRef}
        className="max-w-[1100px] mx-auto w-full flex justify-center"
      >
        <motion.div
          onPointerDown={handlePointerDown}
          onClickCapture={handleClickCapture}
          initial={false}
          animate={{
            x: dockX + (isDragging ? dragOffset.x : 0),
            y: isDragging ? dragOffset.y : 0,
            width: isCollapsed ? COLLAPSED_CIRCLE_SIZE_PX : "auto",
          }}
          transition={morphTransition}
          style={{
            touchAction: "none",
            backdropFilter: "var(--glass-blur)",
            WebkitBackdropFilter: "var(--glass-blur)",
          }}
          className={`relative h-[54px] max-w-full overflow-hidden bg-[var(--color-surface-card)] border border-[var(--color-outline)] shadow-[var(--elevation-3)] rounded-[var(--radius-pill)] flex items-center justify-center ${
            isKeyboardOpen ? "pointer-events-none" : "pointer-events-auto"
          }`}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {isCollapsed ? (
              <motion.button
                key="dock-collapsed-trigger"
                ref={circleButtonRef}
                type="button"
                aria-label="Open navigation"
                aria-expanded={false}
                tabIndex={isKeyboardOpen ? -1 : 0}
                initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.85 }}
                transition={fadeTransition}
                onClick={() => {
                  if (isKeyboardOpen) return;
                  triggerHaptic(20);
                  expand({ moveFocus: true });
                }}
                className="press w-[54px] h-[54px] min-w-[44px] min-h-[44px] rounded-full inline-flex items-center justify-center text-[var(--color-primary)] hover:bg-[var(--color-surface-2)]/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-inset"
              >
                <Menu className="w-6 h-6" strokeWidth={2.2} aria-hidden="true" />
              </motion.button>
            ) : (
              <motion.nav
                key="dock-expanded-nav"
                aria-label="Main navigation"
                data-compact={isCompact ? "true" : "false"}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={fadeTransition}
                className="p-1 flex items-center gap-0 sm:gap-1"
              >
                {navItems.map((item) => {
                  const isActive = activeTab === item.id;
                  const showLabel = !isCompact && isActive;
                  const Icon = item.icon;

                  return (
                    <button
                      key={item.id}
                      ref={isActive ? activeTabButtonRef : undefined}
                      type="button"
                      tabIndex={isKeyboardOpen ? -1 : 0}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => {
                        triggerHaptic(30);
                        setActiveTab(item.id);
                      }}
                      className={`press relative z-10 shrink-0 h-[44px] min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[var(--radius-pill)] cursor-pointer transition-[padding,background-color,color,border-color] duration-[220ms] ease-[cubic-bezier(0.2,0,0,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                        showLabel ? "px-2.5 sm:px-5" : "px-2 sm:px-3"
                      } ${
                        isActive
                          ? "bg-[var(--color-primary-container)] border border-[var(--color-accent-border)] text-[var(--color-on-primary-container)] font-semibold"
                          : "border border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)]"
                      }`}
                      title={item.label}
                      aria-label={item.label}
                    >
                      <Icon
                        className="w-[21px] h-[21px] shrink-0"
                        strokeWidth={isActive ? 2.3 : 1.9}
                        aria-hidden="true"
                      />

                      <motion.span
                        initial={false}
                        animate={{
                          width: showLabel ? "auto" : 0,
                          opacity: showLabel ? 1 : 0,
                          marginLeft: showLabel ? 6 : 0,
                        }}
                        transition={{
                          duration: prefersReducedMotion ? 0.01 : 0.22,
                          ease: MORPH_EASE,
                        }}
                        aria-hidden={!showLabel}
                        className="overflow-hidden whitespace-nowrap font-display text-[0.8125rem] sm:text-[0.9375rem] leading-none font-semibold tracking-[-0.01em]"
                      >
                        {item.label}
                      </motion.span>
                    </button>
                  );
                })}

                <span
                  aria-hidden="true"
                  className="w-px h-5 bg-[var(--color-outline-variant)] mx-0.5 shrink-0"
                />

                <button
                  type="button"
                  tabIndex={isKeyboardOpen ? -1 : 0}
                  onClick={() => {
                    triggerHaptic(20);
                    collapseToLast({ moveFocus: true });
                  }}
                  aria-label="Collapse menu"
                  aria-expanded={true}
                  title="Collapse menu"
                  className="press shrink-0 w-[44px] h-[44px] min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                >
                  <ChevronDown className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
              </motion.nav>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
};
