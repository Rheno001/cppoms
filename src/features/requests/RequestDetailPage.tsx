import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAppState } from '../../lib/context/AppStateContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDate, formatNaira } from '../../lib/formatters';

export function RequestDetailPage() {
  const { id } = useParams();
  const { requests } = useAppState();
  const req = requests.find((r) => r.id === id);

  if (!req) {
    return (
      <EmptyState
        title="Request not found"
        action={
          <Link to="/requests" className="text-sm font-medium text-primary hover:underline">
            Back to Requests
          </Link>
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          to="/requests"
          className="rounded-lg border border-border bg-white p-2 text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-ink">{req.reference}</h2>
            <StatusBadge status={req.status} />
            {req.isOverdue && <StatusBadge status="Overdue" />}
          </div>
          <p className="text-xs text-muted">
            {req.type} • Requested by {req.requesterName} on {formatDate(req.createdAt)}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface p-5 space-y-2">
        <h3 className="text-sm font-semibold text-ink">{req.title}</h3>
        <p className="text-sm text-muted">{req.description}</p>
        {req.amountNaira && (
          <p className="text-sm font-semibold text-ink">Amount: {formatNaira(req.amountNaira)}</p>
        )}
      </div>

      <div className="rounded-xl border border-border bg-surface p-5">
        <h3 className="mb-4 text-sm font-semibold text-ink">Approval Chain</h3>
        <div className="space-y-3">
          {req.approvalChain.map((step, i) => (
            <div
              key={i}
              className="flex items-center justify-between rounded-lg border border-border p-3"
            >
              <div>
                <p className="text-xs font-semibold text-ink">{step.role}</p>
                <p className="text-xs text-muted">{step.approverName}</p>
              </div>
              <StatusBadge status={step.status} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
