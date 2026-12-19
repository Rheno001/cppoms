import { Outlet } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

export function AuthLayout() {
  return (
    <div className="min-h-screen bg-background text-ink">
      <div className="fixed inset-x-0 top-0 z-40 flex h-8 items-center justify-center bg-ink px-4 text-xs font-medium text-white">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-primary" />
          Prototype: sample data — changes are stored in memory only
        </span>
      </div>
      <div className="flex min-h-screen items-center justify-center px-4 pt-8">
        <Outlet />
      </div>
    </div>
  );
}
