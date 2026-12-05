import React from "react";
export const Skeleton: React.FC<{ className?: string }> = ({ className = "" }) => (
  <div className={`animate-pulse rounded-[var(--radius-md)] bg-[var(--color-surface-variant)] ${className}`} aria-hidden="true" />
);
