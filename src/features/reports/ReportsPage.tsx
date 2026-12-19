import { Download } from 'lucide-react';
import { toast } from 'sonner';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const MONTHLY_SPEND = [
  { month: 'Sep', naira: 420000 },
  { month: 'Oct', naira: 580000 },
  { month: 'Nov', naira: 510000 },
  { month: 'Dec', naira: 745000 },
];

export function ReportsPage() {
  const handleMockExport = (format: 'PDF' | 'Excel') => {
    toast.info(`Prototype: Export to ${format} is disabled in demo mode`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Operations Reports</h2>
          <p className="text-xs text-muted">Transport, inventory, and request summaries</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => handleMockExport('PDF')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3.5 py-2 text-xs font-medium text-ink hover:bg-gray-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export to PDF
          </button>
          <button
            type="button"
            onClick={() => handleMockExport('Excel')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-white hover:bg-primary-hover"
          >
            <Download className="h-3.5 w-3.5" />
            Export to Excel
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface p-5">
        <h3 className="mb-4 text-sm font-semibold text-ink">Monthly Office Requests Spend (₦)</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={MONTHLY_SPEND}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="naira" fill="#84BD5A" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
