import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Car,
  CheckCircle2,
  ClipboardList,
  Package,
  Plus,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppState } from '../../lib/context/AppStateContext';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDateTime } from '../../lib/formatters';

const TRIPS_PER_WEEK = [
  { week: 'Wk 1', trips: 9 },
  { week: 'Wk 2', trips: 14 },
  { week: 'Wk 3', trips: 11 },
  { week: 'Wk 4', trips: 16 },
];

export function DashboardPage() {
  const {
    currentRole,
    currentUser,
    trips,
    drivers,
    vehicles,
    inventoryItems,
    requests,
    leaveBalances,
    leaveRequests,
  } = useAppState();

  const availableDrivers = drivers.filter((d) => d.status === 'Available').length;
  const availableVehicles = vehicles.filter((v) => v.status === 'Available').length;
  const lowStockItems = inventoryItems.filter((i) => i.quantity <= i.reorderLevel);
  const openRequests = requests.filter((r) => r.status !== 'Approved' && r.status !== 'Rejected');
  const overdueRequests = openRequests.filter((r) => r.isOverdue);

  // Driver Dashboard
  if (currentRole === 'Driver') {
    const myDriver = drivers.find((d) => d.userId === currentUser.id) ?? drivers[0];
    const myLegs = trips.flatMap((t) =>
      t.legs
        .filter((l) => l.driverId === myDriver.id)
        .map((l) => ({ ...l, tripRef: t.reference, traveller: t.travellerName }))
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">Welcome, {myDriver.name}</h2>
            <p className="text-xs text-muted">Your upcoming driving assignments</p>
          </div>
          <Link
            to="/transport/my-assignments"
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
          >
            Open Driver Mobile View
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard
            title="Assigned Legs"
            value={myLegs.length}
            subtitle="Today & upcoming"
            icon={<Car className="h-5 w-5" />}
          />
          <StatCard
            title="Completed"
            value={myLegs.filter((l) => l.status === 'Completed').length}
            subtitle="This week"
            icon={<CheckCircle2 className="h-5 w-5" />}
            accent="blue"
          />
        </div>

        <div className="rounded-xl border border-border bg-surface p-5">
          <h3 className="mb-3 text-sm font-semibold text-ink">Next Assignments</h3>
          <div className="space-y-3">
            {myLegs.map((leg) => (
              <div
                key={leg.id}
                className="flex flex-col justify-between gap-2 rounded-lg border border-border p-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-xs font-semibold text-primary">{leg.tripRef} — {leg.traveller}</p>
                  <p className="text-sm font-medium text-ink">
                    {leg.pickup} → {leg.dropoff}
                  </p>
                  <p className="text-xs text-muted">{formatDateTime(leg.dateTime)}</p>
                </div>
                <StatusBadge status={leg.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Staff Dashboard
  if (currentRole === 'Staff') {
    const annual = leaveBalances.find((b) => b.leaveType === 'Annual Leave');
    const myReqs = requests.filter((r) => r.requesterId === currentUser.id || r.requesterId === 'usr-8');
    const myLeaves = leaveRequests.filter((l) => l.userId === currentUser.id || l.userId === 'usr-8');

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">Welcome, {currentUser.name}</h2>
            <p className="text-xs text-muted">Your leave balance and recent requests</p>
          </div>
          <div className="flex gap-2">
            <Link
              to="/leave/apply"
              className="rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
            >
              Apply for Leave
            </Link>
            <Link
              to="/requests/new"
              className="rounded-lg border border-border bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:bg-gray-50"
            >
              New Request
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            title="Annual Leave Remaining"
            value={`${annual?.remaining ?? 14} days`}
            subtitle={`Of ${annual?.entitlement ?? 20} days entitlement`}
            icon={<Calendar className="h-5 w-5" />}
          />
          <StatCard
            title="My Leave Requests"
            value={myLeaves.length}
            subtitle="Active & recent"
            icon={<Users className="h-5 w-5" />}
            accent="blue"
          />
          <StatCard
            title="My Office Requests"
            value={myReqs.length}
            subtitle="Travel, purchase & maintenance"
            icon={<ClipboardList className="h-5 w-5" />}
            accent="amber"
          />
        </div>
      </div>
    );
  }

  // Management & Admin Dashboard
  const isAdmin = currentRole === 'Admin/Facilities' || currentRole === 'Super Admin (IT)';

  return (
    <div className="space-y-6">
      {isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4">
          <div>
            <p className="text-sm font-semibold text-ink">Quick Actions</p>
            <p className="text-xs text-muted">Common daily operations for Abuja office</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/transport/trips/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
            >
              <Plus className="h-3.5 w-3.5" />
              New Trip
            </Link>
            <Link
              to="/inventory/items"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:bg-gray-50"
            >
              <Package className="h-3.5 w-3.5" />
              Record Stock Movement
            </Link>
            <Link
              to="/leave/approvals"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:bg-gray-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve Requests
            </Link>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Today & Upcoming Trips"
          value={trips.length}
          subtitle={`${trips.filter((t) => t.status === 'In Progress').length} in progress`}
          icon={<Car className="h-5 w-5" />}
        />
        <StatCard
          title="Fleet & Drivers Ready"
          value={`${availableVehicles} / ${availableDrivers}`}
          subtitle="Vehicles / Drivers available"
          icon={<Users className="h-5 w-5" />}
          accent="blue"
        />
        <StatCard
          title="Low / Out of Stock"
          value={lowStockItems.length}
          subtitle="Items needing reorder"
          icon={<Package className="h-5 w-5" />}
          accent="amber"
        />
        <StatCard
          title="Open Requests"
          value={openRequests.length}
          subtitle={`${overdueRequests.length} overdue`}
          icon={<AlertTriangle className="h-5 w-5" />}
          accent={overdueRequests.length > 0 ? 'red' : 'green'}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Trips per week chart */}
        <div className="rounded-xl border border-border bg-surface p-5 lg:col-span-2">
          <h3 className="mb-4 text-sm font-semibold text-ink">Trips per Week</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={TRIPS_PER_WEEK}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="week" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="trips" fill="#84BD5A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Upcoming Trips */}
        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">Upcoming Trips</h3>
            <Link to="/transport/trips" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {trips.map((trip) => (
              <Link
                key={trip.id}
                to={`/transport/trips/${trip.id}`}
                className="block rounded-lg border border-border p-3 transition-colors hover:bg-gray-50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-primary">{trip.reference}</span>
                  <StatusBadge status={trip.status} />
                </div>
                <p className="mt-1 text-sm font-medium text-ink">{trip.travellerName}</p>
                <p className="text-xs text-muted">{trip.travellerTitle}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
