import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  message?: string;
  fullPage?: boolean;
  className?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'md',
  message,
  fullPage = false,
  className,
}) => {
  const sizes = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8',
    xl: 'w-12 h-12',
  };

  const spinner = (
    <div
      role="status"
      aria-label={message || 'Loading content...'}
      className={cn('flex flex-col items-center justify-center gap-3', className)}
    >
      <Loader2 className={cn('animate-spin text-sky-600', sizes[size])} aria-hidden="true" />
      {message && <p className="text-xs font-medium text-slate-500 animate-pulse">{message}</p>}
      <span className="sr-only">{message || 'Loading...'}</span>
    </div>
  );

  if (fullPage) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        {spinner}
      </div>
    );
  }

  return spinner;
};
