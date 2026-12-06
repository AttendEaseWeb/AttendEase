import React from "react";
export const Skeleton: React.FC<{ className?: string }> = ({ className = "" }) => (
  <div className={`skeleton-shimmer rounded-[var(--radius-md)] ${className}`} aria-hidden="true" />
);
