import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Shield } from 'lucide-react';
import { ALL_ROLES, type Role } from '../../types';
import { useAppState } from '../../lib/context/AppStateContext';

export function LoginPage() {
  const { currentRole, loginAsRole } = useAppState();
  const [selectedRole, setSelectedRole] = useState<Role>(currentRole);
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginAsRole(selectedRole);
    navigate('/');
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 shadow-sm">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-base font-bold text-white">
          CPP
        </div>
        <div>
          <h1 className="text-lg font-bold text-ink">CPP Abuja Operations</h1>
          <p className="text-xs text-muted">Internal Office Operations Prototype</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="demo-role" className="mb-1.5 block text-xs font-medium text-ink">
            Select Demo Role
          </label>
          <select
            id="demo-role"
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value as Role)}
            className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            {ALL_ROLES.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-lg bg-primary-light/60 p-3 text-xs text-ink">
          <p className="flex items-center gap-1.5 font-medium text-primary">
            <Shield className="h-3.5 w-3.5" />
            Demo Mode
          </p>
          <p className="mt-1 text-muted">
            No password required. You can also switch roles anytime from the top bar.
          </p>
        </div>

        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
        >
          <span>Sign In as {selectedRole}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
