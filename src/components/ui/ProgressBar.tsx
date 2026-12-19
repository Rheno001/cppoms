import { cn } from '../../lib/utils';

interface ProgressBarProps {
  value: number;
  max: number;
  reorderLevel?: number;
  className?: string;
}

export function ProgressBar({ value, max, reorderLevel = 0, className }: ProgressBarProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;
  const barColor =
    value <= 0
      ? 'bg-rose-500'
      : value <= reorderLevel
        ? 'bg-amber-500'
        : 'bg-primary';

  return (
    <div className={cn('w-full', className)}>
      <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
        <div
          className={cn('h-full rounded-full transition-all duration-300', barColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
