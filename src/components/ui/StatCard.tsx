import React from 'react';
import { cn } from '../../lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: 'green' | 'amber' | 'red' | 'blue';
  className?: string;
}

const ACCENT_MAP = {
  green: 'bg-primary-light text-primary',
  amber: 'bg-amber-50 text-amber-600',
  red: 'bg-rose-50 text-rose-600',
  blue: 'bg-sky-50 text-sky-600',
};

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  accent = 'green',
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-border bg-surface p-5 shadow-xs transition-shadow hover:shadow-sm',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{title}</p>
          <p className="mt-2 text-2xl font-semibold text-ink">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
        </div>
        <div className={cn('rounded-lg p-2.5', ACCENT_MAP[accent])}>{icon}</div>
      </div>
    </div>
  );
}
