import { useState } from 'react';
import { AlertTriangle, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '../../lib/context/AppStateContext';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { FormField } from '../../components/ui/FormField';
import type { Driver } from '../../types';
import { formatDate } from '../../lib/formatters';
import { generateId } from '../../lib/utils';

export function DriversPage() {
  const { drivers, setDrivers, vehicles } = useAppState();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+234 803 ');
  const [licenceNumber, setLicenceNumber] = useState('ABJ-');
  const [licenceExpiry, setLicenceExpiry] = useState('2027-06-01');
  const [defaultVehicleId, setDefaultVehicleId] = useState(vehicles[0]?.id ?? '');

  const isExpiringSoon = (dateStr: string) => {
    const diff = (new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diff < 30;
  };

  const handleAddDriver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setDrivers((prev) => [
      ...prev,
      {
        id: generateId('drv'),
        name,
        phone,
        licenceNumber,
        licenceExpiry,
        defaultVehicleId: defaultVehicleId || undefined,
        status: 'Available',
      },
    ]);
    toast.success(`Driver ${name} added`);
    setName('');
    setModalOpen(false);
  };

  const columns: Column<Driver>[] = [
    {
      key: 'name',
      header: 'Driver',
      render: (d) => (
        <div>
          <p className="font-medium text-ink">{d.name}</p>
          <p className="text-xs text-muted">{d.phone}</p>
        </div>
      ),
    },
    {
      key: 'licence',
      header: 'Licence & Expiry',
      render: (d) => (
        <div className="flex items-center gap-2">
          <div>
            <p className="text-ink">{d.licenceNumber}</p>
            <p className="text-xs text-muted">Exp: {formatDate(d.licenceExpiry)}</p>
          </div>
          {isExpiringSoon(d.licenceExpiry) && (
            <span title="Licence expiring soon" className="text-amber-600">
              <AlertTriangle className="h-4 w-4" />
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'vehicle',
      header: 'Default Car',
      render: (d) => {
        const v = vehicles.find((veh) => veh.id === d.defaultVehicleId);
        return <span className="text-muted">{v ? `${v.makeModel} (${v.plateNumber})` : '—'}</span>;
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (d) => <StatusBadge status={d.status} />,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">Drivers Register</h2>
          <p className="text-xs text-muted">Manage drivers, licences, and default vehicles</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" />
          Add Driver
        </button>
      </div>

      <DataTable
        data={drivers}
        columns={columns}
        keyExtractor={(d) => d.id}
        searchPlaceholder="Search drivers..."
        searchFilter={(d, q) =>
          d.name.toLowerCase().includes(q) || d.licenceNumber.toLowerCase().includes(q)
        }
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add New Driver">
        <form onSubmit={handleAddDriver} className="space-y-4">
          <FormField label="Full Name" required>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </FormField>
          <FormField label="Phone Number" required>
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Licence Number" required>
              <input
                required
                value={licenceNumber}
                onChange={(e) => setLicenceNumber(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </FormField>
            <FormField label="Licence Expiry" required>
              <input
                type="date"
                required
                value={licenceExpiry}
                onChange={(e) => setLicenceExpiry(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
              />
            </FormField>
          </div>
          <FormField label="Default Vehicle">
            <select
              value={defaultVehicleId}
              onChange={(e) => setDefaultVehicleId(e.target.value)}
              className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none focus:border-primary"
            >
              <option value="">None</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.makeModel} ({v.plateNumber})
                </option>
              ))}
            </select>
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
              Save Driver
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
