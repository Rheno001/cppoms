import React, { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Calendar,
  Car,
  CheckSquare,
  ClipboardList,
  FileBarChart,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ALL_ROLES, type Role } from '../types';
import { useAppState } from '../lib/context/AppStateContext';
import { cn } from '../lib/utils';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    to: '/',
    icon: <LayoutDashboard className="h-4 w-4" />,
    roles: ALL_ROLES,
  },
  {
    label: 'My Assignments',
    to: '/transport/my-assignments',
    icon: <Car className="h-4 w-4" />,
    roles: ['Driver', 'Super Admin (IT)'],
  },
  {
    label: 'Trips',
    to: '/transport/trips',
    icon: <Car className="h-4 w-4" />,
    roles: ['Super Admin (IT)', 'Executive Office', 'Admin/Facilities', 'Unit Manager'],
  },
  {
    label: 'Schedule',
    to: '/transport/schedule',
    icon: <Calendar className="h-4 w-4" />,
    roles: ['Super Admin (IT)', 'Executive Office', 'Admin/Facilities', 'Unit Manager'],
  },
  {
    label: 'Drivers',
    to: '/transport/drivers',
    icon: <UserCheck className="h-4 w-4" />,
    roles: ['Super Admin (IT)', 'Admin/Facilities'],
  },
  {
    label: 'Vehicles',
    to: '/transport/vehicles',
    icon: <Car className="h-4 w-4" />,
    roles: ['Super Admin (IT)', 'Admin/Facilities'],
  },
  {
    label: 'Inventory',
    to: '/inventory/items',
    icon: <Package className="h-4 w-4" />,
    roles: ['Super Admin (IT)', 'Admin/Facilities', 'Unit Manager', 'Executive Office'],
  },
  {
    label: 'Electricity Meters',
    to: '/inventory/meters',
    icon: <Gauge className="h-4 w-4" />,
    roles: ['Super Admin (IT)', 'Admin/Facilities', 'Unit Manager', 'Executive Office'],
  },
  {
    label: 'My Leave',
    to: '/leave/my-leave',
    icon: <Calendar className="h-4 w-4" />,
    roles: ALL_ROLES,
  },
  {
    label: 'Leave Calendar',
    to: '/leave/calendar',
    icon: <Calendar className="h-4 w-4" />,
    roles: ALL_ROLES,
  },
  {
    label: 'Leave Approvals',
    to: '/leave/approvals',
    icon: <CheckSquare className="h-4 w-4" />,
    roles: ['Line Manager', 'HR', 'Super Admin (IT)', 'Unit Manager'],
  },
  {
    label: 'Requests',
    to: '/requests',
    icon: <ClipboardList className="h-4 w-4" />,
    roles: ALL_ROLES,
  },
  {
    label: 'Reports',
    to: '/reports',
    icon: <FileBarChart className="h-4 w-4" />,
    roles: ['Super Admin (IT)', 'Executive Office', 'Admin/Facilities', 'Unit Manager', 'HR'],
  },
  {
    label: 'Users & Roles',
    to: '/admin/users',
    icon: <Users className="h-4 w-4" />,
    roles: ['Super Admin (IT)', 'HR'],
  },
  {
    label: 'Settings',
    to: '/admin/settings',
    icon: <Settings className="h-4 w-4" />,
    roles: ['Super Admin (IT)', 'HR', 'Admin/Facilities'],
  },
];

function getPageTitle(pathname: string): string {
  if (pathname === '/') return 'Dashboard';
  const match = NAV_ITEMS.find((item) => item.to !== '/' && pathname.startsWith(item.to));
  if (match) return match.label;
  if (pathname.startsWith('/notifications')) return 'Notifications';
  if (pathname.startsWith('/leave/apply')) return 'Apply for Leave';
  return 'CPP Abuja Operations';
}

export function AppLayout() {
  const { currentRole, setCurrentRole, currentUser, notifications, logout } = useAppState();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(currentRole));
  const pageTitle = getPageTitle(location.pathname);

  return (
    <div className="min-h-screen bg-background text-ink">
      {/* Fixed Prototype Banner */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-8 items-center justify-center bg-ink px-4 text-xs font-medium text-white">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-primary" />
          Prototype: sample data — changes are stored in memory only
        </span>
      </div>

      <div className="flex pt-8">
        {/* Mobile Sidebar Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={cn(
            'fixed bottom-0 left-0 top-8 z-30 flex w-64 flex-col border-r border-border bg-surface transition-transform duration-200 lg:static lg:translate-x-0',
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          {/* Logo Placeholder */}
          <div className="flex h-16 items-center justify-between border-b border-border px-5">
            <Link to="/" className="flex items-center gap-2.5" onClick={() => setSidebarOpen(false)}>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-white">
                CPP
              </div>
              <div>
                <p className="text-sm font-bold leading-tight text-ink">CPP Abuja</p>
                <p className="text-[11px] text-muted">Office Operations</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-md p-1 text-muted hover:bg-gray-100 lg:hidden"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {visibleNav.map((item) => {
              const active =
                item.to === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-primary-light text-primary'
                      : 'text-muted hover:bg-gray-100 hover:text-ink'
                  )}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Sidebar Footer */}
          <div className="border-t border-border p-3">
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-gray-100 hover:text-ink"
            >
              <LogOut className="h-4 w-4" />
              <span>Switch / Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="sticky top-8 z-20 flex h-16 items-center justify-between gap-4 border-b border-border bg-surface px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg p-2 text-muted hover:bg-gray-100 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <h1 className="truncate text-lg font-semibold text-ink">{pageTitle}</h1>
            </div>

            <div className="flex items-center gap-3">
              {/* Demo Role Switcher */}
              <div className="flex items-center gap-2">
                <label htmlFor="role-switcher" className="hidden text-xs font-medium text-muted sm:inline">
                  Demo Role:
                </label>
                <select
                  id="role-switcher"
                  value={currentRole}
                  onChange={(e) => {
                    setCurrentRole(e.target.value as Role);
                    navigate('/');
                  }}
                  className="rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-medium text-ink outline-none focus:border-primary"
                >
                  {ALL_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>

              {/* Notification Bell */}
              <Link
                to="/notifications"
                className="relative rounded-lg p-2 text-muted hover:bg-gray-100 hover:text-ink"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>

              {/* User Pill */}
              <div className="hidden items-center gap-2 border-l border-border pl-3 sm:flex">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-light text-xs font-semibold text-primary">
                  {currentUser.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')}
                </div>
                <div className="text-left">
                  <p className="text-xs font-semibold text-ink leading-none">{currentUser.name}</p>
                  <p className="mt-0.5 text-[11px] text-muted leading-none">{currentRole}</p>
                </div>
              </div>
            </div>
          </header>

          {/* Page Body */}
          <main className="flex-1 p-4 sm:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
