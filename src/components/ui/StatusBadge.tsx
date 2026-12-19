import { cn } from '../../lib/utils';

const VARIANT_MAP: Record<string, string> = {
  // Green / positive
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Normal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'In Stock': 'bg-emerald-50 text-emerald-700 border-emerald-200',

  // Blue / info
  Scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
  Acknowledged: 'bg-sky-50 text-sky-700 border-sky-200',
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200',
  'On Trip': 'bg-blue-50 text-blue-700 border-blue-200',
  Booked: 'bg-sky-50 text-sky-700 border-sky-200',
  Purchase: 'bg-sky-50 text-sky-700 border-sky-200',

  // Amber / warning
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  'Pending Line Manager': 'bg-amber-50 text-amber-700 border-amber-200',
  'Pending HR': 'bg-amber-50 text-amber-700 border-amber-200',
  'Pending Admin/Finance': 'bg-amber-50 text-amber-700 border-amber-200',
  'On Leave': 'bg-amber-50 text-amber-700 border-amber-200',
  'Low stock': 'bg-amber-50 text-amber-700 border-amber-200',
  'Low Units': 'bg-amber-50 text-amber-700 border-amber-200',
  'In Maintenance': 'bg-amber-50 text-amber-700 border-amber-200',
  Adjustment: 'bg-amber-50 text-amber-700 border-amber-200',

  // Red / danger
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  'Out of stock': 'bg-rose-50 text-rose-700 border-rose-200',
  Overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  Loss: 'bg-rose-50 text-rose-700 border-rose-200',
  Critical: 'bg-rose-50 text-rose-700 border-rose-200',
  Inactive: 'bg-gray-100 text-gray-600 border-gray-200',
  Usage: 'bg-gray-100 text-gray-700 border-gray-200',
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const style = VARIANT_MAP[status] ?? 'bg-gray-100 text-gray-700 border-gray-200';
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        style,
        className
      )}
    >
      {status}
    </span>
  );
}
