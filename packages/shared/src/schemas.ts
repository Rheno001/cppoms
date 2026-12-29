import { z } from 'zod';

export const roleSchema = z.enum([
  'Super Admin (IT)',
  'Executive Office',
  'Admin/Facilities',
  'Driver',
  'Unit Manager',
  'Line Manager',
  'HR',
  'Staff',
]);

export const businessUnitSchema = z.enum(['CPP', 'Aurum Tennis Foundation']);
export const userUnitSchema = z.enum(['CPP', 'Aurum Tennis Foundation', 'Shared Services']);

// Auth
export const loginSchema = z
  .object({
    email: z.string().email().optional(),
    password: z.string().min(6).optional(),
    role: roleSchema.optional(),
    userId: z.string().min(1).optional(),
  })
  .refine((data) => Boolean((data.email && data.password) || data.role || data.userId), {
    message: 'Provide email & password (or role/userId in demo mode) to sign in',
  });

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(10),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(8),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8),
});

export const inboundReplyWebhookSchema = z.object({
  from: z.string().min(3),
  to: z.string().min(3),
  subject: z.string().optional(),
  text: z.string().min(1),
});

// Users
export const createUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(5),
  role: roleSchema,
  department: z.string().min(2),
  unit: userUnitSchema,
  lineManagerId: z.string().optional(),
  status: z.enum(['Active', 'Inactive']).default('Active'),
});

export const updateUserSchema = createUserSchema.partial();

// Transport
export const createDriverSchema = z.object({
  userId: z.string().optional(),
  name: z.string().min(2),
  phone: z.string().min(5),
  licenceNumber: z.string().min(3),
  licenceExpiry: z.string().min(8),
  defaultVehicleId: z.string().optional(),
  status: z.enum(['Available', 'On Trip', 'On Leave']).default('Available'),
});

export const updateDriverSchema = createDriverSchema.partial();

export const createVehicleSchema = z.object({
  plateNumber: z.string().min(3),
  makeModel: z.string().min(2),
  type: z.enum(['SUV', 'Sedan', 'Bus', 'Pickup']),
  insuranceExpiry: z.string().min(8),
  status: z.enum(['Available', 'Booked', 'In Maintenance']).default('Available'),
});

export const updateVehicleSchema = createVehicleSchema.partial();

export const tripLegInputSchema = z.object({
  pickup: z.string().min(2),
  dropoff: z.string().min(2),
  dateTime: z.string().min(8),
  driverId: z.string().min(1),
  vehicleId: z.string().min(1),
});

export const createTripSchema = z.object({
  travellerName: z.string().min(2),
  travellerTitle: z.string().min(2),
  flightNumber: z.string().optional(),
  purpose: z.string().min(3),
  legs: z.array(tripLegInputSchema).min(1),
});

export const updateTripStatusSchema = z.object({
  status: z.enum(['Scheduled', 'In Progress', 'Completed', 'Cancelled']),
});

export const updateLegStatusSchema = z.object({
  status: z.enum(['Pending', 'Acknowledged', 'In Progress', 'Completed']),
});

// Inventory & Meters
export const createInventoryItemSchema = z.object({
  name: z.string().min(2),
  sku: z.string().min(2),
  businessUnit: businessUnitSchema,
  category: z.string().min(2),
  quantity: z.number().min(0),
  unit: z.string().min(1),
  reorderLevel: z.number().min(0),
  maxLevel: z.number().min(1),
});

export const updateInventoryItemSchema = createInventoryItemSchema.partial();

export const createStockMovementSchema = z.object({
  type: z.enum(['Purchase', 'Usage', 'Loss', 'Adjustment']),
  quantity: z.number().positive(),
  note: z.string().optional(),
});

export const createMeterReadingSchema = z.object({
  units: z.number().min(0),
  date: z.string().optional(),
});

export const createMeterTopUpSchema = z.object({
  amountNaira: z.number().positive(),
  unitsAdded: z.number().positive(),
  token: z.string().optional(),
  date: z.string().optional(),
});

// Leave
export const applyLeaveSchema = z.object({
  type: z.enum(['Annual Leave', 'Sick Leave', 'Compassionate Leave', 'Study Leave']),
  startDate: z.string().min(8),
  endDate: z.string().min(8),
  workingDays: z.number().int().positive().optional(),
  reason: z.string().min(3),
});

export const approvalDecisionSchema = z.object({
  decision: z.enum(['Approved', 'Rejected']),
  comment: z.string().optional(),
});

// Office Requests
export const createOfficeRequestSchema = z.object({
  type: z.enum(['Travel', 'Purchase', 'Maintenance']),
  title: z.string().min(3),
  description: z.string().min(3),
  amountNaira: z.number().nonnegative().optional(),
  dueDate: z.string().min(8).optional(),
});

// Settings
export const updateSettingsSchema = z.object({
  notificationChannels: z
    .object({
      emailEnabled: z.boolean(),
      whatsappEnabled: z.boolean(),
    })
    .optional(),
  defaultLowStockThresholdPct: z.number().min(1).max(100).optional(),
  leaveTypes: z
    .array(
      z.object({
        name: z.enum(['Annual Leave', 'Sick Leave', 'Compassionate Leave', 'Study Leave']),
        defaultDays: z.number().int().positive(),
      })
    )
    .optional(),
  publicHolidays: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(2),
        date: z.string().min(8),
      })
    )
    .optional(),
});

export const addHolidaySchema = z.object({
  name: z.string().min(2),
  date: z.string().min(8),
});
