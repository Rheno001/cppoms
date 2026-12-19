import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAppState } from '../../lib/context/AppStateContext';
import { FormField } from '../../components/ui/FormField';
import { generateId } from '../../lib/utils';
import type { RequestType } from '../../types';

export function NewRequestPage() {
  const { requests, setRequests, currentUser } = useAppState();
  const navigate = useNavigate();

  const [type, setType] = useState<RequestType>('Purchase');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amountNaira, setAmountNaira] = useState<number>(50000);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = generateId('req');
    const reference = `REQ-2026-${requests.length + 116}`;
    setRequests((prev) => [
      {
        id,
        reference,
        type,
        title,
        description,
        amountNaira,
        requesterId: currentUser.id,
        requesterName: currentUser.name,
        createdAt: new Date().toISOString().slice(0, 10),
        dueDate: '2026-12-26',
        isOverdue: false,
        status: 'Pending Line Manager',
        approvalChain: [
          { role: 'Line Manager', approverName: 'Sadiq Abdullahi', status: 'Pending' },
          { role: 'Admin/Finance', approverName: 'Amina Bello', status: 'Pending' },
        ],
      },
      ...prev,
    ]);
    toast.success(`Request ${reference} submitted`);
    navigate(`/requests/${id}`);
  };

  return (
    <div className="mx-auto max-w-xl rounded-xl border border-border bg-surface p-6">
      <h2 className="text-base font-semibold text-ink">New Office Request</h2>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <FormField label="Request Type" required>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as RequestType)}
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none focus:border-primary"
          >
            <option value="Purchase">Purchase</option>
            <option value="Travel">Travel</option>
            <option value="Maintenance">Maintenance</option>
          </select>
        </FormField>
        <FormField label="Title" required>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Purchase 10 reams of A4 paper"
            className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </FormField>
        <FormField label="Estimated Amount (₦)">
          <input
            type="number"
            value={amountNaira}
            onChange={(e) => setAmountNaira(Number(e.target.value))}
            className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </FormField>
        <FormField label="Description" required>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </FormField>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => navigate('/requests')}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-white hover:bg-primary-hover"
          >
            Submit Request
          </button>
        </div>
      </form>
    </div>
  );
}
