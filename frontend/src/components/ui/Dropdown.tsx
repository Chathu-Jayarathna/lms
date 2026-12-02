import React, { useEffect, useRef, useState } from 'react';
import { cn } from '../../utils/cn';

export interface DropdownProps {
  trigger: (props: { isOpen: boolean; toggle: () => void }) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: 'left' | 'right';
  menuClassName?: string;
  className?: string;
}

export const Dropdown: React.FC<DropdownProps> = ({
  trigger,
  children,
  align = 'right',
  menuClassName,
  className,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className={cn('relative inline-block', className)}>
      {trigger({
        isOpen,
        toggle: () => setIsOpen((prev) => !prev),
      })}

      {isOpen && (
        <div
          role="menu"
          className={cn(
            'absolute mt-2 w-56 bg-white rounded-xl shadow-elevated border border-slate-200 py-1.5 z-50 text-xs',
            align === 'right' ? 'right-0' : 'left-0',
            menuClassName
          )}
        >
          {children(() => setIsOpen(false))}
        </div>
      )}
    </div>
  );
};
