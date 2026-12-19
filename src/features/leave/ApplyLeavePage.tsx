import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAppState } from '../../lib/context/AppStateContext';
import { FormField } from '../../components/ui/FormField';
import { countWorkingDays } from '../../lib/formatters';
import { generateId } from '../../lib/utils';
import type { LeaveType } from '../../types';

export function ApplyLeavePage() {
  const { setLeaveRequests, currentUser } = useAppState();
  const navigate = useNavigate();

  const [type, setType] = useState<LeaveType>('Annual Leave');
  const [startDate, setStartDate] = useState('2026-12-28');
  const [endDate, setEndDate] = useState('2026-12-30');
  const [reason, setReason] = useState('');

  const workingDays = countWorkingDays(startDate, endDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (workingDays <= 0) {
      toast.error('Please select a valid date range');
      return;
    }
    setLeaveRequests((prev) => [
      {
        id: generateId('lv'),
        userId: currentUser.id,
        userName: currentUser.name,
        type,
        startDate,
        endDate,
        workingDays,
        reason: reason || 'Personal leave',
        status: 'Pending Line Manager',
        approvals: [
          { role: 'Line Manager', approverName: 'Sadiq Abdullahi', status: 'Pending' },
          { role: 'HR', approverName: 'Funke Akindele', status: 'Pending' },
        ],
      },
      ...prev,
    ]);
    toast.success('Leave application submitted');
    navigate('/leave/my-leave');
  };

  return (
    <div className="mx-auto max-w-xl rounded-xl border border-border bg-surface p-6">
      <h2 className="text-base font-semibold text-ink">Apply for Leave</h2>
      <p className="mt-1 text-xs text-muted">
        Requests are routed to your Line Manager and then HR for approval.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <FormField label="Leave Type" required>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as LeaveType)}
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none focus:border-primary"
          >
            <option value="Annual Leave">Annual Leave</option>
            <option value="Sick Leave">Sick Leave</option>
            <option value="Compassionate Leave">Compassionate Leave</option>
            <option value="Study Leave">Study Leave</option>
          </select>
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Start Date" required>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </FormField>
          <FormField label="End Date" required>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </FormField>
        </div>

        <div className="rounded-lg bg-primary-light/60 px-3 py-2 text-xs font-medium text-primary">
          Calculated Working Days: {workingDays} day(s)
        </div>

        <FormField label="Reason" required>
          <textarea
            rows={3}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Brief handover or reason..."
            className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => navigate('/leave/my-leave')}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-white hover:bg-primary-hover"
          >
            Submit Application
          </button>
        </div>
      </form>
    </div>
  );
}
