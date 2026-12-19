import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, MapPin, Plane } from 'lucide-react';
import { useAppState } from '../../lib/context/AppStateContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDateTime } from '../../lib/formatters';

export function TripDetailPage() {
  const { id } = useParams();
  const { trips, drivers, vehicles } = useAppState();
  const trip = trips.find((t) => t.id === id);

  if (!trip) {
    return (
      <EmptyState
        title="Trip not found"
        description="The requested trip could not be located."
        action={
          <Link to="/transport/trips" className="text-sm font-medium text-primary hover:underline">
            Back to Trips
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/transport/trips"
            className="rounded-lg border border-border bg-white p-2 text-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-ink">{trip.reference}</h2>
              <StatusBadge status={trip.status} />
            </div>
            <p className="text-xs text-muted">
              {trip.travellerName} ({trip.travellerTitle})
            </p>
          </div>
        </div>
        {trip.flightNumber && (
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-primary-light px-3 py-1.5 text-xs font-medium text-primary">
            <Plane className="h-3.5 w-3.5" />
            Flight {trip.flightNumber}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Leg Timeline */}
        <div className="space-y-4 rounded-xl border border-border bg-surface p-5 lg:col-span-2">
          <h3 className="text-sm font-semibold text-ink">Trip Legs Timeline</h3>
          <div className="space-y-4">
            {trip.legs.map((leg, idx) => {
              const driver = drivers.find((d) => d.id === leg.driverId);
              const vehicle = vehicles.find((v) => v.id === leg.vehicleId);
              return (
                <div key={leg.id} className="rounded-lg border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-primary">
                      Leg {idx + 1}
                    </span>
                    <StatusBadge status={leg.status} />
                  </div>
                  <div className="mt-2 flex items-start gap-2 text-sm font-medium text-ink">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>
                      {leg.pickup} → {leg.dropoff}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDateTime(leg.dateTime)}
                    </span>
                    <span>Driver: {driver?.name ?? 'Unassigned'}</span>
                    <span>
                      Vehicle: {vehicle ? `${vehicle.makeModel} (${vehicle.plateNumber})` : 'Unassigned'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Activity Log */}
        <div className="rounded-xl border border-border bg-surface p-5">
          <h3 className="mb-4 text-sm font-semibold text-ink">Activity Log</h3>
          <div className="space-y-3">
            {trip.activityLog.map((entry) => (
              <div key={entry.id} className="border-l-2 border-primary/40 pl-3">
                <p className="text-xs font-medium text-ink">{entry.action}</p>
                <p className="text-[11px] text-muted">
                  {entry.actor} • {formatDateTime(entry.timestamp)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
