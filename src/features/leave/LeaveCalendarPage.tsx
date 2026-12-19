import { useAppState } from '../../lib/context/AppStateContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDate } from '../../lib/formatters';

export function LeaveCalendarPage() {
  const { leaveRequests } = useAppState();
  const visible = leaveRequests.filter((l) => l.status !== 'Rejected');

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-ink">Team Leave Calendar</h2>
        <p className="text-xs text-muted">See who is away or has upcoming approved/pending leave</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visible.map((l) => (
          <div key={l.id} className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">{l.userName}</p>
              <StatusBadge status={l.status} />
            </div>
            <p className="mt-1 text-xs font-medium text-primary">{l.type}</p>
            <p className="mt-2 text-xs text-muted">
              {formatDate(l.startDate)} – {formatDate(l.endDate)} ({l.workingDays} working days)
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
