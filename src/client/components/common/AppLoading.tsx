import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { WifiOff, CheckCircle2, Hexagon } from "lucide-react";

interface AppLoadingProps {
  isServerAwake: boolean;
  isOffline: boolean;
  minDisplayTimeMs?: number;
}

export const AppLoading: React.FC<AppLoadingProps> = ({
  isServerAwake,
  isOffline,
  minDisplayTimeMs = 0,
}) => {
  const [showSplash, setShowSplash] = useState(true);
  const [isTakingLong, setIsTakingLong] = useState(false);

  useEffect(() => {
    const longTimer = setTimeout(() => {
      setIsTakingLong(true);
    }, 4000);

    return () => clearTimeout(longTimer);
  }, []);

  useEffect(() => {
    if (!(isServerAwake || isOffline)) return;

    const hideTimer = setTimeout(() => {
      setShowSplash(false);
    }, minDisplayTimeMs);

    return () => clearTimeout(hideTimer);
  }, [isServerAwake, isOffline, minDisplayTimeMs]);

  return (
    <AnimatePresence>
      {showSplash && (
        <motion.div
          key="splash"
          initial={{ opacity: 1, scale: 1 }}
          exit={{
            opacity: 0,
            scale: 1.03,
            transition: { duration: 0.36, ease: [0.32, 0.72, 0, 1] },
          }}
          className="fixed inset-0 z-[9999] bg-[var(--color-background)]/92 backdrop-blur-2xl flex flex-col items-center justify-center p-6 transform-gpu"
        >
          <div className="relative flex flex-col items-center max-w-sm w-full text-center z-10">
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 14 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{ duration: 0.36, ease: [0.32, 0.72, 0, 1] }}
              className="relative w-24 h-24 mb-8 flex items-center justify-center rounded-[var(--radius-xl)] accent-gradient text-[var(--color-on-primary)] shadow-[0_16px_40px_var(--color-primary-glow)]"
            >
              <div className="absolute inset-[2px] rounded-[calc(var(--radius-xl)-2px)] bg-[var(--color-surface)] flex items-center justify-center">
                {isOffline ? (
                  <WifiOff className="w-10 h-10 text-[var(--color-on-surface)]" />
                ) : (
                  <Hexagon className="w-11 h-11 text-[var(--color-primary)]" />
                )}
              </div>

              {!isOffline && !isServerAwake && (
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 border-[3px] border-transparent border-t-white/80 rounded-[var(--radius-xl)]"
                />
              )}
            </motion.div>

            <motion.div
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.08, duration: 0.36, ease: [0.32, 0.72, 0, 1] }}
              className="space-y-3"
            >
              <h1 className="text-display-small font-bold tracking-tight text-gradient">
                AttendEase
              </h1>

              <div className="h-8 flex items-center justify-center text-label-large font-medium text-[var(--color-text-muted)]">
                <AnimatePresence mode="wait">
                  {isOffline ? (
                    <motion.div
                      key="offline"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
                      className="flex items-center gap-2 px-3.5 py-1 rounded-[var(--radius-pill)] border"
                      style={{
                        backgroundColor: "var(--color-warning-tint)",
                        borderColor: "var(--color-warning-border)",
                        color: "var(--color-status-late)",
                      }}
                    >
                      <WifiOff className="w-4 h-4" />
                      <span>Offline Mode Enabled</span>
                    </motion.div>
                  ) : isServerAwake ? (
                    <motion.div
                      key="ready"
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
                      className="flex items-center gap-2 px-4 py-1 rounded-[var(--radius-pill)] border"
                      style={{
                        backgroundColor: "var(--color-success-tint)",
                        borderColor: "var(--color-success-border)",
                        color: "var(--color-status-present)",
                      }}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Connected Securely</span>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="connecting"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
                      className="flex items-center gap-2"
                    >
                      <span className="pulse-dot w-2 h-2 rounded-full bg-[var(--color-primary)]" />
                      <span>
                        {isTakingLong ? "Waking up cloud server..." : "Initializing workspace..."}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
