import bcrypt from 'bcryptjs';
import type {
  Driver,
  ElectricityMeter,
  InventoryItem,
  LeaveBalance,
  LeaveRequest,
  NotificationItem,
  OfficeRequest,
  StockMovement,
  SystemSettings,
  Trip,
  User,
  Vehicle,
} from '@cppoms/shared';
import { query, withTransaction } from './database.js';

const seedUsers: User[] = [
  {
    id: 'usr-1',
    name: 'Chidi Nwosu',
    email: 'chidi.nwosu@cpp-abuja.ng',
    phone: '+234 803 412 8890',
    role: 'Super Admin (IT)',
    department: 'Information Technology',
    unit: 'Shared Services',
    status: 'Active',
  },
  {
    id: 'usr-2',
    name: 'Amina Bello',
    email: 'amina.bello@cpp-abuja.ng',
    phone: '+234 809 221 4501',
    role: 'Executive Office',
    department: 'Executive Office',
    unit: 'CPP',
    status: 'Active',
  },
  {
    id: 'usr-3',
    name: 'Tunde Adeyemi',
    email: 'tunde.adeyemi@cpp-abuja.ng',
    phone: '+234 802 774 3312',
    role: 'Admin/Facilities',
    department: 'Administration & Facilities',
    unit: 'Shared Services',
    status: 'Active',
  },
  {
    id: 'usr-4',
    name: 'Musa Ibrahim',
    email: 'musa.ibrahim@cpp-abuja.ng',
    phone: '+234 805 619 2044',
    role: 'Driver',
    department: 'Transport & Logistics',
    unit: 'Shared Services',
    status: 'Active',
  },
  {
    id: 'usr-5',
    name: 'Ngozi Okafor',
    email: 'ngozi.okafor@aurumtennis.ng',
    phone: '+234 806 330 1187',
    role: 'Unit Manager',
    department: 'Foundation Operations',
    unit: 'Aurum Tennis Foundation',
    status: 'Active',
  },
  {
    id: 'usr-6',
    name: 'Sadiq Abdullahi',
    email: 'sadiq.abdullahi@cpp-abuja.ng',
    phone: '+234 807 901 5523',
    role: 'Line Manager',
    department: 'Operations',
    unit: 'CPP',
    status: 'Active',
  },
  {
    id: 'usr-7',
    name: 'Funke Akindele',
    email: 'funke.akindele@cpp-abuja.ng',
    phone: '+234 803 884 7765',
    role: 'HR',
    department: 'Human Resources',
    unit: 'Shared Services',
    status: 'Active',
  },
  {
    id: 'usr-8',
    name: 'Kelechi Eze',
    email: 'kelechi.eze@cpp-abuja.ng',
    phone: '+234 812 450 9931',
    role: 'Staff',
    department: 'Operations',
    unit: 'CPP',
    lineManagerId: 'usr-6',
    status: 'Active',
  },
];

const seedSettings: SystemSettings = {
  notificationChannels: {
    emailEnabled: true,
    whatsappEnabled: true,
  },
  defaultLowStockThresholdPct: 25,
  leaveTypes: [
    { name: 'Annual Leave', defaultDays: 20 },
    { name: 'Sick Leave', defaultDays: 10 },
    { name: 'Compassionate Leave', defaultDays: 5 },
    { name: 'Study Leave', defaultDays: 5 },
  ],
  publicHolidays: [
    { id: 'hol-1', name: 'New Year’s Day', date: '2026-01-01' },
    { id: 'hol-2', name: 'Workers’ Day', date: '2026-05-01' },
    { id: 'hol-3', name: 'Democracy Day', date: '2026-06-12' },
    { id: 'hol-4', name: 'Independence Day', date: '2026-10-01' },
    { id: 'hol-5', name: 'Christmas Day', date: '2026-12-25' },
  ],
};

const seedVehicles: Vehicle[] = [
  {
    id: 'veh-1',
    plateNumber: 'ABJ-412-CPP',
    makeModel: 'Toyota Land Cruiser Prado',
    type: 'SUV',
    insuranceExpiry: '2027-03-15',
    status: 'Available',
  },
  {
    id: 'veh-2',
    plateNumber: 'ABJ-108-CPP',
    makeModel: 'Toyota Camry 2024',
    type: 'Sedan',
    insuranceExpiry: '2027-01-05',
    status: 'Booked',
  },
  {
    id: 'veh-3',
    plateNumber: 'ABJ-775-AUR',
    makeModel: 'Toyota Hiace Bus',
    type: 'Bus',
    insuranceExpiry: '2026-12-28',
    status: 'In Maintenance',
  },
  {
    id: 'veh-4',
    plateNumber: 'ABJ-229-CPP',
    makeModel: 'Toyota Hilux',
    type: 'Pickup',
    insuranceExpiry: '2027-06-20',
    status: 'Available',
  },
];

const seedDrivers: Driver[] = [
  {
    id: 'drv-1',
    userId: 'usr-4',
    name: 'Musa Ibrahim',
    phone: '+234 805 619 2044',
    licenceNumber: 'ABJ-992817',
    licenceExpiry: '2027-08-10',
    defaultVehicleId: 'veh-1',
    status: 'Available',
  },
  {
    id: 'drv-2',
    name: 'Yakubu Danjuma',
    phone: '+234 803 554 1902',
    licenceNumber: 'ABJ-441209',
    licenceExpiry: '2027-01-02',
    defaultVehicleId: 'veh-2',
    status: 'On Trip',
  },
  {
    id: 'drv-3',
    name: 'Emeka Obi',
    phone: '+234 809 112 6780',
    licenceNumber: 'ABJ-663015',
    licenceExpiry: '2027-05-19',
    defaultVehicleId: 'veh-4',
    status: 'On Leave',
  },
];

const seedTrips: Trip[] = [
  {
    id: 'trp-1',
    reference: 'TRP-2026-041',
    travellerName: 'Alhaji Bello Usman',
    travellerTitle: 'Group CEO',
    flightNumber: 'BA 083',
    purpose: 'Lagos-Abuja Executive Summit & Ministry Briefing',
    status: 'In Progress',
    legs: [
      {
        id: 'leg-1',
        tripId: 'trp-1',
        pickup: 'Maitama Residence, Abuja',
        dropoff: 'Nnamdi Azikiwe International Airport',
        dateTime: '2026-12-19T08:30',
        driverId: 'drv-1',
        vehicleId: 'veh-1',
        status: 'Completed',
      },
      {
        id: 'leg-2',
        tripId: 'trp-1',
        pickup: 'Nnamdi Azikiwe International Airport',
        dropoff: 'Transcorp Hilton, Maitama',
        dateTime: '2026-12-19T18:00',
        driverId: 'drv-1',
        vehicleId: 'veh-1',
        status: 'Acknowledged',
      },
    ],
    activityLog: [
      { id: 'act-1', timestamp: '2026-12-18T14:20', actor: 'Amina Bello', action: 'Created trip TRP-2026-041' },
      { id: 'act-2', timestamp: '2026-12-19T08:35', actor: 'Musa Ibrahim', action: 'Completed Leg 1 (Maitama → Airport)' },
      { id: 'act-3', timestamp: '2026-12-19T12:10', actor: 'Musa Ibrahim', action: 'Acknowledged Leg 2 (Airport → Transcorp Hilton)' },
    ],
  },
  {
    id: 'trp-2',
    reference: 'TRP-2026-042',
    travellerName: 'Ngozi Okafor',
    travellerTitle: 'Unit Manager, Aurum Tennis Foundation',
    purpose: 'National Stadium Tennis Court Inspection',
    status: 'Scheduled',
    legs: [
      {
        id: 'leg-3',
        tripId: 'trp-2',
        pickup: 'CPP Office, Wuse II',
        dropoff: 'Moshood Abiola National Stadium',
        dateTime: '2026-12-20T09:00',
        driverId: 'drv-2',
        vehicleId: 'veh-2',
        status: 'Pending',
      },
      {
        id: 'leg-4',
        tripId: 'trp-2',
        pickup: 'Moshood Abiola National Stadium',
        dropoff: 'CPP Office, Wuse II',
        dateTime: '2026-12-20T13:30',
        driverId: 'drv-2',
        vehicleId: 'veh-2',
        status: 'Pending',
      },
    ],
    activityLog: [
      { id: 'act-4', timestamp: '2026-12-19T09:15', actor: 'Tunde Adeyemi', action: 'Created trip TRP-2026-042' },
    ],
  },
];

const seedInventoryItems: InventoryItem[] = [
  {
    id: 'inv-1',
    name: 'A4 Printing Paper (80gsm)',
    sku: 'CPP-OFF-001',
    businessUnit: 'CPP',
    category: 'Stationery',
    quantity: 12,
    unit: 'Reams',
    reorderLevel: 15,
    maxLevel: 60,
  },
  {
    id: 'inv-2',
    name: 'HP 89A LaserJet Toner',
    sku: 'CPP-IT-004',
    businessUnit: 'CPP',
    category: 'IT Consumables',
    quantity: 0,
    unit: 'Cartridges',
    reorderLevel: 3,
    maxLevel: 12,
  },
  {
    id: 'inv-3',
    name: 'Diesel Fuel Reserve (Generator)',
    sku: 'CPP-FAC-010',
    businessUnit: 'CPP',
    category: 'Utilities',
    quantity: 850,
    unit: 'Litres',
    reorderLevel: 400,
    maxLevel: 2000,
  },
  {
    id: 'inv-4',
    name: 'Wilson US Open Tennis Balls (Case of 24 Cans)',
    sku: 'AUR-EQP-001',
    businessUnit: 'Aurum Tennis Foundation',
    category: 'Court Equipment',
    quantity: 6,
    unit: 'Cases',
    reorderLevel: 8,
    maxLevel: 30,
  },
  {
    id: 'inv-5',
    name: 'Junior Training Rackets (25-inch)',
    sku: 'AUR-EQP-007',
    businessUnit: 'Aurum Tennis Foundation',
    category: 'Court Equipment',
    quantity: 28,
    unit: 'Rackets',
    reorderLevel: 10,
    maxLevel: 40,
  },
  {
    id: 'inv-6',
    name: 'Electrolyte Hydration Packs',
    sku: 'AUR-MED-003',
    businessUnit: 'Aurum Tennis Foundation',
    category: 'Player Welfare',
    quantity: 18,
    unit: 'Boxes',
    reorderLevel: 10,
    maxLevel: 50,
  },
];

const seedStockMovements: StockMovement[] = [
  {
    id: 'mov-1',
    itemId: 'inv-1',
    type: 'Purchase',
    quantity: 30,
    date: '2026-12-01',
    recordedBy: 'Tunde Adeyemi',
    note: 'Monthly stationery restock from Wuse Market',
  },
  {
    id: 'mov-2',
    itemId: 'inv-1',
    type: 'Usage',
    quantity: 18,
    date: '2026-12-15',
    recordedBy: 'Tunde Adeyemi',
    note: 'Board pack printing & HR onboarding',
  },
  {
    id: 'mov-3',
    itemId: 'inv-4',
    type: 'Usage',
    quantity: 4,
    date: '2026-12-14',
    recordedBy: 'Ngozi Okafor',
    note: 'Aurum Junior Clinic — Maitama Courts',
  },
];

const seedMeters: ElectricityMeter[] = [
  {
    id: 'mtr-1',
    name: 'CPP Main Office (Wuse II)',
    meterNumber: '45029183741',
    location: 'Aminu Kano Crescent, Wuse II',
    unitsRemaining: 412.5,
    avgDailyUse: 68.0,
    lastTopUpDate: '2026-12-10',
    lastTopUpAmountNaira: 150000,
    readings: [
      { id: 'rd-1', date: '2026-12-15', units: 684.5, recordedBy: 'Tunde Adeyemi' },
      { id: 'rd-2', date: '2026-12-17', units: 548.5, recordedBy: 'Tunde Adeyemi' },
      { id: 'rd-3', date: '2026-12-19', units: 412.5, recordedBy: 'Tunde Adeyemi' },
    ],
    topUps: [
      {
        id: 'top-1',
        date: '2026-12-10',
        amountNaira: 150000,
        unitsAdded: 665.0,
        token: '4819-2039-8812-4410-9921',
        recordedBy: 'Tunde Adeyemi',
      },
    ],
  },
  {
    id: 'mtr-2',
    name: 'Aurum Tennis Courts Floodlights',
    meterNumber: '45029188912',
    location: 'Maitama Recreational Park',
    unitsRemaining: 95.0,
    avgDailyUse: 32.0,
    lastTopUpDate: '2026-12-04',
    lastTopUpAmountNaira: 60000,
    readings: [
      { id: 'rd-4', date: '2026-12-15', units: 223.0, recordedBy: 'Ngozi Okafor' },
      { id: 'rd-5', date: '2026-12-17', units: 159.0, recordedBy: 'Ngozi Okafor' },
      { id: 'rd-6', date: '2026-12-19', units: 95.0, recordedBy: 'Ngozi Okafor' },
    ],
    topUps: [
      {
        id: 'top-2',
        date: '2026-12-04',
        amountNaira: 60000,
        unitsAdded: 266.0,
        token: '9102-4418-3301-7745-1209',
        recordedBy: 'Ngozi Okafor',
      },
    ],
  },
];

const seedLeaveBalances: LeaveBalance[] = [
  { userId: 'usr-8', leaveType: 'Annual Leave', entitlement: 20, used: 6, remaining: 14 },
  { userId: 'usr-8', leaveType: 'Sick Leave', entitlement: 10, used: 1, remaining: 9 },
  { userId: 'usr-8', leaveType: 'Compassionate Leave', entitlement: 5, used: 0, remaining: 5 },
  { userId: 'usr-8', leaveType: 'Study Leave', entitlement: 5, used: 0, remaining: 5 },
];

const seedLeaveRequests: LeaveRequest[] = [
  {
    id: 'lv-1',
    userId: 'usr-8',
    userName: 'Kelechi Eze',
    type: 'Annual Leave',
    startDate: '2026-12-22',
    endDate: '2026-12-24',
    workingDays: 3,
    reason: 'End-of-year family travel to Enugu',
    status: 'Pending Line Manager',
    approvals: [
      { role: 'Line Manager', approverName: 'Sadiq Abdullahi', status: 'Pending' },
      { role: 'HR', approverName: 'Funke Akindele', status: 'Pending' },
    ],
  },
  {
    id: 'lv-2',
    userId: 'usr-5',
    userName: 'Ngozi Okafor',
    type: 'Annual Leave',
    startDate: '2026-12-29',
    endDate: '2026-12-31',
    workingDays: 3,
    reason: 'Year-end break',
    status: 'Pending HR',
    approvals: [
      {
        role: 'Line Manager',
        approverName: 'Amina Bello',
        status: 'Approved',
        comment: 'Approved, handover covered.',
        actedAt: '2026-12-18T11:00',
      },
      { role: 'HR', approverName: 'Funke Akindele', status: 'Pending' },
    ],
  },
  {
    id: 'lv-3',
    userId: 'usr-3',
    userName: 'Tunde Adeyemi',
    type: 'Sick Leave',
    startDate: '2026-12-08',
    endDate: '2026-12-09',
    workingDays: 2,
    reason: 'Medical check-up at Nizamiye Hospital',
    status: 'Approved',
    approvals: [
      { role: 'Line Manager', approverName: 'Chidi Nwosu', status: 'Approved', actedAt: '2026-12-07T16:30' },
      { role: 'HR', approverName: 'Funke Akindele', status: 'Approved', actedAt: '2026-12-07T17:15' },
    ],
  },
];

const seedRequests: OfficeRequest[] = [
  {
    id: 'req-1',
    reference: 'REQ-2026-112',
    type: 'Purchase',
    title: 'Replace 2x HP 89A LaserJet Toners',
    description: 'Urgent replacement for Executive Office and Admin printers.',
    amountNaira: 185000,
    requesterId: 'usr-3',
    requesterName: 'Tunde Adeyemi',
    createdAt: '2026-12-15',
    dueDate: '2026-12-17',
    isOverdue: true,
    status: 'Pending Admin/Finance',
    approvalChain: [
      { role: 'Line Manager', approverName: 'Chidi Nwosu', status: 'Approved', actedAt: '2026-12-15T14:00' },
      { role: 'Admin/Finance', approverName: 'Amina Bello', status: 'Pending' },
    ],
  },
  {
    id: 'req-2',
    reference: 'REQ-2026-115',
    type: 'Maintenance',
    title: 'Service 100kVA Perkins Generator',
    description: 'Scheduled 250-hour preventive maintenance and oil filter change.',
    amountNaira: 240000,
    requesterId: 'usr-3',
    requesterName: 'Tunde Adeyemi',
    createdAt: '2026-12-18',
    dueDate: '2026-12-22',
    isOverdue: false,
    status: 'Pending Line Manager',
    approvalChain: [
      { role: 'Line Manager', approverName: 'Sadiq Abdullahi', status: 'Pending' },
      { role: 'Admin/Finance', approverName: 'Amina Bello', status: 'Pending' },
    ],
  },
  {
    id: 'req-3',
    reference: 'REQ-2026-109',
    type: 'Travel',
    title: 'Lagos Flight & Hotel for Aurum Coach',
    description: 'Return flight Abuja–Lagos for junior tennis clinic.',
    amountNaira: 320000,
    requesterId: 'usr-5',
    requesterName: 'Ngozi Okafor',
    createdAt: '2026-12-10',
    dueDate: '2026-12-14',
    isOverdue: false,
    status: 'Approved',
    approvalChain: [
      { role: 'Line Manager', approverName: 'Amina Bello', status: 'Approved', actedAt: '2026-12-11T09:30' },
      { role: 'Admin/Finance', approverName: 'Tunde Adeyemi', status: 'Approved', actedAt: '2026-12-11T15:45' },
    ],
  },
];

const seedNotifications: NotificationItem[] = [
  {
    id: 'not-1',
    title: 'Out of Stock Alert: HP 89A LaserJet Toner',
    message: 'CPP IT Consumables stock has reached 0 Cartridges. Reorder level is 3.',
    channel: 'Email',
    createdAt: '2026-12-19T09:30',
    read: false,
    link: '/inventory/items/inv-2',
  },
  {
    id: 'not-2',
    title: 'Electricity Meter Low: Aurum Tennis Courts',
    message: '95.0 kWh remaining (~3 days left). Please schedule a top-up.',
    channel: 'WhatsApp',
    createdAt: '2026-12-19T08:15',
    read: false,
    link: '/inventory/meters',
  },
  {
    id: 'not-3',
    title: 'Overdue Request: REQ-2026-112',
    message: 'Purchase request for HP 89A Toners is past its due date (17 Dec 2026).',
    channel: 'Email',
    createdAt: '2026-12-18T17:00',
    read: false,
    link: '/requests/req-1',
  },
  {
    id: 'not-4',
    title: 'Trip TRP-2026-041 Leg 2 Acknowledged',
    message: 'Driver Musa Ibrahim acknowledged the 18:00 Airport → Transcorp Hilton leg.',
    channel: 'WhatsApp',
    createdAt: '2026-12-19T12:10',
    read: true,
    link: '/transport/trips/trp-1',
  },
];

export async function seedIfEmpty(): Promise<void> {
  const defaultPasswordHash = await bcrypt.hash('Password123!', 10);
  const countRes = await query<{ count: string }>('SELECT COUNT(*) AS count FROM users');
  if (Number(countRes.rows[0]?.count ?? 0) > 0) {
    // Backfill password hashes for users created prior to 002_auth_and_email.sql
    await query("UPDATE users SET password_hash = $1 WHERE password_hash = ''", [
      defaultPasswordHash,
    ]);
    return;
  }

  await withTransaction(async (client) => {
    for (const u of seedUsers) {
      await client.query(
        `INSERT INTO users (id, name, email, phone, role, department, unit, line_manager_id, status, password_hash)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          u.id,
          u.name,
          u.email,
          u.phone,
          u.role,
          u.department,
          u.unit,
          u.lineManagerId ?? null,
          u.status,
          defaultPasswordHash,
        ]
      );
    }

    await client.query('INSERT INTO settings (key, value_json) VALUES ($1, $2)', [
      'system',
      JSON.stringify(seedSettings),
    ]);

    for (const v of seedVehicles) {
      await client.query(
        `INSERT INTO vehicles (id, plate_number, make_model, type, insurance_expiry, status)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [v.id, v.plateNumber, v.makeModel, v.type, v.insuranceExpiry, v.status]
      );
    }

    for (const d of seedDrivers) {
      await client.query(
        `INSERT INTO drivers (id, user_id, name, phone, licence_number, licence_expiry, default_vehicle_id, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [d.id, d.userId ?? null, d.name, d.phone, d.licenceNumber, d.licenceExpiry, d.defaultVehicleId ?? null, d.status]
      );
    }

    for (const t of seedTrips) {
      await client.query(
        `INSERT INTO trips (id, reference, traveller_name, traveller_title, flight_number, purpose, status, activity_log_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [t.id, t.reference, t.travellerName, t.travellerTitle, t.flightNumber ?? null, t.purpose, t.status, JSON.stringify(t.activityLog)]
      );
      for (const l of t.legs) {
        await client.query(
          `INSERT INTO trip_legs (id, trip_id, pickup, dropoff, date_time, driver_id, vehicle_id, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [l.id, l.tripId, l.pickup, l.dropoff, l.dateTime, l.driverId, l.vehicleId, l.status]
        );
      }
    }

    for (const item of seedInventoryItems) {
      await client.query(
        `INSERT INTO inventory_items (id, name, sku, business_unit, category, quantity, unit, reorder_level, max_level)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [item.id, item.name, item.sku, item.businessUnit, item.category, item.quantity, item.unit, item.reorderLevel, item.maxLevel]
      );
    }

    for (const m of seedStockMovements) {
      await client.query(
        `INSERT INTO stock_movements (id, item_id, type, quantity, date, recorded_by, note)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [m.id, m.itemId, m.type, m.quantity, m.date, m.recordedBy, m.note]
      );
    }

    for (const m of seedMeters) {
      await client.query(
        `INSERT INTO electricity_meters (id, name, meter_number, location, units_remaining, avg_daily_use, last_top_up_date, last_top_up_amount_naira)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [m.id, m.name, m.meterNumber, m.location, m.unitsRemaining, m.avgDailyUse, m.lastTopUpDate, m.lastTopUpAmountNaira]
      );
      for (const r of m.readings) {
        await client.query(
          `INSERT INTO meter_readings (id, meter_id, date, units, recorded_by)
           VALUES ($1, $2, $3, $4, $5)`,
          [r.id, m.id, r.date, r.units, r.recordedBy]
        );
      }
      for (const top of m.topUps) {
        await client.query(
          `INSERT INTO meter_top_ups (id, meter_id, date, amount_naira, units_added, token, recorded_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [top.id, m.id, top.date, top.amountNaira, top.unitsAdded, top.token, top.recordedBy]
        );
      }
    }

    for (const b of seedLeaveBalances) {
      await client.query(
        `INSERT INTO leave_balances (user_id, leave_type, entitlement, used, remaining)
         VALUES ($1, $2, $3, $4, $5)`,
        [b.userId, b.leaveType, b.entitlement, b.used, b.remaining]
      );
    }

    for (const l of seedLeaveRequests) {
      await client.query(
        `INSERT INTO leave_requests (id, user_id, user_name, type, start_date, end_date, working_days, reason, status, approvals_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [l.id, l.userId, l.userName, l.type, l.startDate, l.endDate, l.workingDays, l.reason, l.status, JSON.stringify(l.approvals)]
      );
    }

    for (const r of seedRequests) {
      await client.query(
        `INSERT INTO office_requests (id, reference, type, title, description, amount_naira, requester_id, requester_name, created_at, due_date, is_overdue, status, approval_chain_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [r.id, r.reference, r.type, r.title, r.description, r.amountNaira ?? null, r.requesterId, r.requesterName, r.createdAt, r.dueDate, r.isOverdue, r.status, JSON.stringify(r.approvalChain)]
      );
    }

    for (const n of seedNotifications) {
      await client.query(
        `INSERT INTO notifications (id, title, message, channel, created_at, read, link)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [n.id, n.title, n.message, n.channel, n.createdAt, n.read, n.link ?? null]
      );
    }
  });
}
