import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '../../lib/context/AppStateContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDate } from '../../lib/formatters';

export function LeaveApprovalsPage() {
  const { leaveRequests, setLeaveRequests, currentUser } = useAppState();
  const [comments, setComments] = useState<Record<string, string>>({});

  const pending = leaveRequests.filter(
    (l) => l.status === 'Pending Line Manager' || l.status === 'Pending HR'
  );

  const handleDecision = (id: string, decision: 'Approved' | 'Rejected') => {
    const comment = comments[id] ?? '';
    setLeaveRequests((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        if (decision === 'Rejected') {
          return {
            ...l,
            status: 'Rejected',
            approvals: l.approvals.map((a) =>
              a.status === 'Pending'
                ? { ...a, status: 'Rejected', comment, actedAt: new Date().toISOString() }
                : a
            ),
          };
        }
        const nextStatus = l.status === 'Pending Line Manager' ? 'Pending HR' : 'Approved';
        return {
          ...l,
          status: nextStatus,
          approvals: l.approvals.map((a, idx) =>
            (l.status === 'Pending Line Manager' && idx === 0) ||
            (l.status === 'Pending HR' && idx === 1)
              ? {
                  ...a,
                  approverName: currentUser.name,
                  status: 'Approved',
                  comment,
                  actedAt: new Date().toISOString(),
                }
              : a
          ),
        };
      })
    );
    toast.success(`Leave request ${decision.toLowerCase()}`);
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-ink">Leave Approvals Inbox</h2>
        <p className="text-xs text-muted">Review and action pending team leave requests</p>
      </div>

      {pending.length === 0 ? (
        <EmptyState title="All caught up" description="No pending leave approvals." />
      ) : (
        <div className="space-y-3">
          {pending.map((l) => (
            <div key={l.id} className="space-y-3 rounded-xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink">{l.userName}</p>
                  <p className="text-xs text-muted">
                    {l.type} • {formatDate(l.startDate)} – {formatDate(l.endDate)} ({l.workingDays}{' '}
                    days)
                  </p>
                </div>
                <StatusBadge status={l.status} />
              </div>

              <p className="text-xs text-ink">Reason: {l.reason}</p>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={comments[l.id] ?? ''}
                  onChange={(e) => setComments((c) => ({ ...c, [l.id]: e.target.value }))}
                  placeholder="Optional comment..."
                  className="flex-1 rounded-lg border border-border px-3 py-2 text-xs outline-none focus:border-primary"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleDecision(l.id, 'Approved')}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(l.id, 'Rejected')}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
