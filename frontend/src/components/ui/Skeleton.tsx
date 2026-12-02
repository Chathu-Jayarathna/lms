import React from 'react';
import { cn } from '../../utils/cn';

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div
    aria-hidden="true"
    className={cn('animate-pulse rounded-lg bg-slate-200/80', className)}
  />
);

export const SkeletonKPI: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div
    role="status"
    aria-label="Loading metrics..."
    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-sm"
      >
        <div className="flex items-center justify-between">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-10 w-10 rounded-xl" />
        </div>
        <Skeleton className="h-7 w-16" />
        <Skeleton className="h-3 w-32" />
      </div>
    ))}
    <span className="sr-only">Loading metrics...</span>
  </div>
);

export const SkeletonTable: React.FC<{ rows?: number; cols?: number }> = ({
  rows = 5,
  cols = 5,
}) => (
  <div
    role="status"
    aria-label="Loading table data..."
    className="w-full rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm"
  >
    <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 grid grid-cols-5 gap-4">
      {Array.from({ length: cols }).map((_, c) => (
        <Skeleton key={c} className="h-3 w-20" />
      ))}
    </div>
    <div className="divide-y divide-slate-100">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="px-4 py-4 grid grid-cols-5 gap-4 items-center">
          {Array.from({ length: cols }).map((__, c) => (
            <Skeleton key={c} className="h-4 w-full" />
          ))}
        </div>
      ))}
    </div>
    <span className="sr-only">Loading table data...</span>
  </div>
);
