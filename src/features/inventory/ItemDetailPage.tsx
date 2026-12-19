import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '../../lib/context/AppStateContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { Modal } from '../../components/ui/Modal';
import { FormField } from '../../components/ui/FormField';
import { EmptyState } from '../../components/ui/EmptyState';
import type { MovementType } from '../../types';
import { formatDate } from '../../lib/formatters';
import { generateId } from '../../lib/utils';

export function ItemDetailPage() {
  const { id } = useParams();
  const { inventoryItems, setInventoryItems, stockMovements, setStockMovements, currentUser } =
    useAppState();
  const item = inventoryItems.find((i) => i.id === id);

  const [modalOpen, setModalOpen] = useState(false);
  const [type, setType] = useState<MovementType>('Usage');
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');

  if (!item) {
    return (
      <EmptyState
        title="Item not found"
        action={
          <Link to="/inventory/items" className="text-sm font-medium text-primary hover:underline">
            Back to Inventory
          </Link>
        }
      />
    );
  }

  const movements = stockMovements.filter((m) => m.itemId === item.id);
  const status =
    item.quantity <= 0
      ? 'Out of stock'
      : item.quantity <= item.reorderLevel
        ? 'Low stock'
        : 'In Stock';

  const handleRecordMovement = (e: React.FormEvent) => {
    e.preventDefault();
    const delta = type === 'Purchase' ? quantity : -quantity;
    setInventoryItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, quantity: Math.max(0, i.quantity + delta) } : i))
    );
    setStockMovements((prev) => [
      {
        id: generateId('mov'),
        itemId: item.id,
        type,
        quantity,
        date: new Date().toISOString().slice(0, 10),
        recordedBy: currentUser.name,
        note: note || `${type} recorded`,
      },
      ...prev,
    ]);
    toast.success(`Recorded ${type} of ${quantity} ${item.unit}`);
    setNote('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/inventory/items"
            className="rounded-lg border border-border bg-white p-2 text-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-ink">{item.name}</h2>
              <StatusBadge status={status} />
            </div>
            <p className="text-xs text-muted">
              {item.businessUnit} • {item.sku}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" />
          Record Movement
        </button>
      </div>

      <div className="rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-ink">
            Current Stock: {item.quantity} {item.unit}
          </span>
          <span className="text-xs text-muted">
            Reorder Level: {item.reorderLevel} {item.unit} (Max: {item.maxLevel})
          </span>
        </div>
        <ProgressBar
          value={item.quantity}
          max={item.maxLevel}
          reorderLevel={item.reorderLevel}
          className="mt-3"
        />
      </div>

      <div className="rounded-xl border border-border bg-surface p-5">
        <h3 className="mb-4 text-sm font-semibold text-ink">Stock Movement History</h3>
        {movements.length === 0 ? (
          <EmptyState title="No movements recorded yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase text-muted">
                <tr>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Quantity</th>
                  <th className="py-2 pr-4">Recorded By</th>
                  <th className="py-2">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 pr-4 text-muted">{formatDate(m.date)}</td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={m.type} />
                    </td>
                    <td className="py-3 pr-4 font-medium text-ink">
                      {m.quantity} {item.unit}
                    </td>
                    <td className="py-3 pr-4 text-muted">{m.recordedBy}</td>
                    <td className="py-3 text-muted">{m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Stock Movement">
        <form onSubmit={handleRecordMovement} className="space-y-4">
          <FormField label="Movement Type" required>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as MovementType)}
              className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none focus:border-primary"
            >
              <option value="Purchase">Purchase (+)</option>
              <option value="Usage">Usage (-)</option>
              <option value="Loss">Loss (-)</option>
              <option value="Adjustment">Adjustment (-)</option>
            </select>
          </FormField>
          <FormField label={`Quantity (${item.unit})`} required>
            <input
              type="number"
              min={1}
              required
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </FormField>
          <FormField label="Note">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Issued to Operations"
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
              Save Movement
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
