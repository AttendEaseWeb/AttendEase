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

const IOS_EASE = [0.2, 0, 0, 1] as const;

export const AuthPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useNotification();

  const [role, setRole] = useState<UserRole>("STUDENT");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [studentId, setStudentId] = useState("");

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (role === "STUDENT") {
      if (!studentId) {
        showToast("Please provide your LRN", "error");
        return;
      }
    } else if (!email || !password) {
      showToast("Please provide both email and password", "error");
      return;
    }

    setIsLoading(true);
    try {
      if (role === "STUDENT") {
        await login({ lrn: studentId, role });
      } else {
        await login({ email, password, role });
      }
      showToast("Welcome back to AttendEase!", "success");
    } catch (err: any) {
      showToast(err.message || "Authentication error", "error");
    } finally {
      setIsLoading(false);
    }
  };



  const roleConfigs: {
    id: UserRole;
    label: string;
    icon: React.ElementType;
    fg: string;
    tint: string;
    border: string;
  }[] = [
    {
      id: "STUDENT",
      label: "Student",
      icon: GraduationCap,
      fg: "var(--color-role-student)",
      tint: "var(--color-role-student-tint)",
      border: "var(--color-role-student-border)",
    },
    {
      id: "INSTRUCTOR",
      label: "Instructor",
      icon: UserCheck,
      fg: "var(--color-role-instructor)",
      tint: "var(--color-role-instructor-tint)",
      border: "var(--color-role-instructor-border)",
    },
    {
      id: "ADMIN",
      label: "Admin",
      icon: Shield,
      fg: "var(--color-role-admin)",
      tint: "var(--color-role-admin-tint)",
      border: "var(--color-role-admin-border)",
    },
  ];

  return (
    <main className="h-full w-full bg-transparent text-[var(--color-on-surface)] flex flex-col p-4 sm:p-6 md:p-10 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] relative overflow-y-auto overflow-x-hidden font-sans">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: IOS_EASE }}
        className="w-full max-w-md mx-auto my-auto space-y-5 relative z-10 py-6 sm:py-10"
      >
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[var(--radius-pill)] border text-label-medium font-semibold"
            style={{
              backgroundColor: "var(--color-accent-tint)",
              borderColor: "var(--color-accent-border)",
              color: "var(--color-role-instructor)",
            }}
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>AttendEase Portal</span>
          </div>
          <h1 className="text-display-small font-display font-extrabold tracking-tight text-gradient mt-2">
            Sign In to Your Account
          </h1>
          <p className="text-body-medium text-[var(--color-text-muted)] max-w-xs mx-auto leading-relaxed">
            Session attendance management and real-time student logs.
          </p>
        </div>

        {/* Testing-only quick login. Disabled unless explicitly enabled. */}
        {enableDemoLogins && (
          <div className="p-4 rounded-[var(--radius-lg)] glass-card space-y-3">
            <div className="flex items-center gap-1.5 text-label-small text-[var(--color-text-muted)] uppercase tracking-wider">
              <Key className="w-3.5 h-3.5" aria-hidden="true" />
              <span>1-Click Test Login</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {roleConfigs.map((rc) => {
                const Icon = rc.icon;
                const demoEmail =
                  rc.id === "STUDENT"
                    ? "student.test@attendease.edu"
                    : rc.id === "INSTRUCTOR"
                      ? "instructor.test@attendease.edu"
                      : "admin.test@attendease.edu";
                return (
                  <button
                    key={rc.id}
                    type="button"
                    onClick={() => handleQuickLogin(demoEmail, rc.id)}
                    className="press min-h-16 px-2 py-2.5 rounded-[var(--radius-md)] border text-label-medium flex flex-col items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                    style={{
                      backgroundColor: rc.tint,
                      borderColor: rc.border,
                      color: rc.fg,
                    }}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                    <span className="truncate">{rc.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Main Auth Form */}
        <form
          id="auth-form"
          aria-label="Sign in"
          onSubmit={handleSubmit}
          className="p-5 sm:p-7 rounded-[var(--radius-lg)] glass-card space-y-5 shadow-[var(--shadow-float)]"
        >
          <div className="space-y-2">
            <span className="block text-label-medium text-[var(--color-on-surface)] ml-1">
              Account Type
            </span>
            <div className="grid grid-cols-3 gap-2">
              {roleConfigs.map((r) => {
                const isActive = role === r.id;
                const Icon = r.icon;
                return (
                  <motion.button
                    key={r.id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setRole(r.id)}
                    aria-pressed={isActive}
                    className={`relative min-h-16 p-2.5 rounded-[var(--radius-md)] border text-label-medium flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                      isActive
                        ? "font-bold"
                        : "bg-[var(--color-surface-2)] border-[var(--color-outline-variant)] text-[var(--color-text-muted)] hover:text-[var(--color-on-surface)] hover:bg-[var(--color-surface-3)]"
                    }`}
                    style={
                      isActive
                        ? {
                            backgroundColor: r.tint,
                            borderColor: r.border,
                            color: r.fg,
                            boxShadow: "var(--card-highlight)",
                          }
                        : undefined
                    }
                  >
                    {isActive && (
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 500, damping: 26 }}
                        className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full"
                        style={{ backgroundColor: r.fg }}
                        aria-hidden="true"
                      />
                    )}
                    <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>{r.label}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <AnimatePresence initial={false} mode="wait">
            {role !== "STUDENT" ? (
              <motion.div
                key="email-login"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: IOS_EASE }}
                className="space-y-4"
              >
                <Input
                  label="Email Address"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  placeholder="you@attendease.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  icon={<Mail className="w-4 h-4 text-[var(--color-text-muted)]" />}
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
                  icon={<Lock className="w-4 h-4 text-[var(--color-text-muted)]" />}
                  required
                />
              </motion.div>
            ) : (
              <motion.div
                key="lrn-login"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: IOS_EASE }}
                className="space-y-4"
              >
                <Input
                  label="Learner Reference Number (LRN)"
                  name="studentId"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="e.g. 123456789012…"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  icon={<UserIcon className="w-4 h-4 text-[var(--color-text-muted)]" />}
                  required
                />
                <p className="italic text-body-small text-[var(--color-text-muted)] px-1">
                  Ask your teacher for your LRN. No password needed.
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="pt-2">
            <Button
              type="submit"
              isLoading={isLoading}
              size="lg"
              className="w-full rounded-[var(--radius-pill)]"
            >
              <span>
                Sign In to Portal
              </span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </Button>
          </div>
        </form>

        <p className="text-body-small text-center text-[var(--color-text-muted)]">
          <strong className="font-semibold text-[var(--color-on-surface-variant)]">AttendEase &copy; 2026.</strong>{" "}
          <span className="italic">Secure attendance management system.</span>
        </p>
      </motion.div>
    </main>
  );
};
