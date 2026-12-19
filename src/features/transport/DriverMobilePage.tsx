import { Check, MapPin, Play, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '../../lib/context/AppStateContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDateTime } from '../../lib/formatters';
import type { LegStatus } from '../../types';

export function DriverMobilePage() {
  const { currentUser, drivers, vehicles, trips, setTrips } = useAppState();
  const myDriver = drivers.find((d) => d.userId === currentUser.id) ?? drivers[0];

  const myAssignments = trips.flatMap((trip) =>
    trip.legs
      .filter((leg) => leg.driverId === myDriver.id)
      .map((leg) => ({ trip, leg }))
  );

  const updateLegStatus = (tripId: string, legId: string, nextStatus: LegStatus) => {
    setTrips((prev) =>
      prev.map((t) => {
        if (t.id !== tripId) return t;
        return {
          ...t,
          legs: t.legs.map((l) => (l.id === legId ? { ...l, status: nextStatus } : l)),
          activityLog: [
            ...t.activityLog,
            {
              id: `act-${Date.now()}`,
              timestamp: new Date().toISOString(),
              actor: myDriver.name,
              action: `Updated leg status to ${nextStatus}`,
            },
          ],
        };
      })
    );
    toast.success(`Assignment marked as ${nextStatus}`);
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="rounded-xl border border-border bg-surface p-4">
        <p className="text-xs font-medium text-muted">Driver Mobile View</p>
        <h2 className="text-base font-bold text-ink">{myDriver.name}</h2>
        <p className="text-xs text-muted">
          Default Vehicle:{' '}
          {vehicles.find((v) => v.id === myDriver.defaultVehicleId)?.plateNumber ?? 'None'}
        </p>
      </div>

      {myAssignments.length === 0 ? (
        <EmptyState title="No assignments yet" description="You have no scheduled legs." />
      ) : (
        <div className="space-y-3">
          {myAssignments.map(({ trip, leg }) => {
            const vehicle = vehicles.find((v) => v.id === leg.vehicleId);
            return (
              <div
                key={leg.id}
                className="space-y-3 rounded-xl border border-border bg-surface p-4 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-primary">{trip.reference}</span>
                  <StatusBadge status={leg.status} />
                </div>

                <div>
                  <p className="text-sm font-semibold text-ink">{trip.travellerName}</p>
                  <p className="text-xs text-muted">{trip.travellerTitle}</p>
                </div>

                <div className="space-y-1 rounded-lg bg-gray-50 p-3 text-xs">
                  <p className="flex items-center gap-1.5 font-medium text-ink">
                    <MapPin className="h-3.5 w-3.5 text-primary" />
                    {leg.pickup} → {leg.dropoff}
                  </p>
                  <p className="text-muted">Time: {formatDateTime(leg.dateTime)}</p>
                  <p className="text-muted">
                    Vehicle: {vehicle?.makeModel} ({vehicle?.plateNumber})
                  </p>
                </div>

                <div className="flex gap-2">
                  {leg.status === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => updateLegStatus(trip.id, leg.id, 'Acknowledged')}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-600 py-2.5 text-xs font-semibold text-white hover:bg-sky-700"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Acknowledge
                    </button>
                  )}
                  {leg.status === 'Acknowledged' && (
                    <button
                      type="button"
                      onClick={() => updateLegStatus(trip.id, leg.id, 'In Progress')}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary py-2.5 text-xs font-semibold text-white hover:bg-primary-hover"
                    >
                      <Play className="h-4 w-4" />
                      Start Trip
                    </button>
                  )}
                  {leg.status === 'In Progress' && (
                    <button
                      type="button"
                      onClick={() => updateLegStatus(trip.id, leg.id, 'Completed')}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-4 w-4" />
                      Complete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
