import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '../../lib/context/AppStateContext';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDateTime } from '../../lib/formatters';

export function NotificationsPage() {
  const { notifications, setNotifications } = useAppState();

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    toast.success('All notifications marked as read');
  };

  const toggleRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: !n.read } : n))
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">Notification Centre</h2>
          <p className="text-xs text-muted">Email & WhatsApp alerts for Abuja operations</p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-gray-50"
        >
          <CheckCheck className="h-3.5 w-3.5 text-primary" />
          Mark all read
        </button>
      </div>

      {notifications.length === 0 ? (
        <EmptyState title="No notifications" />
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => toggleRead(n.id)}
              className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                n.read
                  ? 'border-border bg-surface'
                  : 'border-primary/40 bg-primary-light/30'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Bell
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      n.read ? 'text-muted' : 'text-primary'
                    }`}
                  />
                  <div>
                    <p className="text-sm font-semibold text-ink">{n.title}</p>
                    <p className="mt-0.5 text-xs text-muted">{n.message}</p>
                    <p className="mt-1.5 text-[11px] text-muted">
                      Channel: {n.channel} • {formatDateTime(n.createdAt)}
                    </p>
                  </div>
                </div>
                {n.link && (
                  <Link
                    to={n.link}
                    onClick={(e) => e.stopPropagation()}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    View
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
