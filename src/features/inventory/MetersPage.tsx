import { useState } from 'react';
import { Plus, Zap } from 'lucide-react';
import { toast } from 'sonner';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppState } from '../../lib/context/AppStateContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { FormField } from '../../components/ui/FormField';
import { formatDate, formatNaira } from '../../lib/formatters';
import { generateId } from '../../lib/utils';

const CONSUMPTION_CHART = [
  { day: 'Mon', kwh: 64 },
  { day: 'Tue', kwh: 70 },
  { day: 'Wed', kwh: 66 },
  { day: 'Thu', kwh: 72 },
  { day: 'Fri', kwh: 68 },
];

export function MetersPage() {
  const { meters, setMeters, currentUser } = useAppState();
  const [selectedMeterId, setSelectedMeterId] = useState<string | null>(null);
  const [mode, setMode] = useState<'reading' | 'topup' | null>(null);
  const [unitsInput, setUnitsInput] = useState(100);
  const [amountNaira, setAmountNaira] = useState(50000);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMeterId || !mode) return;
    setMeters((prev) =>
      prev.map((m) => {
        if (m.id !== selectedMeterId) return m;
        if (mode === 'reading') {
          return {
            ...m,
            unitsRemaining: unitsInput,
            readings: [
              ...m.readings,
              {
                id: generateId('rd'),
                date: new Date().toISOString().slice(0, 10),
                units: unitsInput,
                recordedBy: currentUser.name,
              },
            ],
          };
        }
        return {
          ...m,
          unitsRemaining: m.unitsRemaining + unitsInput,
          lastTopUpDate: new Date().toISOString().slice(0, 10),
          lastTopUpAmountNaira: amountNaira,
          topUps: [
            ...m.topUps,
            {
              id: generateId('top'),
              date: new Date().toISOString().slice(0, 10),
              amountNaira,
              unitsAdded: unitsInput,
              token: '8821-1044-9920-3318-5501',
              recordedBy: currentUser.name,
            },
          ],
        };
      })
    );
    toast.success(mode === 'reading' ? 'Meter reading recorded' : 'Top-up recorded');
    setMode(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-ink">Electricity Prepaid Meters</h2>
        <p className="text-xs text-muted">
          Monitor remaining kWh units, daily usage, and top-up history
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {meters.map((m) => {
          const daysLeft = m.avgDailyUse > 0 ? Math.floor(m.unitsRemaining / m.avgDailyUse) : 0;
          const status = daysLeft <= 4 ? 'Low Units' : 'Normal';
          return (
            <div key={m.id} className="space-y-4 rounded-xl border border-border bg-surface p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-ink">{m.name}</h3>
                  <p className="text-xs text-muted">
                    Meter #{m.meterNumber} • {m.location}
                  </p>
                </div>
                <StatusBadge status={status} />
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-lg bg-gray-50 p-3 text-center">
                <div>
                  <p className="text-[11px] text-muted">Remaining</p>
                  <p className="text-sm font-bold text-ink">{m.unitsRemaining.toFixed(1)} kWh</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted">Avg Daily Use</p>
                  <p className="text-sm font-bold text-ink">{m.avgDailyUse.toFixed(1)} kWh</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted">Est. Days Left</p>
                  <p className="text-sm font-bold text-primary">{daysLeft} days</p>
                </div>
              </div>

              <p className="text-xs text-muted">
                Last Top-up: {formatNaira(m.lastTopUpAmountNaira)} on {formatDate(m.lastTopUpDate)}
              </p>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMeterId(m.id);
                    setUnitsInput(m.unitsRemaining);
                    setMode('reading');
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border py-2 text-xs font-medium text-ink hover:bg-gray-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Reading
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMeterId(m.id);
                    setUnitsInput(220);
                    setAmountNaira(50000);
                    setMode('topup');
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary py-2 text-xs font-medium text-white hover:bg-primary-hover"
                >
                  <Zap className="h-3.5 w-3.5" />
                  Record Top-up
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-border bg-surface p-5">
        <h3 className="mb-4 text-sm font-semibold text-ink">Daily Consumption Trend (kWh)</h3>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={CONSUMPTION_CHART}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Area type="monotone" dataKey="kwh" stroke="#84BD5A" fill="#eef6e7" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <Modal
        open={mode !== null}
        onClose={() => setMode(null)}
        title={mode === 'reading' ? 'Add Meter Reading' : 'Record Electricity Top-up'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'topup' && (
            <FormField label="Amount (₦)" required>
              <input
                type="number"
                required
                value={amountNaira}
                onChange={(e) => setAmountNaira(Number(e.target.value))}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </FormField>
          )}
          <FormField label={mode === 'reading' ? 'Current Units (kWh)' : 'Units Added (kWh)'} required>
            <input
              type="number"
              step="0.1"
              required
              value={unitsInput}
              onChange={(e) => setUnitsInput(Number(e.target.value))}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMode(null)}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
            >
              Save
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
