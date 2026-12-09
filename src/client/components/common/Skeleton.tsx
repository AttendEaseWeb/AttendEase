import React from "react";

export const Skeleton: React.FC<{ className?: string }> = ({ className = "" }) => (
  <div className={`skeleton-shimmer rounded-[var(--radius-md)] ${className}`} aria-hidden="true" />
);

/** Matches StatCard dimensions (padding, header chip, big tabular value, optional subtitle) with zero layout shift. */
export const StatCardSkeleton: React.FC<{ withSubtitle?: boolean }> = ({ withSubtitle = true }) => (
  <div
    className="surface-card rounded-[var(--radius-lg)] p-4 sm:p-5"
    aria-hidden="true"
  >
    <div className="flex items-center justify-between gap-2">
      <Skeleton className="h-4 w-24 rounded-full" />
      <Skeleton className="w-9 h-9 rounded-[14px] shrink-0" />
    </div>
    <div className="mt-2.5 flex items-end justify-between gap-3">
      <Skeleton className="h-[30px] sm:h-[35px] w-14 rounded-[var(--radius-sm)]" />
    </div>
    {withSubtitle && <Skeleton className="mt-1.5 h-4 w-28 rounded-full" />}
  </div>
);

/** Matches AttendanceTable card geometry for seamless loading-to-ledger transition. */
export const LedgerRowSkeleton: React.FC = () => (
  <div
    className="surface-card rounded-[var(--radius-lg)] p-4 sm:p-5 space-y-3.5"
    aria-hidden="true"
  >
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <Skeleton className="w-10 h-10 rounded-full shrink-0" />
        <div className="space-y-1.5 flex-1 min-w-0 max-w-[180px]">
          <Skeleton className="h-4 w-full rounded-full" />
          <Skeleton className="h-3.5 w-2/3 rounded-full" />
        </div>
      </div>
      <Skeleton className="h-7 w-20 rounded-[var(--radius-pill)] shrink-0" />
    </div>
    <hr className="divider-fade" />
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-2.5 gap-x-4">
      <div className="space-y-1.5">
        <Skeleton className="h-3.5 w-16 rounded-full" />
        <Skeleton className="h-4 w-24 rounded-full" />
      </div>
      <div className="space-y-1.5">
        <Skeleton className="h-3.5 w-14 rounded-full" />
        <Skeleton className="h-4 w-20 rounded-full" />
      </div>
      <div className="space-y-1.5">
        <Skeleton className="h-3.5 w-20 rounded-full" />
        <Skeleton className="h-4 w-24 rounded-full" />
      </div>
      <div className="space-y-1.5">
        <Skeleton className="h-3.5 w-14 rounded-full" />
        <Skeleton className="h-6 w-24 rounded-[var(--radius-pill)]" />
      </div>
    </div>
  </div>
);
