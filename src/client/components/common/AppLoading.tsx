import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Server, Activity, WifiOff, CheckCircle2, Hexagon } from "lucide-react";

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
            scale: 1.05, 
            transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } 
          }}
          className="fixed inset-0 z-[9999] bg-[var(--color-background)]/95 backdrop-blur-xl flex flex-col items-center justify-center p-6 transform-gpu"
        >
          <div className="relative flex flex-col items-center max-w-sm w-full text-center z-10">
            {/* Logo Animation */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-28 h-28 mb-10 flex items-center justify-center rounded-[var(--radius-xl)] accent-gradient text-[var(--color-on-primary)] shadow-[0_16px_40px_var(--color-primary-glow)]"
            >
              <div className="absolute inset-[2px] rounded-[calc(var(--radius-xl)-2px)] bg-[var(--color-surface)] flex items-center justify-center">
                {isOffline ? (
                  <WifiOff className="w-12 h-12 text-m3-sys-light-on-surface dark:text-m3-sys-dark-on-surface" />
                ) : (
                  <Hexagon className="w-14 h-14 text-[var(--color-primary)]" />
                )}
              </div>
              
              {!isOffline && !isServerAwake && (
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 border-[3px] border-transparent border-t-white/80 rounded-[var(--radius-xl)]"
                />
              )}
            </motion.div>

            {/* Text Content */}
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4"
            >
              <h1 className="text-display-small font-bold tracking-tight text-m3-sys-light-on-surface dark:text-m3-sys-dark-on-surface">
                AttendEase
              </h1>
              
              <div className="h-6 flex items-center justify-center text-label-large font-medium text-m3-sys-light-on-surface-variant dark:text-m3-sys-dark-on-surface-variant">
                <AnimatePresence mode="wait">
                  {isOffline ? (
                    <motion.div
                      key="offline"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.4 }}
                      className="flex items-center gap-2"
                    >
                      <WifiOff className="w-4 h-4" />
                      <span>Offline Mode Enabled</span>
                    </motion.div>
                  ) : isServerAwake ? (
                    <motion.div
                      key="ready"
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.4 }}
                      className="flex items-center gap-2 text-[var(--color-status-present)] bg-[var(--color-status-present-bg)] px-4 py-1.5 rounded-full"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Connected Securely</span>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="connecting"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.4 }}
                      className="flex items-center gap-2"
                    >
                      <motion.div 
                        animate={{ opacity: [0.4, 1, 0.4] }} 
                        transition={{ duration: 1.5, repeat: Infinity }}
                        className="w-2 h-2 rounded-full bg-[var(--color-primary)]"
                      />
                      <span>
                        {isTakingLong
                          ? "Waking up cloud server..."
                          : "Initializing workspace..."}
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
