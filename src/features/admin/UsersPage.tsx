import { useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useAppState } from '../../lib/context/AppStateContext';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { FormField } from '../../components/ui/FormField';
import { ALL_ROLES, type Role, type User } from '../../types';
import { generateId } from '../../lib/utils';

export function UsersPage() {
  const { users, setUsers } = useAppState();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('Staff');

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    setUsers((prev) => [
      ...prev,
      {
        id: generateId('usr'),
        name,
        email,
        phone: '+234 803 000 0000',
        role,
        department: 'Operations',
        unit: 'CPP',
        status: 'Active',
      },
    ]);
    toast.success(`User ${name} added`);
    setName('');
    setEmail('');
    setModalOpen(false);
  };

  const columns: Column<User>[] = [
    {
      key: 'name',
      header: 'Staff Member',
      render: (u) => (
        <div>
          <p className="font-medium text-ink">{u.name}</p>
          <p className="text-xs text-muted">{u.email}</p>
        </div>
      ),
    },
    { key: 'role', header: 'Role', render: (u) => <span className="text-ink">{u.role}</span> },
    { key: 'unit', header: 'Unit', render: (u) => <span className="text-muted">{u.unit}</span> },
    { key: 'status', header: 'Status', render: (u) => <StatusBadge status={u.status} /> },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ink">Users & Roles</h2>
          <p className="text-xs text-muted">Manage Abuja staff accounts and permissions</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" />
          Add User
        </button>
      </div>

      <DataTable
        data={users}
        columns={columns}
        keyExtractor={(u) => u.id}
        searchPlaceholder="Search staff..."
        searchFilter={(u, q) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.role.toLowerCase().includes(q)
        }
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Staff User">
        <form onSubmit={handleAddUser} className="space-y-4">
          <FormField label="Full Name" required>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </FormField>
          <FormField label="Email" required>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </FormField>
          <FormField label="Role" required>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none focus:border-primary"
            >
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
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
              Save User
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
