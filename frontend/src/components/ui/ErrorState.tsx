import React from 'react';
import { AlertTriangle, RefreshCw, ShieldAlert } from 'lucide-react';
import { Button } from './Button';
import { cn } from '../../utils/cn';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  variant?: 'error' | 'forbidden';
  action?: React.ReactNode;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title,
  message,
  onRetry,
  retryLabel = 'Try Again',
  variant = 'error',
  action,
  className,
}) => {
  const isForbidden = variant === 'forbidden';

  return (
    <div
      role="alert"
      className={cn(
        'rounded-2xl border p-6 sm:p-8 text-center flex flex-col items-center justify-center gap-3',
        isForbidden
          ? 'bg-rose-50/60 border-rose-200 text-rose-950'
          : 'bg-white border-rose-200 text-slate-900 shadow-sm',
        className
      )}
    >
      <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center">
        {isForbidden ? (
          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
        ) : (
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        )}
      </div>

      <div className="max-w-md space-y-1">
        <h3 className="text-base font-bold text-slate-900">
          {title || (isForbidden ? 'Access Restricted' : 'Unable to Load Content')}
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{message}</p>
      </div>

      {(onRetry || action) && (
        <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
          {onRetry && (
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              {retryLabel}
            </Button>
          )}
          {action}
        </div>
      )}
    </div>
  );
};
