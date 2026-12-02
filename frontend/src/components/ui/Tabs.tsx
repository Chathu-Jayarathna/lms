import React from 'react';
import { cn } from '../../utils/cn';

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

export interface TabsProps<T extends string = string> {
  tabs: TabItem<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  variant?: 'underline' | 'pills';
  ariaLabel?: string;
  className?: string;
}

export function Tabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  variant = 'underline',
  ariaLabel = 'Section tabs',
  className,
}: TabsProps<T>) {
  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (tabs.length === 0) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = tabs[(idx + 1) % tabs.length];
      if (next) onChange(next.id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
      if (prev) onChange(prev.id);
    }
  };

  return (
    <div
      className={cn(
        variant === 'underline'
          ? 'border-b border-slate-200 overflow-x-auto no-scrollbar max-w-full'
          : 'inline-flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-xl max-w-full overflow-x-auto no-scrollbar',
        className
      )}
    >
      <nav
        role="tablist"
        aria-label={ariaLabel}
        className={cn(
          'flex items-center min-w-max',
          variant === 'underline' ? 'gap-6 -mb-px' : 'gap-1'
        )}
      >
        {tabs.map((tab, idx) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={cn(
                'inline-flex items-center gap-2 whitespace-nowrap font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-t-md',
                variant === 'underline'
                  ? cn(
                      'pb-3.5 pt-1 px-1 border-b-2 text-xs sm:text-sm',
                      isActive
                        ? 'border-sky-600 text-sky-700'
                        : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                    )
                  : cn(
                      'px-3 py-1.5 rounded-lg text-xs',
                      isActive
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    )
              )}
            >
              {tab.icon && <span className="shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={cn(
                    'px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums',
                    isActive ? 'bg-sky-100 text-sky-700' : 'bg-slate-200 text-slate-600'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
