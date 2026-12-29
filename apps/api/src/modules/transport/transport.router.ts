import { Router } from 'express';
import {
  createDriverSchema,
  createTripSchema,
  createVehicleSchema,
  updateDriverSchema,
  updateLegStatusSchema,
  updateTripStatusSchema,
  updateVehicleSchema,
} from '@cppoms/shared';
import type { ActivityEntry, Driver, LegStatus, Trip, TripLeg, TripStatus, Vehicle } from '@cppoms/shared';
import { query, withTransaction } from '../../db/database.js';
import { validateBody } from '../../middleware/validate.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { generateId, generateReference } from '../../utils/helpers.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import { logAction } from '../../middleware/responseHandler.js';
import {
  buildEmailConfirmUrl,
  findUserById,
  findUsersByRoles,
  getFrontendUrl,
  notifyUserWithEmail,
} from '../../services/notifications/dispatcher.js';
import { executeTripLegStatusUpdate } from '../../services/notifications/actions.js';

export const transportRouter = Router();

interface DriverRow {
  id: string;
  user_id: string | null;
  name: string;
  phone: string;
  licence_number: string;
  licence_expiry: string;
  default_vehicle_id: string | null;
  status: Driver['status'];
}

interface VehicleRow {
  id: string;
  plate_number: string;
  make_model: string;
  type: Vehicle['type'];
  insurance_expiry: string;
  status: Vehicle['status'];
}

interface TripRow {
  id: string;
  reference: string;
  traveller_name: string;
  traveller_title: string;
  flight_number: string | null;
  purpose: string;
  status: TripStatus;
  activity_log_json: string;
}

interface LegRow {
  id: string;
  trip_id: string;
  pickup: string;
  dropoff: string;
  date_time: string;
  driver_id: string;
  vehicle_id: string;
  status: LegStatus;
}

function mapDriver(row: DriverRow): Driver {
  return {
    id: row.id,
    ...(row.user_id ? { userId: row.user_id } : {}),
    name: row.name,
    phone: row.phone,
    licenceNumber: row.licence_number,
    licenceExpiry: row.licence_expiry,
    ...(row.default_vehicle_id ? { defaultVehicleId: row.default_vehicle_id } : {}),
    status: row.status,
  };
}

function mapVehicle(row: VehicleRow): Vehicle {
  return {
    id: row.id,
    plateNumber: row.plate_number,
    makeModel: row.make_model,
    type: row.type,
    insuranceExpiry: row.insurance_expiry,
    status: row.status,
  };
}

function mapLeg(row: LegRow): TripLeg {
  return {
    id: row.id,
    tripId: row.trip_id,
    pickup: row.pickup,
    dropoff: row.dropoff,
    dateTime: row.date_time,
    driverId: row.driver_id,
    vehicleId: row.vehicle_id,
    status: row.status,
  };
}

async function hydrateTrips(tripRows: TripRow[]): Promise<Trip[]> {
  if (tripRows.length === 0) return [];
  const legRes = await query<LegRow>('SELECT * FROM trip_legs ORDER BY date_time ASC');
  const legsByTrip = new Map<string, TripLeg[]>();
  for (const row of legRes.rows) {
    const list = legsByTrip.get(row.trip_id) ?? [];
    list.push(mapLeg(row));
    legsByTrip.set(row.trip_id, list);
  }

  return tripRows.map((t) => ({
    id: t.id,
    reference: t.reference,
    travellerName: t.traveller_name,
    travellerTitle: t.traveller_title,
    ...(t.flight_number ? { flightNumber: t.flight_number } : {}),
    purpose: t.purpose,
    status: t.status,
    legs: legsByTrip.get(t.id) ?? [],
    activityLog: JSON.parse(t.activity_log_json) as ActivityEntry[],
  }));
}

// Drivers
transportRouter.get('/drivers', async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
  const [countRes, result] = await Promise.all([
    query<{ count: string }>('SELECT COUNT(*) AS count FROM drivers'),
    query<DriverRow>('SELECT * FROM drivers ORDER BY name ASC LIMIT $1 OFFSET $2', [limit, offset]),
  ]);
  const total = Number(countRes.rows[0].count);
  res.json({
    items: result.rows.map(mapDriver),
    pagination: buildPaginationMeta(total, page, limit),
  });
});

transportRouter.post('/drivers', validateBody(createDriverSchema), async (req, res) => {
  const input = req.body as Omit<Driver, 'id'>;
  const id = generateId('drv');
  await query(
    `INSERT INTO drivers (id, user_id, name, phone, licence_number, licence_expiry, default_vehicle_id, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      input.userId ?? null,
      input.name,
      input.phone,
      input.licenceNumber,
      input.licenceExpiry,
      input.defaultVehicleId ?? null,
      input.status,
    ]
  );
  const created = await query<DriverRow>('SELECT * FROM drivers WHERE id = $1', [id]);
  res.status(201).json({ item: mapDriver(created.rows[0]) });
});

transportRouter.patch('/drivers/:id', validateBody(updateDriverSchema), async (req, res) => {
  const id = String(req.params.id);
  const existing = await query<DriverRow>('SELECT * FROM drivers WHERE id = $1', [id]);
  const row = existing.rows[0];
  if (!row) throw new HttpError(404, 'Driver not found');

  const updated: Driver = { ...mapDriver(row), ...(req.body as Partial<Driver>), id: row.id };
  await query(
    `UPDATE drivers
     SET user_id = $1, name = $2, phone = $3, licence_number = $4, licence_expiry = $5, default_vehicle_id = $6, status = $7
     WHERE id = $8`,
    [
      updated.userId ?? null,
      updated.name,
      updated.phone,
      updated.licenceNumber,
      updated.licenceExpiry,
      updated.defaultVehicleId ?? null,
      updated.status,
      row.id,
    ]
  );
  res.json({ item: updated });
});

// Vehicles
transportRouter.get('/vehicles', async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
  const [countRes, result] = await Promise.all([
    query<{ count: string }>('SELECT COUNT(*) AS count FROM vehicles'),
    query<VehicleRow>('SELECT * FROM vehicles ORDER BY plate_number ASC LIMIT $1 OFFSET $2', [
      limit,
      offset,
    ]),
  ]);
  const total = Number(countRes.rows[0].count);
  res.json({
    items: result.rows.map(mapVehicle),
    pagination: buildPaginationMeta(total, page, limit),
  });
});

transportRouter.post('/vehicles', validateBody(createVehicleSchema), async (req, res) => {
  const input = req.body as Omit<Vehicle, 'id'>;
  const id = generateId('veh');
  await query(
    `INSERT INTO vehicles (id, plate_number, make_model, type, insurance_expiry, status)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [id, input.plateNumber, input.makeModel, input.type, input.insuranceExpiry, input.status]
  );
  const created = await query<VehicleRow>('SELECT * FROM vehicles WHERE id = $1', [id]);
  res.status(201).json({ item: mapVehicle(created.rows[0]) });
});

transportRouter.patch('/vehicles/:id', validateBody(updateVehicleSchema), async (req, res) => {
  const id = String(req.params.id);
  const existing = await query<VehicleRow>('SELECT * FROM vehicles WHERE id = $1', [id]);
  const row = existing.rows[0];
  if (!row) throw new HttpError(404, 'Vehicle not found');

  const updated: Vehicle = { ...mapVehicle(row), ...(req.body as Partial<Vehicle>), id: row.id };
  await query(
    `UPDATE vehicles
     SET plate_number = $1, make_model = $2, type = $3, insurance_expiry = $4, status = $5
     WHERE id = $6`,
    [
      updated.plateNumber,
      updated.makeModel,
      updated.type,
      updated.insuranceExpiry,
      updated.status,
      row.id,
    ]
  );
  res.json({ item: updated });
});

// Trips
transportRouter.get('/trips', async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
  const [countRes, result] = await Promise.all([
    query<{ count: string }>('SELECT COUNT(*) AS count FROM trips'),
    query<TripRow>('SELECT * FROM trips ORDER BY reference DESC LIMIT $1 OFFSET $2', [
      limit,
      offset,
    ]),
  ]);
  const total = Number(countRes.rows[0].count);
  res.json({
    items: await hydrateTrips(result.rows),
    pagination: buildPaginationMeta(total, page, limit),
  });
});

transportRouter.get('/trips/:id', async (req, res) => {
  const result = await query<TripRow>('SELECT * FROM trips WHERE id = $1', [String(req.params.id)]);
  const row = result.rows[0];
  if (!row) throw new HttpError(404, 'Trip not found');
  const [trip] = await hydrateTrips([row]);
  res.json({ item: trip });
});

transportRouter.post('/trips', validateBody(createTripSchema), async (req, res) => {
  const input = req.body as {
    travellerName: string;
    travellerTitle: string;
    flightNumber?: string;
    purpose: string;
    legs: Array<{
      pickup: string;
      dropoff: string;
      dateTime: string;
      driverId: string;
      vehicleId: string;
    }>;
  };

  const existingLegsRes = await query<LegRow>('SELECT * FROM trip_legs');
  const existingLegs = existingLegsRes.rows;
  const warnings: string[] = [];
  for (const leg of input.legs) {
    const legDate = leg.dateTime.slice(0, 10);
    const driverConflict = existingLegs.some(
      (l) => l.driver_id === leg.driverId && l.date_time.slice(0, 10) === legDate
    );
    const vehicleConflict = existingLegs.some(
      (l) => l.vehicle_id === leg.vehicleId && l.date_time.slice(0, 10) === legDate
    );
    if (driverConflict) {
      warnings.push(`Driver ${leg.driverId} already has a scheduled leg on ${legDate}`);
    }
    if (vehicleConflict) {
      warnings.push(`Vehicle ${leg.vehicleId} already has a scheduled leg on ${legDate}`);
    }
  }

  const id = generateId('trp');
  const reference = generateReference('TRP');
  const activityLog: ActivityEntry[] = [
    {
      id: generateId('act'),
      timestamp: new Date().toISOString().slice(0, 16),
      actor: req.currentUser.name,
      action: `Created trip ${reference}`,
    },
  ];

  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO trips (id, reference, traveller_name, traveller_title, flight_number, purpose, status, activity_log_json, created_by_user_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        id,
        reference,
        input.travellerName,
        input.travellerTitle,
        input.flightNumber ?? null,
        input.purpose,
        'Scheduled',
        JSON.stringify(activityLog),
        req.currentUser.id,
      ]
    );

    for (const leg of input.legs) {
      const legId = generateId('leg');
      await client.query(
        `INSERT INTO trip_legs (id, trip_id, pickup, dropoff, date_time, driver_id, vehicle_id, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          legId,
          id,
          leg.pickup,
          leg.dropoff,
          leg.dateTime,
          leg.driverId,
          leg.vehicleId,
          'Pending',
        ]
      );
    }
  });

  // Notify each assigned driver via email + dashboard with one-click Acknowledge button & reply-to
  const createdLegs = await query<LegRow>('SELECT * FROM trip_legs WHERE trip_id = $1', [id]);
  for (const leg of createdLegs.rows) {
    const drvRes = await query<DriverRow>('SELECT * FROM drivers WHERE id = $1', [leg.driver_id]);
    const driver = drvRes.rows[0];
    if (!driver) continue;

    const driverUser = driver.user_id ? await findUserById(driver.user_id) : null;
    if (driverUser) {
      await notifyUserWithEmail({
        userId: driverUser.id,
        email: driverUser.email,
        name: driver.name,
        badge: 'New Trip Assignment',
        subject: `Trip Assigned: ${reference} (${leg.pickup} → ${leg.dropoff})`,
        title: `You have been scheduled for trip ${reference}`,
        intro: `${req.currentUser.name} scheduled a trip for ${input.travellerName}. Please acknowledge or reply to confirm.`,
        dashboardLink: '/transport/my-assignments',
        details: [
          { label: 'Trip Reference', value: reference },
          { label: 'Traveller', value: `${input.travellerName} (${input.travellerTitle})` },
          { label: 'Pickup', value: leg.pickup },
          { label: 'Dropoff', value: leg.dropoff },
          { label: 'Date & Time', value: leg.date_time },
          { label: 'Purpose', value: input.purpose },
        ],
        buttons: [
          {
            label: 'Acknowledge Trip',
            url: buildEmailConfirmUrl({
              action: 'trip_leg_confirm',
              entityId: id,
              subEntityId: leg.id,
              actorUserId: driverUser.id,
              decision: 'Acknowledged',
            }),
          },
          {
            label: 'Open My Assignments',
            variant: 'secondary',
            url: `${getFrontendUrl()}/transport/my-assignments`,
          },
        ],
        template: 'trip-driver-assigned',
        entityType: 'trip',
        entityId: id,
        enableReplyConfirmation: true,
      });
    }
  }

  const created = await query<TripRow>('SELECT * FROM trips WHERE id = $1', [id]);
  const [trip] = await hydrateTrips(created.rows);
  logAction(req.currentUser.name, `Scheduled trip ${reference}`, {
    tripId: id,
    legs: input.legs.length,
    warnings: warnings.length,
  });
  res.status(201).json({ item: trip, warnings });
});

transportRouter.patch('/trips/:id/status', validateBody(updateTripStatusSchema), async (req, res) => {
  const id = String(req.params.id);
  const existing = await query<TripRow>('SELECT * FROM trips WHERE id = $1', [id]);
  const row = existing.rows[0];
  if (!row) throw new HttpError(404, 'Trip not found');

  const { status } = req.body as { status: TripStatus };
  const log = JSON.parse(row.activity_log_json) as ActivityEntry[];
  log.push({
    id: generateId('act'),
    timestamp: new Date().toISOString().slice(0, 16),
    actor: req.currentUser.name,
    action: `Updated trip status to ${status}`,
  });

  await query('UPDATE trips SET status = $1, activity_log_json = $2 WHERE id = $3', [
    status,
    JSON.stringify(log),
    row.id,
  ]);

  if (status === 'Cancelled') {
    const admins = await findUsersByRoles(['Admin/Facilities']);
    for (const admin of admins) {
      if (admin.id === req.currentUser.id) continue;
      await notifyUserWithEmail({
        userId: admin.id,
        email: admin.email,
        name: admin.name,
        badge: 'Trip Cancelled',
        subject: `Trip Cancelled: ${row.reference}`,
        title: `Trip ${row.reference} has been cancelled`,
        intro: `${req.currentUser.name} cancelled trip ${row.reference} (${row.traveller_name}).`,
        dashboardLink: `/transport/trips/${row.id}`,
        template: 'trip-cancelled',
        entityType: 'trip',
        entityId: row.id,
      });
    }
  }

  const updated = await query<TripRow>('SELECT * FROM trips WHERE id = $1', [row.id]);
  const [trip] = await hydrateTrips(updated.rows);
  res.json({ item: trip });
});

transportRouter.patch(
  '/trips/:tripId/legs/:legId/status',
  validateBody(updateLegStatusSchema),
  async (req, res) => {
    const tripId = String(req.params.tripId);
    const legId = String(req.params.legId);
    const { status } = req.body as { status: LegStatus };

    await executeTripLegStatusUpdate({
      tripId,
      legId,
      status,
      actorName: req.currentUser.name,
      actorUserId: req.currentUser.id,
    });

    const updated = await query<TripRow>('SELECT * FROM trips WHERE id = $1', [tripId]);
    const [trip] = await hydrateTrips(updated.rows);
    res.json({ item: trip });
  }
);

transportRouter.get('/transport/schedule', async (req, res) => {
  const view = req.query.view === 'vehicle' ? 'vehicle' : 'driver';
  const [tripRes, driverRes, vehicleRes] = await Promise.all([
    query<TripRow>('SELECT * FROM trips'),
    query<DriverRow>('SELECT * FROM drivers'),
    query<VehicleRow>('SELECT * FROM vehicles'),
  ]);

  const trips = await hydrateTrips(tripRes.rows);
  const drivers = driverRes.rows.map(mapDriver);
  const vehicles = vehicleRes.rows.map(mapVehicle);

  const allLegs = trips.flatMap((trip) =>
    trip.legs.map((leg) => ({
      tripId: trip.id,
      tripReference: trip.reference,
      travellerName: trip.travellerName,
      leg,
    }))
  );

  if (view === 'vehicle') {
    const groups = vehicles.map((v) => ({
      vehicle: v,
      assignments: allLegs.filter((a) => a.leg.vehicleId === v.id),
    }));
    res.json({ view, groups });
    return;
  }

  const groups = drivers.map((d) => ({
    driver: d,
    assignments: allLegs.filter((a) => a.leg.driverId === d.id),
  }));
  res.json({ view, groups });
});

transportRouter.get('/transport/my-assignments', async (req, res) => {
  let driverRes = await query<DriverRow>('SELECT * FROM drivers WHERE user_id = $1 LIMIT 1', [
    req.currentUser.id,
  ]);
  if (driverRes.rows.length === 0) {
    driverRes = await query<DriverRow>('SELECT * FROM drivers LIMIT 1');
  }
  const driverRow = driverRes.rows[0];
  if (!driverRow) {
    res.json({ driver: null, assignments: [] });
    return;
  }

  const tripRes = await query<TripRow>('SELECT * FROM trips');
  const trips = await hydrateTrips(tripRes.rows);
  const assignments = trips.flatMap((trip) =>
    trip.legs
      .filter((leg) => leg.driverId === driverRow.id)
      .map((leg) => ({ trip, leg }))
  );

  res.json({ driver: mapDriver(driverRow), assignments });
});
