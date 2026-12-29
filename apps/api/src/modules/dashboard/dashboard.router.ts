import { Router } from 'express';
import { query } from '../../db/database.js';

export const dashboardRouter = Router();

dashboardRouter.get('/', async (req, res) => {
  const [
    activeTripsRes,
    availableDriversRes,
    availableVehiclesRes,
    lowStockRes,
    pendingLeaveRes,
    pendingRequestsRes,
    overdueRequestsRes,
    unreadNotifsRes,
    metersLowRes,
  ] = await Promise.all([
    query<{ count: string }>(
      "SELECT COUNT(*) AS count FROM trips WHERE status IN ('Scheduled', 'In Progress')"
    ),
    query<{ count: string }>("SELECT COUNT(*) AS count FROM drivers WHERE status = 'Available'"),
    query<{ count: string }>("SELECT COUNT(*) AS count FROM vehicles WHERE status = 'Available'"),
    query<{ count: string }>(
      'SELECT COUNT(*) AS count FROM inventory_items WHERE quantity <= reorder_level'
    ),
    query<{ count: string }>(
      "SELECT COUNT(*) AS count FROM leave_requests WHERE status IN ('Pending Line Manager', 'Pending HR')"
    ),
    query<{ count: string }>(
      "SELECT COUNT(*) AS count FROM office_requests WHERE status IN ('Pending Line Manager', 'Pending Admin/Finance')"
    ),
    query<{ count: string }>(
      'SELECT COUNT(*) AS count FROM office_requests WHERE is_overdue = TRUE'
    ),
    query<{ count: string }>('SELECT COUNT(*) AS count FROM notifications WHERE read = FALSE'),
    query<{ count: string }>(
      'SELECT COUNT(*) AS count FROM electricity_meters WHERE units_remaining < 150'
    ),
  ]);

  res.json({
    role: req.currentUser.role,
    user: req.currentUser,
    kpis: {
      activeTrips: Number(activeTripsRes.rows[0].count),
      availableDrivers: Number(availableDriversRes.rows[0].count),
      availableVehicles: Number(availableVehiclesRes.rows[0].count),
      lowStockItems: Number(lowStockRes.rows[0].count),
      pendingLeaveApprovals: Number(pendingLeaveRes.rows[0].count),
      pendingOfficeRequests: Number(pendingRequestsRes.rows[0].count),
      overdueRequests: Number(overdueRequestsRes.rows[0].count),
      unreadNotifications: Number(unreadNotifsRes.rows[0].count),
      metersLow: Number(metersLowRes.rows[0].count),
    },
  });
});
