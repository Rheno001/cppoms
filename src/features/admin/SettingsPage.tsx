import { toast } from 'sonner';
import { useAppState } from '../../lib/context/AppStateContext';
import { formatDate } from '../../lib/formatters';

export function SettingsPage() {
  const { settings, setSettings } = useAppState();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-ink">System Settings</h2>
        <p className="text-xs text-muted">
          Configure notification channels, stock thresholds, leave entitlements, and holidays
        </p>
      </div>

      {/* Notification Channels (Email & WhatsApp only) */}
      <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
        <h3 className="text-sm font-semibold text-ink">Notification Channels</h3>
        <label className="flex items-center justify-between text-sm">
          <span>Email Notifications</span>
          <input
            type="checkbox"
            checked={settings.notificationChannels.emailEnabled}
            onChange={(e) => {
              setSettings((s) => ({
                ...s,
                notificationChannels: { ...s.notificationChannels, emailEnabled: e.target.checked },
              }));
              toast.success('Email channel updated');
            }}
            className="h-4 w-4 accent-primary"
          />
        </label>
        <label className="flex items-center justify-between text-sm">
          <span>WhatsApp Notifications</span>
          <input
            type="checkbox"
            checked={settings.notificationChannels.whatsappEnabled}
            onChange={(e) => {
              setSettings((s) => ({
                ...s,
                notificationChannels: {
                  ...s.notificationChannels,
                  whatsappEnabled: e.target.checked,
                },
              }));
              toast.success('WhatsApp channel updated');
            }}
            className="h-4 w-4 accent-primary"
          />
        </label>
      </div>

      {/* Leave Entitlements */}
      <div className="rounded-xl border border-border bg-surface p-5">
        <h3 className="mb-3 text-sm font-semibold text-ink">Leave Types & Entitlements</h3>
        <div className="divide-y divide-border text-sm">
          {settings.leaveTypes.map((lt) => (
            <div key={lt.name} className="flex justify-between py-2">
              <span className="text-ink">{lt.name}</span>
              <span className="font-medium text-muted">{lt.defaultDays} days / year</span>
            </div>
          ))}
        </div>
      </div>

      {/* Public Holidays */}
      <div className="rounded-xl border border-border bg-surface p-5">
        <h3 className="mb-3 text-sm font-semibold text-ink">Nigerian Public Holidays</h3>
        <div className="divide-y divide-border text-sm">
          {settings.publicHolidays.map((h) => (
            <div key={h.id} className="flex justify-between py-2">
              <span className="text-ink">{h.name}</span>
              <span className="text-muted">{formatDate(h.date)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
