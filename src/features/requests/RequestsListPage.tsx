import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAppState } from '../../lib/context/AppStateContext';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { OfficeRequest } from '../../types';
import { formatDate, formatNaira } from '../../lib/formatters';

export function RequestsListPage() {
  const { requests } = useAppState();
  const navigate = useNavigate();

  const columns: Column<OfficeRequest>[] = [
    {
      key: 'ref',
      header: 'Reference',
      render: (r) => <span className="font-semibold text-primary">{r.reference}</span>,
    },
    { key: 'type', header: 'Type', render: (r) => <span className="text-ink">{r.type}</span> },
    {
      key: 'title',
      header: 'Title',
      render: (r) => (
        <div>
          <p className="font-medium text-ink">{r.title}</p>
          <p className="text-xs text-muted">By {r.requesterName}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (r) => (
        <span className="text-ink">{r.amountNaira ? formatNaira(r.amountNaira) : '—'}</span>
      ),
    },
    {
      key: 'due',
      header: 'Due Date',
      render: (r) => (
        <div className="flex items-center gap-2">
          <span className="text-muted">{formatDate(r.dueDate)}</span>
          {r.isOverdue && <StatusBadge status="Overdue" />}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Office Requests</h2>
          <p className="text-xs text-muted">Travel, purchase, and maintenance approvals</p>
        </div>
        <Link
          to="/requests/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" />
          New Request
        </Link>
      </div>

      <DataTable
        data={requests}
        columns={columns}
        keyExtractor={(r) => r.id}
        searchPlaceholder="Search requests..."
        searchFilter={(r, q) =>
          r.reference.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.requesterName.toLowerCase().includes(q)
        }
        onRowClick={(r) => navigate(`/requests/${r.id}`)}
      />
    </div>
  );
}
