import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CollapsedDockState,
  NavDockState,
  readLastCollapsedPosition,
  readNavDockState,
  writeLastCollapsedPosition,
  writeNavDockState,
} from "../utils/navDockState";

export type NavDockFocusRequest = "to-circle" | "to-active-tab" | null;

interface NavDockContextValue {
  navState: NavDockState;
  lastCollapsedPosition: CollapsedDockState;
  isCollapsed: boolean;
  isKeyboardOpen: boolean;
  focusRequest: NavDockFocusRequest;
  clearFocusRequest: () => void;
  collapseTo: (target: CollapsedDockState, options?: { moveFocus?: boolean }) => void;
  collapseToLast: (options?: { moveFocus?: boolean }) => void;
  expand: (options?: { moveFocus?: boolean }) => void;
}

const NavDockContext = createContext<NavDockContextValue | undefined>(undefined);

function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    const type = (el as HTMLInputElement).type;
    return !["button", "submit", "reset", "checkbox", "radio", "file"].includes(type);
  }
  return (el as HTMLElement).isContentEditable === true;
}

export const NavDockProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [navState, setNavState] = useState<NavDockState>(() => readNavDockState());
  const [lastCollapsedPosition, setLastCollapsedPosition] = useState<CollapsedDockState>(
    () => readLastCollapsedPosition(),
  );
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [focusRequest, setFocusRequest] = useState<NavDockFocusRequest>(null);

  const navStateRef = useRef(navState);
  navStateRef.current = navState;
  const lastCollapsedRef = useRef(lastCollapsedPosition);
  lastCollapsedRef.current = lastCollapsedPosition;

  useEffect(() => {
    const checkKeyboard = () => {
      if (typeof window === "undefined") return;
      const vv = window.visualViewport;
      const focusedInput = isEditableElement(document.activeElement);
      if (vv && window.innerHeight > 0) {
        const shrunkRatio = vv.height / window.innerHeight;
        setIsKeyboardOpen(focusedInput && shrunkRatio < 0.78);
      } else {
        setIsKeyboardOpen(false);
      }
    };

    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    vv?.addEventListener("resize", checkKeyboard);
    window.addEventListener("focusin", checkKeyboard);
    window.addEventListener("focusout", checkKeyboard);
    window.addEventListener("orientationchange", checkKeyboard);

    return () => {
      vv?.removeEventListener("resize", checkKeyboard);
      window.removeEventListener("focusin", checkKeyboard);
      window.removeEventListener("focusout", checkKeyboard);
      window.removeEventListener("orientationchange", checkKeyboard);
    };
  }, []);

  const clearFocusRequest = useCallback(() => {
    setFocusRequest(null);
  }, []);

  const collapseTo = useCallback(
    (target: CollapsedDockState, options?: { moveFocus?: boolean }) => {
      setNavState(target);
      writeNavDockState(target);
      setLastCollapsedPosition(target);
      writeLastCollapsedPosition(target);
      if (options?.moveFocus) {
        setFocusRequest("to-circle");
      }
    },
    [],
  );

  const collapseToLast = useCallback(
    (options?: { moveFocus?: boolean }) => {
      const target = lastCollapsedRef.current;
      collapseTo(target, options);
    },
    [collapseTo],
  );

  const expand = useCallback((options?: { moveFocus?: boolean }) => {
    if (navStateRef.current === "expanded") return;
    setNavState("expanded");
    writeNavDockState("expanded");
    if (options?.moveFocus) {
      setFocusRequest("to-active-tab");
    }
  }, []);

  const value = useMemo<NavDockContextValue>(
    () => ({
      navState,
      lastCollapsedPosition,
      isCollapsed: navState !== "expanded",
      isKeyboardOpen,
      focusRequest,
      clearFocusRequest,
      collapseTo,
      collapseToLast,
      expand,
    }),
    [
      navState,
      lastCollapsedPosition,
      isKeyboardOpen,
      focusRequest,
      clearFocusRequest,
      collapseTo,
      collapseToLast,
      expand,
    ],
  );

  return (
    <NavDockContext.Provider value={value}>{children}</NavDockContext.Provider>
  );
};

export function useNavDock(): NavDockContextValue {
  const ctx = useContext(NavDockContext);
  if (!ctx) {
    throw new Error("useNavDock must be used within NavDockProvider");
  }
  return ctx;
}
