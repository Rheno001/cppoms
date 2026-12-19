import { Link } from 'react-router-dom';
import { Calendar, Plus } from 'lucide-react';
import { useAppState } from '../../lib/context/AppStateContext';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDate } from '../../lib/formatters';

export function MyLeavePage() {
  const { leaveBalances, leaveRequests, currentUser } = useAppState();
  const myRequests = leaveRequests.filter(
    (l) => l.userId === currentUser.id || l.userId === 'usr-8'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">My Leave & Balances</h2>
          <p className="text-xs text-muted">Track your leave entitlements and request history</p>
        </div>
        <Link
          to="/leave/apply"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" />
          Apply for Leave
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {leaveBalances.map((b) => (
          <StatCard
            key={b.leaveType}
            title={b.leaveType}
            value={`${b.remaining} days`}
            subtitle={`${b.used} used of ${b.entitlement}`}
            icon={<Calendar className="h-5 w-5" />}
          />
        ))}
      </div>

      <div className="rounded-xl border border-border bg-surface p-5">
        <h3 className="mb-4 text-sm font-semibold text-ink">Leave History</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs uppercase text-muted">
              <tr>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">Dates</th>
                <th className="py-2 pr-4">Working Days</th>
                <th className="py-2 pr-4">Reason</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {myRequests.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pr-4 font-medium text-ink">{r.type}</td>
                  <td className="py-3 pr-4 text-muted">
                    {formatDate(r.startDate)} – {formatDate(r.endDate)}
                  </td>
                  <td className="py-3 pr-4 text-ink">{r.workingDays}</td>
                  <td className="py-3 pr-4 text-muted">{r.reason}</td>
                  <td className="py-3">
                    <StatusBadge status={r.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
