import { AppLoading } from "./client/components/common/AppLoading";
import { SyncBanner } from "./client/components/common/SyncStatus";
/**
 * ------------------------------------------------------------------
 * ATTENDEASE MAIN USER INTERFACE (APP COMPONENT)
 * ------------------------------------------------------------------
 * This file represents the main visual structure of the app. It acts
 * as the master layout that decides which screen (Dashboard, Classes,
 * Attendance) to show the user based on what they click in the menu.
 *
 * It also wraps the whole app in important 'Providers' - invisible
 * wrappers that share things like the user's login status and popup
 * notifications across all screens.
 * ------------------------------------------------------------------
 */
import React, { useState, useEffect, Suspense, lazy } from "react";
import { motion, AnimatePresence, MotionConfig } from "motion/react";
import { AuthProvider, useAuth } from "./client/context/AuthContext";
import { ThemeProvider } from "./client/context/ThemeContext";
import { NotificationProvider } from "./client/context/NotificationContext";
import { NavDockProvider, useNavDock } from "./client/context/NavDockContext";
import {
 ScheduleProvider,
 useSchedule,
} from "./client/context/ScheduleContext";
import { Navbar } from "./client/components/layout/Navbar";
import { FloatingDock } from "./client/components/layout/FloatingDock";
const DashboardPage = lazy(() => import("./client/features/dashboard/pages/DashboardPage").then(module => ({ default: module.DashboardPage })));
const ClassesPage = lazy(() => import("./client/features/events/pages/ClassesPage").then(module => ({ default: module.ClassesPage })));
const AttendancePage = lazy(() => import("./client/features/attendance/pages/AttendancePage").then(module => ({ default: module.AttendancePage })));
const UsersPage = lazy(() => import("./client/features/users/pages/UsersPage").then(module => ({ default: module.UsersPage })));
import { AuthPage } from "./client/features/auth/pages/AuthPage";
import { ScheduleNotice } from "./client/components/schedule/ScheduleNotice";
import { ScheduleModal } from "./client/components/schedule/ScheduleModal";


const VALID_TABS = new Set(["dashboard", "events", "attendance", "users"]);

function readInitialTab(): string {
  if (typeof window === "undefined") return "dashboard";
  try {
    const params = new URLSearchParams(window.location.search);
    const candidate =
      params.get("tab") || window.location.hash.replace(/^#/, "");
    if (candidate && VALID_TABS.has(candidate)) {
      return candidate;
    }
  } catch {
    // Ignore invalid URL state
  }
  return "dashboard";
}

function MainLayout() {
 const { isAuthenticated, user } = useAuth();
 const { isScheduleModalOpen, setIsScheduleModalOpen } = useSchedule();
 const { isCollapsed, isKeyboardOpen, expand } = useNavDock();
 const [activeTab, setActiveTab] = useState(readInitialTab);
 const effectiveTab =
 activeTab === "users" && user?.role !== "ADMIN" ? "dashboard" : activeTab;

 const navigateFromTab = (tab: string) => {
   if (tab !== effectiveTab && isCollapsed) {
     expand();
   }
   setActiveTab(tab);
 };

 useEffect(() => {
 const el = document.getElementById("main-scroll-container");
 if (el) el.scrollTo(0, 0);
 else window.scrollTo(0, 0);
 }, [effectiveTab]);

 useEffect(() => {
   if (!isAuthenticated || (typeof navigator !== "undefined" && !navigator.onLine)) {
     return;
   }
   const timer = window.setTimeout(() => {
     void import("./client/features/dashboard/pages/DashboardPage");
     void import("./client/features/events/pages/ClassesPage");
     void import("./client/features/attendance/pages/AttendancePage");
     if (user?.role === "ADMIN") {
       void import("./client/features/users/pages/UsersPage");
     }
   }, 600);
   return () => window.clearTimeout(timer);
 }, [isAuthenticated, user?.role]);
 useEffect(() => {
 // @ts-ignore
 const oneSignalAppId = import.meta.env.VITE_ONESIGNAL_APP_ID;
 // OneSignal initialization temporarily disabled in preview to prevent persistent console errors.
 // Uncomment this block in your production environment if you need push notifications.
 /*
 const setupOneSignal = async () => {
 if (!oneSignalAppId) return;
 
 const hostname = window.location.hostname;
 const isRenderProd = hostname === 'attendease-nusg.onrender.com';
 const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
 
 if (!isRenderProd && !isLocalhost) {
 console.log('OneSignal bypassed.');
 return;
 }
 
 try {
 // @ts-ignore
 if (!window.OneSignalInitialized && !OneSignal.initialized) {
 // @ts-ignore
 window.OneSignalInitialized = true;
 await OneSignal.init({
 appId: oneSignalAppId,
 allowLocalhostAsSecureOrigin: true,
 serviceWorkerParam: { scope: '/' },
 serviceWorkerPath: 'sw.js'
 });
 }
 OneSignal.Slidedown.promptPush();
 if (user?.email) {
 OneSignal.User.addAlias('external_id', user.email);
 }
 } catch (err: any) {
 // Ignore
 }
 };
 setupOneSignal();
 */
 }, [user?.email]);
 if (!isAuthenticated) {
 return (
 <AuthPage />
 );
 }
  return (
    <div className="w-full h-full flex flex-col relative font-sans text-[var(--color-text)] antialiased selection:bg-[var(--color-primary)] selection:text-[var(--color-on-primary)] overflow-hidden bg-transparent">
      <Navbar activeTab={effectiveTab} />
      {/* Main Content Area */}
      <div
        id="main-scroll-container"
        className="flex-1 overflow-y-auto overflow-x-hidden min-w-0"
      >
        <main
          tabIndex={0}
          className={`px-[max(1rem,env(safe-area-inset-left),env(safe-area-inset-right))] py-4 pt-[calc(4.25rem+env(safe-area-inset-top))] sm:px-6 max-w-[1100px] w-full mx-auto min-w-0 space-y-4 outline-none transition-[padding-bottom] duration-[250ms] ease-out motion-reduce:transition-none ${
            isKeyboardOpen
              ? "pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
              : isCollapsed
                ? "pb-[calc(6rem+env(safe-area-inset-bottom))]"
                : "pb-[calc(8rem+env(safe-area-inset-bottom))]"
          }`}
        >
          <SyncBanner />
          <ScheduleNotice />
          <AnimatePresence mode="wait">
            <motion.div
              key={effectiveTab}
              initial={{ opacity: 0, y: 12, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.99 }}
              transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
              className="space-y-6"
            >
              <Suspense
                fallback={
                  <div className="flex w-full h-48 items-center justify-center">
                    <div className="w-8 h-8 border-[3px] border-[var(--color-primary)]/25 border-t-[var(--color-primary)] rounded-full animate-spin" />
                  </div>
                }
              >
                {effectiveTab === "dashboard" && (
                  <DashboardPage onNavigateToTab={navigateFromTab} />
                )}
                {effectiveTab === "events" && <ClassesPage />}
                {effectiveTab === "attendance" && <AttendancePage />}
                {effectiveTab === "users" && user?.role === "ADMIN" && <UsersPage />}
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
 <ScheduleModal
 isOpen={isScheduleModalOpen}
 onClose={() => setIsScheduleModalOpen(false)}
 />
 <FloatingDock activeTab={effectiveTab} setActiveTab={navigateFromTab} />
 </div>
 );
}

export default function App() {
 const [isServerAwake, setIsServerAwake] = useState(false);
 const [isOffline, setIsOffline] = useState(
 typeof navigator !== "undefined" ? !navigator.onLine : false,
 );

 useEffect(() => {
 const handleOnline = () => setIsOffline(false);
 const handleOffline = () => setIsOffline(true);

 window.addEventListener("online", handleOnline);
 window.addEventListener("offline", handleOffline);

 return () => {
 window.removeEventListener("online", handleOnline);
 window.removeEventListener("offline", handleOffline);
 };
 }, []);

 useEffect(() => {
 if (isOffline) {
 return;
 }

 let isMounted = true;
 let retryTimer: number | undefined;
 let retryDelay = 3000;

 const checkServer = async () => {
   const controller = new AbortController();
   const timeoutId = window.setTimeout(() => controller.abort(), 3500);
   try {
     const res = await fetch(`/api/health?t=${Date.now()}`, { signal: controller.signal });
     if (res.ok && isMounted) {
       setIsServerAwake(true);
     } else if (isMounted) {
       if (localStorage.getItem("attendease_token")) {
         setIsOffline(true);
       }
       retryDelay = Math.min(retryDelay * 1.5, 30000);
       retryTimer = window.setTimeout(checkServer, retryDelay);
     }
   } catch {
     if (isMounted) {
       if (!navigator.onLine || localStorage.getItem("attendease_token")) {
         setIsOffline(true);
       } else {
         retryDelay = Math.min(retryDelay * 1.5, 30000);
         retryTimer = window.setTimeout(checkServer, retryDelay);
       }
     }
   } finally {
     window.clearTimeout(timeoutId);
   }
 };
 void checkServer();

 return () => {
   isMounted = false;
   if (retryTimer !== undefined) window.clearTimeout(retryTimer);
 };
 }, [isOffline]);

 return (
 <MotionConfig reducedMotion="user">
 <AppLoading isServerAwake={isServerAwake} isOffline={isOffline} />
 <ThemeProvider>
 <AuthProvider>
 <NotificationProvider>
 <ScheduleProvider>
 <NavDockProvider>
 <MainLayout />
 </NavDockProvider>
 </ScheduleProvider>
 </NotificationProvider>
 </AuthProvider>
 </ThemeProvider>
 </MotionConfig>
 );
}
