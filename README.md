# CPP Abuja Office Operations System (Frontend Prototype)

A clickable, frontend-only prototype for the **CPP Abuja Office Operations System** using realistic Nigerian/Abuja mock data stored in memory.

## How to Install & Run

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Use the **Demo Role** selector in the top bar (or `/login`) to preview each role's menu and dashboard.

## Folder Structure

```text
src/
├── components/ui/       # Reusable UI primitives (DataTable, StatusBadge, Modal, etc.)
├── data/                # Realistic Abuja/Nigerian mock data
├── features/            # Feature modules (auth, dashboard, transport, inventory, leave, requests, notifications, reports, admin)
├── layouts/             # AppLayout (banner, sidebar, top bar) and AuthLayout
├── lib/                 # In-memory AppStateContext, formatters, utilities
└── types/               # TypeScript interfaces & role/status types
```

## List of Pages

- `/login` — Mock Sign-In (select demo role)
- `/` — Role-based Dashboard (Management, Admin, Driver, Staff)
- `/transport/trips` — Trips List
- `/transport/trips/new` — 3-Step New Trip Wizard (with conflict warnings)
- `/transport/trips/:id` — Trip Detail (leg timeline & activity log)
- `/transport/schedule` — Transport Schedule (by-driver / by-vehicle)
- `/transport/drivers` — Drivers Register
- `/transport/vehicles` — Vehicles Register
- `/transport/my-assignments` — Driver Mobile View (Acknowledge, Start, Complete)
- `/inventory/items` — Inventory Items List (CPP & Aurum Tennis Foundation)
- `/inventory/items/:id` — Item Detail & Stock Movement History
- `/inventory/meters` — Electricity Prepaid Meters (readings, top-ups, chart)
- `/leave/my-leave` — My Leave & Balances
- `/leave/apply` — Apply for Leave
- `/leave/calendar` — Team Leave Calendar
- `/leave/approvals` — Leave Approvals Inbox
- `/requests` — Office Requests List
- `/requests/new` — New Request Form
- `/requests/:id` — Request Detail & Approval Chain
- `/notifications` — Notification Centre
- `/reports` — Operations Reports & Mock Exports
- `/admin/users` — Users & Roles Management
- `/admin/settings` — System Settings
