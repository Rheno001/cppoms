import { useState } from 'react';
import { useAppState } from '../../lib/context/AppStateContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDateTime } from '../../lib/formatters';

export function SchedulePage() {
  const { drivers, vehicles, trips } = useAppState();
  const [view, setView] = useState<'driver' | 'vehicle'>('driver');

  const allLegs = trips.flatMap((t) =>
    t.legs.map((l) => ({ ...l, tripRef: t.reference, traveller: t.travellerName }))
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Transport Schedule</h2>
          <p className="text-xs text-muted">View allocations by driver or by vehicle</p>
        </div>
        <div className="inline-flex rounded-lg border border-border bg-white p-1">
          <button
            type="button"
            onClick={() => setView('driver')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
              view === 'driver' ? 'bg-primary text-white' : 'text-muted hover:text-ink'
            }`}
          >
            By Driver
          </button>
          <button
            type="button"
            onClick={() => setView('vehicle')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
              view === 'vehicle' ? 'bg-primary text-white' : 'text-muted hover:text-ink'
            }`}
          >
            By Vehicle
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {view === 'driver'
          ? drivers.map((driver) => {
              const legs = allLegs.filter((l) => l.driverId === driver.id);
              return (
                <div key={driver.id} className="rounded-xl border border-border bg-surface p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-ink">{driver.name}</h3>
                    <StatusBadge status={driver.status} />
                  </div>
                  <div className="mt-3 space-y-2">
                    {legs.length === 0 ? (
                      <p className="text-xs text-muted">No scheduled legs</p>
                    ) : (
                      legs.map((l) => (
                        <div key={l.id} className="rounded-lg bg-gray-50 p-2.5 text-xs">
                          <p className="font-semibold text-primary">
                            {l.tripRef} — {l.traveller}
                          </p>
                          <p className="text-ink">
                            {l.pickup} → {l.dropoff}
                          </p>
                          <p className="text-muted">{formatDateTime(l.dateTime)}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })
          : vehicles.map((vehicle) => {
              const legs = allLegs.filter((l) => l.vehicleId === vehicle.id);
              return (
                <div key={vehicle.id} className="rounded-xl border border-border bg-surface p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-ink">{vehicle.makeModel}</h3>
                      <p className="text-xs text-muted">{vehicle.plateNumber}</p>
                    </div>
                    <StatusBadge status={vehicle.status} />
                  </div>
                  <div className="mt-3 space-y-2">
                    {legs.length === 0 ? (
                      <p className="text-xs text-muted">No scheduled legs</p>
                    ) : (
                      legs.map((l) => (
                        <div key={l.id} className="rounded-lg bg-gray-50 p-2.5 text-xs">
                          <p className="font-semibold text-primary">
                            {l.tripRef} — {l.traveller}
                          </p>
                          <p className="text-ink">
                            {l.pickup} → {l.dropoff}
                          </p>
                          <p className="text-muted">{formatDateTime(l.dateTime)}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
      </div>
    </div>
  );
}
