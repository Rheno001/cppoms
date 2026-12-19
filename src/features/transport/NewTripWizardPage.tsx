import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Check, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '../../lib/context/AppStateContext';
import { FormField } from '../../components/ui/FormField';
import { DateTimePicker } from '../../components/ui/DateTimePicker';
import { generateId } from '../../lib/utils';
import type { TripLeg } from '../../types';

interface DraftLeg {
  id: string;
  pickup: string;
  dropoff: string;
  dateTime: string;
  driverId: string;
  vehicleId: string;
}

export function NewTripWizardPage() {
  const { drivers, vehicles, trips, setTrips, currentUser } = useAppState();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [travellerName, setTravellerName] = useState('Alhaji Bello Usman');
  const [travellerTitle, setTravellerTitle] = useState('Group CEO');
  const [flightNumber, setFlightNumber] = useState('BA 083');
  const [purpose, setPurpose] = useState('Executive Briefing in Abuja');

  const [legs, setLegs] = useState<DraftLeg[]>([
    {
      id: generateId('leg'),
      pickup: 'Maitama Residence, Abuja',
      dropoff: 'Nnamdi Azikiwe International Airport',
      dateTime: '2026-12-20T09:00',
      driverId: drivers[2]?.id ?? drivers[0]?.id ?? '', // Emeka Obi (On Leave) to demo conflict!
      vehicleId: vehicles[2]?.id ?? vehicles[0]?.id ?? '', // Hiace Bus (In Maintenance) to demo conflict!
    },
  ]);

  const getLegConflicts = (leg: DraftLeg): string[] => {
    const warnings: string[] = [];
    const driver = drivers.find((d) => d.id === leg.driverId);
    const vehicle = vehicles.find((v) => v.id === leg.vehicleId);

    if (driver?.status === 'On Leave') {
      warnings.push(`Driver ${driver.name} is currently On Leave.`);
    }
    if (vehicle?.status === 'In Maintenance') {
      warnings.push(`Vehicle ${vehicle.makeModel} (${vehicle.plateNumber}) is In Maintenance.`);
    }

    const targetDate = leg.dateTime.slice(0, 13);
    trips.forEach((t) => {
      t.legs.forEach((existing) => {
        if (existing.dateTime.slice(0, 13) === targetDate) {
          if (existing.driverId === leg.driverId) {
            warnings.push(`Driver ${driver?.name} is already booked on ${t.reference} at this time.`);
          }
          if (existing.vehicleId === leg.vehicleId) {
            warnings.push(
              `Vehicle ${vehicle?.plateNumber} is already booked on ${t.reference} at this time.`
            );
          }
        }
      });
    });

    return warnings;
  };

  const addLeg = () => {
    setLegs((prev) => [
      ...prev,
      {
        id: generateId('leg'),
        pickup: 'Nnamdi Azikiwe International Airport',
        dropoff: 'Transcorp Hilton, Maitama',
        dateTime: '2026-12-20T16:00',
        driverId: drivers[0]?.id ?? '',
        vehicleId: vehicles[0]?.id ?? '',
      },
    ]);
  };

  const updateLeg = (id: string, patch: Partial<DraftLeg>) => {
    setLegs((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const removeLeg = (id: string) => {
    setLegs((prev) => prev.filter((l) => l.id !== id));
  };

  const handleCreateTrip = () => {
    const tripId = generateId('trp');
    const reference = `TRP-2026-0${trips.length + 43}`;
    const newLegs: TripLeg[] = legs.map((l) => ({
      ...l,
      tripId,
      status: 'Pending',
    }));

    setTrips((prev) => [
      {
        id: tripId,
        reference,
        travellerName,
        travellerTitle,
        flightNumber: flightNumber || undefined,
        purpose,
        status: 'Scheduled',
        legs: newLegs,
        activityLog: [
          {
            id: generateId('act'),
            timestamp: new Date().toISOString(),
            actor: currentUser.name,
            action: `Created trip ${reference} with ${newLegs.length} leg(s)`,
          },
        ],
      },
      ...prev,
    ]);

    toast.success(`Trip ${reference} created`);
    navigate(`/transport/trips/${tripId}`);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Stepper */}
      <div className="flex items-center justify-between rounded-xl border border-border bg-surface p-4">
        {[
          { num: 1, label: 'Traveller & Flight' },
          { num: 2, label: 'Trip Legs & Conflicts' },
          { num: 3, label: 'Review & Submit' },
        ].map((s) => (
          <div key={s.num} className="flex items-center gap-2">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                step >= s.num ? 'bg-primary text-white' : 'bg-gray-100 text-muted'
              }`}
            >
              {step > s.num ? <Check className="h-4 w-4" /> : s.num}
            </div>
            <span className={`text-xs font-medium ${step >= s.num ? 'text-ink' : 'text-muted'}`}>
              {s.label}
            </span>
          </div>
        ))}
      </div>

      {/* Step 1 */}
      {step === 1 && (
        <div className="space-y-4 rounded-xl border border-border bg-surface p-6">
          <h2 className="text-base font-semibold text-ink">Step 1: Traveller & Flight Details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Traveller Name" required>
              <input
                value={travellerName}
                onChange={(e) => setTravellerName(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </FormField>
            <FormField label="Title / Role" required>
              <input
                value={travellerTitle}
                onChange={(e) => setTravellerTitle(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </FormField>
            <FormField label="Flight Number (Optional)">
              <input
                value={flightNumber}
                onChange={(e) => setFlightNumber(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </FormField>
            <FormField label="Purpose of Trip" required>
              <input
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </FormField>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-white hover:bg-primary-hover"
            >
              Next: Add Legs
            </button>
          </div>
        </div>
      )}

      {/* Step 2 */}
      {step === 2 && (
        <div className="space-y-4 rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">Step 2: Add Trip Legs</h2>
            <button
              type="button"
              onClick={addLeg}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-gray-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Leg
            </button>
          </div>

          <div className="space-y-4">
            {legs.map((leg, idx) => {
              const conflicts = getLegConflicts(leg);
              return (
                <div key={leg.id} className="space-y-3 rounded-xl border border-border p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-primary">Leg {idx + 1}</span>
                    {legs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLeg(leg.id)}
                        className="text-xs text-rose-600 hover:underline"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {conflicts.length > 0 && (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                      <p className="flex items-center gap-1.5 font-semibold">
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                        Scheduling Conflict Detected
                      </p>
                      <ul className="mt-1 list-disc pl-5">
                        {conflicts.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Pickup Location">
                      <input
                        value={leg.pickup}
                        onChange={(e) => updateLeg(leg.id, { pickup: e.target.value })}
                        className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                    </FormField>
                    <FormField label="Drop-off Location">
                      <input
                        value={leg.dropoff}
                        onChange={(e) => updateLeg(leg.id, { dropoff: e.target.value })}
                        className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
                      />
                    </FormField>
                    <FormField label="Date & Time">
                      <DateTimePicker
                        value={leg.dateTime}
                        onChange={(e) => updateLeg(leg.id, { dateTime: e.target.value })}
                      />
                    </FormField>
                    <FormField label="Driver">
                      <select
                        value={leg.driverId}
                        onChange={(e) => updateLeg(leg.id, { driverId: e.target.value })}
                        className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none focus:border-primary"
                      >
                        {drivers.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} ({d.status})
                          </option>
                        ))}
                      </select>
                    </FormField>
                    <FormField label="Vehicle">
                      <select
                        value={leg.vehicleId}
                        onChange={(e) => updateLeg(leg.id, { vehicleId: e.target.value })}
                        className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none focus:border-primary"
                      >
                        {vehicles.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.makeModel} — {v.plateNumber} ({v.status})
                          </option>
                        ))}
                      </select>
                    </FormField>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-gray-50"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-white hover:bg-primary-hover"
            >
              Review Trip
            </button>
          </div>
        </div>
      )}

      {/* Step 3 */}
      {step === 3 && (
        <div className="space-y-4 rounded-xl border border-border bg-surface p-6">
          <h2 className="text-base font-semibold text-ink">Step 3: Review & Confirm</h2>
          <div className="rounded-lg bg-gray-50 p-4 text-sm">
            <p className="font-semibold text-ink">
              {travellerName} ({travellerTitle})
            </p>
            <p className="text-xs text-muted">
              {purpose} {flightNumber ? `• Flight ${flightNumber}` : ''}
            </p>
            <p className="mt-2 text-xs font-medium text-primary">{legs.length} leg(s) scheduled</p>
          </div>
          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-gray-50"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleCreateTrip}
              className="rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Create Trip
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
