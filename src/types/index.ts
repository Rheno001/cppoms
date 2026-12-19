export type Role =
  | 'Super Admin (IT)'
  | 'Executive Office'
  | 'Admin/Facilities'
  | 'Driver'
  | 'Unit Manager'
  | 'Line Manager'
  | 'HR'
  | 'Staff';

export const ALL_ROLES: Role[] = [
  'Super Admin (IT)',
  'Executive Office',
  'Admin/Facilities',
  'Driver',
  'Unit Manager',
  'Line Manager',
  'HR',
  'Staff',
];

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  department: string;
  unit: 'CPP' | 'Aurum Tennis Foundation' | 'Shared Services';
  lineManagerId?: string;
  status: 'Active' | 'Inactive';
}

// Transport
export type DriverStatus = 'Available' | 'On Trip' | 'On Leave';
export interface Driver {
  id: string;
  userId?: string;
  name: string;
  phone: string;
  licenceNumber: string;
  licenceExpiry: string;
  defaultVehicleId?: string;
  status: DriverStatus;
}

export type VehicleStatus = 'Available' | 'Booked' | 'In Maintenance';
export interface Vehicle {
  id: string;
  plateNumber: string;
  makeModel: string;
  type: 'SUV' | 'Sedan' | 'Bus' | 'Pickup';
  insuranceExpiry: string;
  status: VehicleStatus;
}

export type TripStatus = 'Scheduled' | 'In Progress' | 'Completed' | 'Cancelled';
export type LegStatus = 'Pending' | 'Acknowledged' | 'In Progress' | 'Completed';

export interface TripLeg {
  id: string;
  tripId: string;
  pickup: string;
  dropoff: string;
  dateTime: string;
  driverId: string;
  vehicleId: string;
  status: LegStatus;
}

export interface ActivityEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
}

export interface Trip {
  id: string;
  reference: string;
  travellerName: string;
  travellerTitle: string;
  flightNumber?: string;
  purpose: string;
  status: TripStatus;
  legs: TripLeg[];
  activityLog: ActivityEntry[];
}

// Inventory & Utilities
export type BusinessUnit = 'CPP' | 'Aurum Tennis Foundation';

export interface InventoryItem {
  id: string;
  name: string;
  sku: string;
  businessUnit: BusinessUnit;
  category: string;
  quantity: number;
  unit: string;
  reorderLevel: number;
  maxLevel: number;
}

export type MovementType = 'Purchase' | 'Usage' | 'Loss' | 'Adjustment';

export interface StockMovement {
  id: string;
  itemId: string;
  type: MovementType;
  quantity: number;
  date: string;
  recordedBy: string;
  note: string;
}

export interface MeterReading {
  id: string;
  date: string;
  units: number;
  recordedBy: string;
}

export interface MeterTopUp {
  id: string;
  date: string;
  amountNaira: number;
  unitsAdded: number;
  token: string;
  recordedBy: string;
}

export interface ElectricityMeter {
  id: string;
  name: string;
  meterNumber: string;
  location: string;
  unitsRemaining: number;
  avgDailyUse: number;
  lastTopUpDate: string;
  lastTopUpAmountNaira: number;
  readings: MeterReading[];
  topUps: MeterTopUp[];
}

// Leave & Requests
export type LeaveType = 'Annual Leave' | 'Sick Leave' | 'Compassionate Leave' | 'Study Leave';
export type LeaveStatus = 'Pending Line Manager' | 'Pending HR' | 'Approved' | 'Rejected';

export interface LeaveBalance {
  userId: string;
  leaveType: LeaveType;
  entitlement: number;
  used: number;
  remaining: number;
}

export interface ApprovalStep {
  role: string;
  approverName: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  comment?: string;
  actedAt?: string;
}

export interface LeaveRequest {
  id: string;
  userId: string;
  userName: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  workingDays: number;
  reason: string;
  status: LeaveStatus;
  approvals: ApprovalStep[];
}

export type RequestType = 'Travel' | 'Purchase' | 'Maintenance';
export type RequestStatus = 'Pending Line Manager' | 'Pending Admin/Finance' | 'Approved' | 'Rejected';

export interface OfficeRequest {
  id: string;
  reference: string;
  type: RequestType;
  title: string;
  description: string;
  amountNaira?: number;
  requesterId: string;
  requesterName: string;
  createdAt: string;
  dueDate: string;
  isOverdue: boolean;
  status: RequestStatus;
  approvalChain: ApprovalStep[];
}

// Notifications & Settings
export type NotificationChannel = 'Email' | 'WhatsApp';

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  channel: NotificationChannel;
  createdAt: string;
  read: boolean;
  link?: string;
}

export interface SystemSettings {
  notificationChannels: {
    emailEnabled: boolean;
    whatsappEnabled: boolean;
  };
  defaultLowStockThresholdPct: number;
  leaveTypes: { name: LeaveType; defaultDays: number }[];
  publicHolidays: { id: string; name: string; date: string }[];
}
