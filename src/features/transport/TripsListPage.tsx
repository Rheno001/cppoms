import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAppState } from '../../lib/context/AppStateContext';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { Trip, TripStatus } from '../../types';
import { formatDateTime } from '../../lib/formatters';

export function TripsListPage() {
  const { trips } = useAppState();
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const navigate = useNavigate();

  const filtered =
    statusFilter === 'All' ? trips : trips.filter((t) => t.status === statusFilter);

  const columns: Column<Trip>[] = [
    {
      key: 'ref',
      header: 'Reference',
      render: (t) => <span className="font-semibold text-primary">{t.reference}</span>,
    },
    {
      key: 'traveller',
      header: 'Traveller',
      render: (t) => (
        <div>
          <p className="font-medium text-ink">{t.travellerName}</p>
          <p className="text-xs text-muted">{t.travellerTitle}</p>
        </div>
      ),
    },
    {
      key: 'purpose',
      header: 'Purpose',
      render: (t) => <span className="text-muted">{t.purpose}</span>,
    },
    {
      key: 'legs',
      header: 'Legs / Next Pickup',
      render: (t) => (
        <div>
          <p className="font-medium text-ink">{t.legs.length} leg(s)</p>
          {t.legs[0] && (
            <p className="text-xs text-muted">{formatDateTime(t.legs[0].dateTime)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => <StatusBadge status={t.status} />,
    },
  ];

  const statuses: ('All' | TripStatus)[] = [
    'All',
    'Scheduled',
    'In Progress',
    'Completed',
    'Cancelled',
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Executive & Staff Trips</h2>
          <p className="text-xs text-muted">Manage multi-leg Abuja transport bookings</p>
        </div>
        <Link
          to="/transport/trips/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" />
          New Trip
        </Link>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(t) => t.id}
        searchPlaceholder="Search by reference, traveller, or purpose..."
        searchFilter={(t, q) =>
          t.reference.toLowerCase().includes(q) ||
          t.travellerName.toLowerCase().includes(q) ||
          t.purpose.toLowerCase().includes(q)
        }
        filterSlot={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary"
          >
            {statuses.map((s) => (
              <option key={s} value={s}>
                Status: {s}
              </option>
            ))}
          </select>
        }
        onRowClick={(t) => navigate(`/transport/trips/${t.id}`)}
        emptyTitle="No trips match your filter"
      />
    </div>
  );
}
