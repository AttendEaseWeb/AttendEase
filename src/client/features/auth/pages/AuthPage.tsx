import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useAuth } from "../../../context/AuthContext";
import { useNotification } from "../../../context/NotificationContext";
import { UserRole } from "../../../../shared/types/auth";
import { Button } from "../../../components/common/Button";
import { Input } from "../../../components/common/Input";
import {
  CheckCircle2,
  Shield,
  UserCheck,
  GraduationCap,
  Lock,
  Mail,
  User as UserIcon,
  ArrowRight,
  Key,
} from "lucide-react";

const itemVariants = {
  hidden: { opacity: 0, y: 15 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 300, damping: 24 },
  },
};

export const AuthPage: React.FC = () => {
  const { login, register } = useAuth();
  const { showToast } = useNotification();

  const [mode, setMode] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [role, setRole] = useState<UserRole>("STUDENT");

  // Form Fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
    const [studentId, setStudentId] = useState("");
  const [gender, setGender] = useState<"MALE" | "FEMALE">("MALE");

  const [isLoading, setIsLoading] = useState(false);

  // Testing-only demo logins. Keep VITE_ENABLE_DEMO_LOGINS=false in production.
  const enableDemoLogins = import.meta.env.VITE_ENABLE_DEMO_LOGINS === "true";

  const handleQuickLogin = async (testEmail: string, testRole: UserRole) => {
    setIsLoading(true);
    try {
      await login({
        email: testEmail,
        password: "password123",
        role: testRole,
      });
      showToast(`Logged in successfully as ${testRole}`, "success");
    } catch (err: any) {
      showToast(err.message || "Login failed", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const changeMode = (nextMode: "LOGIN" | "REGISTER") => {
    setMode(nextMode);
    if (nextMode === "REGISTER") setRole("STUDENT");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (role === "STUDENT" && mode === "LOGIN") {
      if (!studentId) {
        showToast("Please provide your LRN", "error");
        return;
      }
      if (!password) {
        showToast("Please provide your password", "error");
        return;
      }
    } else {
      if (!email || !password) {
        showToast("Please provide both email and password", "error");
        return;
      }
    }

    setIsLoading(true);
    try {
      if (mode === "LOGIN") {
        if (role === "STUDENT") {
          await login({ lrn: studentId, password, role });
        } else {
          await login({ email, password, role });
        }
        showToast("Welcome back to AttendEase!", "success");
      } else {
        if (!name) {
          showToast("Please enter your full name", "error");
          setIsLoading(false);
          return;
        }
        await register({
          name,
          email,
          password,
          role,
          gender,
          studentId:
            role === "STUDENT"
              ? studentId ||
                `ST-2026-${Math.floor(1000 + Math.random() * 9000)}`
              : undefined,
        });
        showToast("Account created successfully!", "success");
      }
    } catch (err: any) {
      showToast(err.message || "Authentication error", "error");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-full w-full bg-m3-sys-light-background dark:bg-m3-sys-dark-background text-m3-sys-light-on-background dark:text-m3-sys-dark-on-background flex flex-col p-4 sm:p-6 md:p-10 relative overflow-y-auto overflow-x-hidden font-sans">
      {/* Background Decorative Blur Elements */}
      <div className="fixed -top-40 -left-40 w-96 h-96 bg-m3-sys-light-primary-container dark:bg-m3-sys-dark-primary-container rounded-full blur-[100px] pointer-events-none opacity-60 dark:opacity-40 mix-blend-multiply dark:mix-blend-screen" />
      <div className="fixed -bottom-40 -right-40 w-96 h-96 bg-m3-sys-light-tertiary-container dark:bg-m3-sys-dark-tertiary-container rounded-full blur-[100px] pointer-events-none opacity-60 dark:opacity-40 mix-blend-multiply dark:mix-blend-screen" />
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-m3-sys-light-secondary-container dark:bg-m3-sys-dark-secondary-container rounded-full blur-[120px] pointer-events-none opacity-30 dark:opacity-20" />

      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: "easeOut" }} className="w-full max-w-md mx-auto my-auto space-y-6 relative z-10 py-8 sm:py-12">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-m3-sys-light-primary-container dark:bg-m3-sys-dark-primary-container text-m3-sys-light-on-primary-container dark:text-m3-sys-dark-on-primary-container text-label-small shadow-sm">
            <CheckCircle2 className="w-4 h-4" />
            <span>AttendEase Portal v1.0</span>
          </div>
          <h1 className="text-display-small font-medium tracking-tight text-m3-sys-light-on-surface dark:text-m3-sys-dark-on-surface mt-2">
            {mode === "LOGIN"
              ? "Sign In to Your Account"
              : "Create New Account"}
          </h1>
          <p className="text-body-large text-m3-sys-light-on-surface-variant dark:text-m3-sys-dark-on-surface-variant max-w-xs mx-auto leading-relaxed">
            Session attendance management and
            real-time student logs.
          </p>
        </div>

        {/* Auth Mode Tabs */}
        <motion.div variants={itemVariants} role="tablist" aria-label="Authentication mode" className="flex bg-expressive-surface p-1.5 rounded-full shadow-sm relative">
          {["LOGIN", "REGISTER"].map((m) => {
            const isActive = mode === m;
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls="auth-form"
                tabIndex={isActive ? 0 : -1}
                onClick={() => changeMode(m as "LOGIN" | "REGISTER")}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                  event.preventDefault();
                  const nextMode = mode === "LOGIN" ? "REGISTER" : "LOGIN";
                  changeMode(nextMode);
                  document.getElementById(nextMode === "LOGIN" ? "auth-mode-login" : "auth-mode-register")?.focus();
                }}
                id={m === "LOGIN" ? "auth-mode-login" : "auth-mode-register"}
                className={`relative min-h-11 flex-1 py-2.5 rounded-full text-label-large cursor-pointer z-10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-sys-light-primary ${
                  isActive
                    ? "text-m3-sys-light-on-primary dark:text-m3-sys-dark-on-primary font-medium"
                    : "text-m3-sys-light-on-surface-variant dark:text-m3-sys-dark-on-surface-variant hover:text-m3-sys-light-on-surface dark:hover:text-m3-sys-dark-on-surface"
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="auth-mode-bg"
                    className="absolute inset-0 bg-m3-sys-light-primary dark:bg-m3-sys-dark-primary shadow-expressive-sm rounded-full -z-10"
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}
                {m === "LOGIN" ? "Sign In" : "Sign Up"}
              </button>
            );
          })}
        </motion.div>

        {/* Testing-only quick login. Disabled unless explicitly enabled. */}
        {enableDemoLogins && (
          <motion.div
            variants={itemVariants}
            className="p-4 rounded-[28px] bg-expressive-surface border border-m3-sys-light-outline-variant/50 dark:border-m3-sys-dark-outline-variant/50 space-y-3 shadow-sm"
          >
            <div className="flex items-center gap-1.5 text-label-small text-m3-sys-light-on-surface-variant dark:text-m3-sys-dark-on-surface-variant uppercase tracking-wider">
              <Key className="w-3.5 h-3.5" />
              <span>1-Click Test Login</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() =>
                  handleQuickLogin("student.test@attendease.edu", "STUDENT")
                }
                className="min-h-11 px-2 py-3 rounded-[20px] bg-m3-sys-light-secondary-container dark:bg-m3-sys-dark-secondary-container text-label-medium text-m3-sys-light-on-secondary-container dark:text-m3-sys-dark-on-secondary-container transition-colors text-center truncate cursor-pointer flex flex-col items-center gap-2 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-sys-light-primary"
              >
                <GraduationCap className="w-5 h-5" aria-hidden="true" />
                <span className="truncate">Student</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleQuickLogin("instructor.test@attendease.edu", "INSTRUCTOR")
                }
                className="min-h-11 px-2 py-3 rounded-[20px] bg-m3-sys-light-tertiary-container dark:bg-m3-sys-dark-tertiary-container text-label-medium text-m3-sys-light-on-tertiary-container dark:text-m3-sys-dark-on-tertiary-container transition-colors text-center truncate cursor-pointer flex flex-col items-center gap-2 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-sys-light-primary"
              >
                <UserCheck className="w-5 h-5" aria-hidden="true" />
                <span className="truncate">Instructor</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleQuickLogin("admin.test@attendease.edu", "ADMIN")
                }
                className="min-h-11 px-2 py-3 rounded-[20px] bg-m3-sys-light-error-container dark:bg-m3-sys-dark-error-container text-label-medium text-m3-sys-light-on-error-container dark:text-m3-sys-dark-on-error-container transition-colors text-center truncate cursor-pointer flex flex-col items-center gap-2 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-sys-light-primary"
              >
                <Shield className="w-5 h-5" aria-hidden="true" />
                <span className="truncate">Admin</span>
              </button>
            </div>
          </motion.div>
        )}

        {/* Main Auth Form */}
        <motion.form variants={itemVariants}
          id="auth-form"
          role="tabpanel"
          aria-labelledby={mode === "LOGIN" ? "auth-mode-login" : "auth-mode-register"}
          onSubmit={handleSubmit}
          className="p-6 sm:p-8 rounded-[36px] bg-expressive-surface border border-m3-sys-light-outline-variant/30 dark:border-m3-sys-dark-outline-variant/30 shadow-expressive space-y-6"
        >
          {/* Account type picker is for selecting the login method only. */}
          {mode === "LOGIN" ? (
          <div className="space-y-2">
            <label className="text-label-medium text-m3-sys-light-on-surface dark:text-m3-sys-dark-on-surface">
              Account Type
            </label>
            <div className="grid grid-cols-3 gap-2 relative">
              {[
                { id: "STUDENT", label: "Student", icon: GraduationCap },
                { id: "INSTRUCTOR", label: "Instructor", icon: UserCheck },
                { id: "ADMIN", label: "Admin", icon: Shield },
              ].map((r) => {
                const isActive = role === r.id;
                const Icon = r.icon;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRole(r.id as UserRole)}
                    aria-pressed={isActive}
                    className={`relative min-h-11 p-2 rounded-2xl text-label-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-sys-light-primary ${
                      isActive
                        ? "text-m3-sys-light-on-primary-container dark:text-m3-sys-dark-on-primary-container font-medium"
                        : "text-m3-sys-light-on-surface-variant dark:text-m3-sys-dark-on-surface-variant hover:bg-m3-sys-light-surface-variant/30 dark:hover:bg-m3-sys-dark-surface-variant/30"
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="auth-role-bg"
                        className="absolute inset-0 bg-m3-sys-light-primary-container dark:bg-m3-sys-dark-primary-container border border-m3-sys-light-primary/20 dark:border-m3-sys-dark-primary/20 rounded-2xl -z-10"
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                      />
                    )}
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{r.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          ) : (
            <div className="p-3 rounded-2xl bg-m3-sys-light-secondary-container/50 dark:bg-m3-sys-dark-secondary-container/30 text-body-small text-m3-sys-light-on-secondary-container dark:text-m3-sys-dark-on-secondary-container">
              Student accounts can self-register. Instructor and admin accounts must be
              provisioned through a trusted administrative workflow.
            </div>
          )}

          <AnimatePresence initial={false}>
            {mode === "REGISTER" && (
              <motion.div
                key="register"
                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                animate={{ opacity: 1, height: "auto", marginBottom: 24 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className="space-y-6 pt-2">
                  <Input
                    label="Full Name"
                    name="name"
                    autoComplete="name"
                    placeholder="e.g. Alex Morgan"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    icon={<UserIcon className="w-4 h-4 text-slate-400" />}
                    required
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5 flex flex-col">
                      <label htmlFor="gender" className="text-label-medium font-semibold text-m3-sys-light-on-surface dark:text-m3-sys-dark-on-surface">
                        Gender
                      </label>
                      <select
                        id="gender"
                        name="gender"
                        autoComplete="sex"
                        value={gender}
                        onChange={(e) => setGender(e.target.value as "MALE" | "FEMALE")}
                        className="min-h-11 w-full px-3 py-2 text-body-medium bg-m3-sys-light-surface dark:bg-m3-sys-dark-surface border border-m3-sys-light-outline-variant/30 dark:border-m3-sys-dark-outline-variant/30 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-sys-light-primary"
                      >
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                      </select>
                    </div>
                                        {role === "STUDENT" && (
                      <Input
                        label="Learner Reference Number (LRN)"
                        name="studentId"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="ST-2026-1234"
                        value={studentId}
                        onChange={(e) => setStudentId(e.target.value)}
                      />
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {!(role === "STUDENT" && mode === "LOGIN") && (
              <motion.div
                key="credentials"
                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                animate={{ opacity: 1, height: "auto", marginBottom: 24 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className="space-y-6 pt-2">
                  <Input
                    label="Email Address"
                    name="email"
                    type="email"
                    autoComplete={mode === "LOGIN" ? "username" : "email"}
                    spellCheck={false}
                    placeholder="you@attendease.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    icon={<Mail className="w-4 h-4 text-slate-400" />}
                    required
                  />
                  <Input
                    label="Password"
                    name="password"
                    type="password"
                    autoComplete={mode === "LOGIN" ? "current-password" : "new-password"}
                    spellCheck={false}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    icon={<Lock className="w-4 h-4 text-slate-400" />}
                    required
                  />
                </div>
              </motion.div>
            )}

            {role === "STUDENT" && mode === "LOGIN" && (
              <motion.div
                key="student-id"
                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                animate={{ opacity: 1, height: "auto", marginBottom: 24 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className="space-y-6 pt-2">
                  <Input
                    label="Learner Reference Number (LRN)"
                    name="studentId"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="e.g. 123456789012…"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    icon={<UserIcon className="w-4 h-4 text-slate-400" />}
                    required
                  />
                  <Input
                    label="Password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    spellCheck={false}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    icon={<Lock className="w-4 h-4 text-slate-400" />}
                    required
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <Button
            type="submit"
            isLoading={isLoading}
            className="w-full py-4 text-label-large bg-m3-sys-light-primary dark:bg-m3-sys-dark-primary hover:bg-m3-sys-light-primary/90 text-m3-sys-light-on-primary dark:text-m3-sys-dark-on-primary rounded-full shadow-sm flex items-center justify-center gap-2 mt-4"
          >
            <span>
              {mode === "LOGIN"
                ? "Sign In to Portal"
                : "Create AttendEase Account"}
            </span>
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </Button>
        </motion.form>

        {/* Footer info */}
        <motion.p variants={itemVariants} className="text-body-small text-center text-m3-sys-light-on-surface-variant dark:text-m3-sys-dark-on-surface-variant">
          AttendEase &copy; 2026. Secure attendance management system.
        </motion.p>
      </motion.div>
    </div>
  );
};
