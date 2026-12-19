import { useState } from 'react';
import { AlertTriangle, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '../../lib/context/AppStateContext';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { FormField } from '../../components/ui/FormField';
import type { Vehicle } from '../../types';
import { formatDate } from '../../lib/formatters';
import { generateId } from '../../lib/utils';

export function VehiclesPage() {
  const { vehicles, setVehicles } = useAppState();
  const [modalOpen, setModalOpen] = useState(false);
  const [plateNumber, setPlateNumber] = useState('ABJ-');
  const [makeModel, setMakeModel] = useState('');
  const [type, setType] = useState<Vehicle['type']>('SUV');
  const [insuranceExpiry, setInsuranceExpiry] = useState('2027-06-01');

  const isExpiringSoon = (dateStr: string) => {
    const diff = (new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diff < 30;
  };

  const handleAddVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!makeModel.trim()) return;
    setVehicles((prev) => [
      ...prev,
      {
        id: generateId('veh'),
        plateNumber,
        makeModel,
        type,
        insuranceExpiry,
        status: 'Available',
      },
    ]);
    toast.success(`Vehicle ${plateNumber} added`);
    setMakeModel('');
    setModalOpen(false);
  };

  const columns: Column<Vehicle>[] = [
    {
      key: 'vehicle',
      header: 'Vehicle',
      render: (v) => (
        <div>
          <p className="font-medium text-ink">{v.makeModel}</p>
          <p className="text-xs text-muted">{v.plateNumber}</p>
        </div>
      ),
    },
    { key: 'type', header: 'Type', render: (v) => <span className="text-muted">{v.type}</span> },
    {
      key: 'insurance',
      header: 'Insurance Expiry',
      render: (v) => (
        <div className="flex items-center gap-2">
          <span>{formatDate(v.insuranceExpiry)}</span>
          {isExpiringSoon(v.insuranceExpiry) && (
            <span title="Insurance expiring soon" className="text-amber-600">
              <AlertTriangle className="h-4 w-4" />
            </span>
          )}
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (v) => <StatusBadge status={v.status} /> },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">Vehicles Register</h2>
          <p className="text-xs text-muted">Manage Abuja fleet, insurance, and maintenance</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" />
          Add Vehicle
        </button>
      </div>

      <DataTable
        data={vehicles}
        columns={columns}
        keyExtractor={(v) => v.id}
        searchPlaceholder="Search plate or model..."
        searchFilter={(v, q) =>
          v.plateNumber.toLowerCase().includes(q) || v.makeModel.toLowerCase().includes(q)
        }
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add New Vehicle">
        <form onSubmit={handleAddVehicle} className="space-y-4">
          <FormField label="Make & Model" required>
            <input
              required
              value={makeModel}
              onChange={(e) => setMakeModel(e.target.value)}
              placeholder="e.g. Toyota Prado 2024"
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Plate Number" required>
              <input
                required
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </FormField>
            <FormField label="Type" required>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as Vehicle['type'])}
                className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none focus:border-primary"
              >
                <option value="SUV">SUV</option>
                <option value="Sedan">Sedan</option>
                <option value="Bus">Bus</option>
                <option value="Pickup">Pickup</option>
              </select>
            </FormField>
          </div>
          <FormField label="Insurance Expiry" required>
            <input
              type="date"
              required
              value={insuranceExpiry}
              onChange={(e) => setInsuranceExpiry(e.target.value)}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
            >
              Save Vehicle
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
