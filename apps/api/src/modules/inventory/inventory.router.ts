import { Router } from 'express';
import {
  createInventoryItemSchema,
  createMeterReadingSchema,
  createMeterTopUpSchema,
  createStockMovementSchema,
  updateInventoryItemSchema,
} from '@cppoms/shared';
import type {
  ElectricityMeter,
  InventoryItem,
  MeterReading,
  MeterTopUp,
  MovementType,
  StockMovement,
} from '@cppoms/shared';
import { query, withTransaction } from '../../db/database.js';
import { validateBody } from '../../middleware/validate.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { generateId, generateMeterToken } from '../../utils/helpers.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import { logAction } from '../../middleware/responseHandler.js';
import {
  findUsersByRoles,
  getFrontendUrl,
  notifyUserWithEmail,
} from '../../services/notifications/dispatcher.js';

export const inventoryRouter = Router();

interface ItemRow {
  id: string;
  name: string;
  sku: string;
  business_unit: InventoryItem['businessUnit'];
  category: string;
  quantity: number;
  unit: string;
  reorder_level: number;
  max_level: number;
}

interface MovementRow {
  id: string;
  item_id: string;
  type: MovementType;
  quantity: number;
  date: string;
  recorded_by: string;
  note: string;
}

interface MeterRow {
  id: string;
  name: string;
  meter_number: string;
  location: string;
  units_remaining: number;
  avg_daily_use: number;
  last_top_up_date: string;
  last_top_up_amount_naira: number;
}

function mapItem(row: ItemRow): InventoryItem {
  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    businessUnit: row.business_unit,
    category: row.category,
    quantity: row.quantity,
    unit: row.unit,
    reorderLevel: row.reorder_level,
    maxLevel: row.max_level,
  };
}

function mapMovement(row: MovementRow): StockMovement {
  return {
    id: row.id,
    itemId: row.item_id,
    type: row.type,
    quantity: row.quantity,
    date: row.date,
    recordedBy: row.recorded_by,
    note: row.note,
  };
}

async function hydrateMeter(row: MeterRow): Promise<ElectricityMeter> {
  const [readingsRes, topUpsRes] = await Promise.all([
    query<{ id: string; date: string; units: number; recorded_by: string }>(
      'SELECT id, date, units, recorded_by FROM meter_readings WHERE meter_id = $1 ORDER BY date ASC',
      [row.id]
    ),
    query<{
      id: string;
      date: string;
      amount_naira: number;
      units_added: number;
      token: string;
      recorded_by: string;
    }>(
      'SELECT id, date, amount_naira, units_added, token, recorded_by FROM meter_top_ups WHERE meter_id = $1 ORDER BY date ASC',
      [row.id]
    ),
  ]);

  return {
    id: row.id,
    name: row.name,
    meterNumber: row.meter_number,
    location: row.location,
    unitsRemaining: row.units_remaining,
    avgDailyUse: row.avg_daily_use,
    lastTopUpDate: row.last_top_up_date,
    lastTopUpAmountNaira: row.last_top_up_amount_naira,
    readings: readingsRes.rows.map(
      (r): MeterReading => ({
        id: r.id,
        date: r.date,
        units: r.units,
        recordedBy: r.recorded_by,
      })
    ),
    topUps: topUpsRes.rows.map(
      (t): MeterTopUp => ({
        id: t.id,
        date: t.date,
        amountNaira: t.amount_naira,
        unitsAdded: t.units_added,
        token: t.token,
        recordedBy: t.recorded_by,
      })
    ),
  };
}

// Inventory Items
inventoryRouter.get('/inventory/items', async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
  const unit = req.query.businessUnit ? String(req.query.businessUnit) : undefined;
  const [countRes, result] = unit
    ? await Promise.all([
        query<{ count: string }>(
          'SELECT COUNT(*) AS count FROM inventory_items WHERE business_unit = $1',
          [unit]
        ),
        query<ItemRow>(
          'SELECT * FROM inventory_items WHERE business_unit = $1 ORDER BY name ASC LIMIT $2 OFFSET $3',
          [unit, limit, offset]
        ),
      ])
    : await Promise.all([
        query<{ count: string }>('SELECT COUNT(*) AS count FROM inventory_items'),
        query<ItemRow>('SELECT * FROM inventory_items ORDER BY name ASC LIMIT $1 OFFSET $2', [
          limit,
          offset,
        ]),
      ]);
  const total = Number(countRes.rows[0].count);
  res.json({
    items: result.rows.map(mapItem),
    pagination: buildPaginationMeta(total, page, limit),
  });
});

inventoryRouter.get('/inventory/items/:id', async (req, res) => {
  const id = String(req.params.id);
  const itemRes = await query<ItemRow>('SELECT * FROM inventory_items WHERE id = $1', [id]);
  const row = itemRes.rows[0];
  if (!row) throw new HttpError(404, 'Inventory item not found');

  const movementsRes = await query<MovementRow>(
    'SELECT * FROM stock_movements WHERE item_id = $1 ORDER BY date DESC',
    [row.id]
  );

  res.json({
    item: mapItem(row),
    movements: movementsRes.rows.map(mapMovement),
  });
});

inventoryRouter.post('/inventory/items', validateBody(createInventoryItemSchema), async (req, res) => {
  const input = req.body as Omit<InventoryItem, 'id'>;
  const id = generateId('inv');
  await query(
    `INSERT INTO inventory_items (id, name, sku, business_unit, category, quantity, unit, reorder_level, max_level)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      id,
      input.name,
      input.sku,
      input.businessUnit,
      input.category,
      input.quantity,
      input.unit,
      input.reorderLevel,
      input.maxLevel,
    ]
  );
  const created = await query<ItemRow>('SELECT * FROM inventory_items WHERE id = $1', [id]);
  res.status(201).json({ item: mapItem(created.rows[0]) });
});

inventoryRouter.patch('/inventory/items/:id', validateBody(updateInventoryItemSchema), async (req, res) => {
  const id = String(req.params.id);
  const existing = await query<ItemRow>('SELECT * FROM inventory_items WHERE id = $1', [id]);
  const row = existing.rows[0];
  if (!row) throw new HttpError(404, 'Inventory item not found');

  const updated: InventoryItem = {
    ...mapItem(row),
    ...(req.body as Partial<InventoryItem>),
    id: row.id,
  };
  await query(
    `UPDATE inventory_items
     SET name = $1, sku = $2, business_unit = $3, category = $4, quantity = $5, unit = $6, reorder_level = $7, max_level = $8
     WHERE id = $9`,
    [
      updated.name,
      updated.sku,
      updated.businessUnit,
      updated.category,
      updated.quantity,
      updated.unit,
      updated.reorderLevel,
      updated.maxLevel,
      row.id,
    ]
  );
  res.json({ item: updated });
});

inventoryRouter.get('/inventory/items/:id/movements', async (req, res) => {
  const itemId = String(req.params.id);
  const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
  const [countRes, movements] = await Promise.all([
    query<{ count: string }>('SELECT COUNT(*) AS count FROM stock_movements WHERE item_id = $1', [
      itemId,
    ]),
    query<MovementRow>(
      'SELECT * FROM stock_movements WHERE item_id = $1 ORDER BY date DESC LIMIT $2 OFFSET $3',
      [itemId, limit, offset]
    ),
  ]);
  const total = Number(countRes.rows[0].count);
  res.json({
    items: movements.rows.map(mapMovement),
    pagination: buildPaginationMeta(total, page, limit),
  });
});

inventoryRouter.post(
  '/inventory/items/:id/movements',
  validateBody(createStockMovementSchema),
  async (req, res) => {
    const id = String(req.params.id);
    const existing = await query<ItemRow>('SELECT * FROM inventory_items WHERE id = $1', [id]);
    const row = existing.rows[0];
    if (!row) throw new HttpError(404, 'Inventory item not found');

    const { type, quantity, note } = req.body as {
      type: MovementType;
      quantity: number;
      note?: string;
    };
    const delta = type === 'Purchase' ? quantity : -quantity;
    const nextQty = Math.max(0, row.quantity + delta);
    const movementId = generateId('mov');
    const date = new Date().toISOString().slice(0, 10);

    await withTransaction(async (client) => {
      await client.query('UPDATE inventory_items SET quantity = $1 WHERE id = $2', [
        nextQty,
        row.id,
      ]);
      await client.query(
        `INSERT INTO stock_movements (id, item_id, type, quantity, date, recorded_by, note)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          movementId,
          row.id,
          type,
          quantity,
          date,
          req.currentUser.name,
          note || `${type} recorded`,
        ]
      );
    });

    if (nextQty <= row.reorder_level) {
      const recipients = await findUsersByRoles(['Admin/Facilities', 'Unit Manager']);
      for (const user of recipients) {
        await notifyUserWithEmail({
          userId: user.id,
          email: user.email,
          name: user.name,
          badge: nextQty === 0 ? 'Out of Stock' : 'Low Stock',
          subject:
            nextQty === 0 ? `Out of Stock Alert: ${row.name}` : `Low Stock Alert: ${row.name}`,
          title: `${row.name} requires restocking`,
          intro: `${req.currentUser.name} recorded a ${type} of ${quantity} ${row.unit}. Remaining stock is ${nextQty} ${row.unit}.`,
          dashboardLink: `/inventory/items/${row.id}`,
          details: [
            { label: 'Item', value: row.name },
            { label: 'SKU', value: row.sku },
            { label: 'Business Unit', value: row.business_unit },
            { label: 'Remaining', value: `${nextQty} ${row.unit}` },
            { label: 'Reorder Level', value: `${row.reorder_level} ${row.unit}` },
          ],
          buttons: [
            { label: 'View Inventory Item', url: `${getFrontendUrl()}/inventory/items/${row.id}` },
          ],
          template: 'inventory-low-stock',
          entityType: 'inventory_item',
          entityId: row.id,
        });
      }
    }

    const [updatedItemRes, createdMovementRes] = await Promise.all([
      query<ItemRow>('SELECT * FROM inventory_items WHERE id = $1', [row.id]),
      query<MovementRow>('SELECT * FROM stock_movements WHERE id = $1', [movementId]),
    ]);

    logAction(req.currentUser.name, `Recorded stock ${type} for ${row.name}`, {
      itemId: row.id,
      quantity,
      nextQty,
    });
    res.status(201).json({
      item: mapItem(updatedItemRes.rows[0]),
      movement: mapMovement(createdMovementRes.rows[0]),
    });
  }
);

// Electricity Meters
inventoryRouter.get('/meters', async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query as Record<string, unknown>);
  const [countRes, result] = await Promise.all([
    query<{ count: string }>('SELECT COUNT(*) AS count FROM electricity_meters'),
    query<MeterRow>('SELECT * FROM electricity_meters ORDER BY name ASC LIMIT $1 OFFSET $2', [
      limit,
      offset,
    ]),
  ]);
  const total = Number(countRes.rows[0].count);
  const items = await Promise.all(result.rows.map(hydrateMeter));
  res.json({
    items,
    pagination: buildPaginationMeta(total, page, limit),
  });
});

inventoryRouter.get('/meters/consumption', (_req, res) => {
  res.json({
    series: [
      { day: 'Mon', kwh: 64 },
      { day: 'Tue', kwh: 70 },
      { day: 'Wed', kwh: 66 },
      { day: 'Thu', kwh: 72 },
      { day: 'Fri', kwh: 68 },
    ],
  });
});

inventoryRouter.post('/meters/:id/readings', validateBody(createMeterReadingSchema), async (req, res) => {
  const id = String(req.params.id);
  const existing = await query<MeterRow>('SELECT * FROM electricity_meters WHERE id = $1', [id]);
  const row = existing.rows[0];
  if (!row) throw new HttpError(404, 'Electricity meter not found');

  const { units, date } = req.body as { units: number; date?: string };
  const readingDate = date ?? new Date().toISOString().slice(0, 10);
  const readingId = generateId('rd');

  await withTransaction(async (client) => {
    await client.query('UPDATE electricity_meters SET units_remaining = $1 WHERE id = $2', [
      units,
      row.id,
    ]);
    await client.query(
      `INSERT INTO meter_readings (id, meter_id, date, units, recorded_by)
       VALUES ($1, $2, $3, $4, $5)`,
      [readingId, row.id, readingDate, units, req.currentUser.name]
    );
  });

  const updated = await query<MeterRow>('SELECT * FROM electricity_meters WHERE id = $1', [row.id]);

  if (units < 150) {
    const recipients = await findUsersByRoles(['Admin/Facilities', 'Unit Manager']);
    for (const user of recipients) {
      await notifyUserWithEmail({
        userId: user.id,
        email: user.email,
        name: user.name,
        badge: 'Low Meter Balance',
        subject: `Electricity Meter Low: ${row.name}`,
        title: `${row.name} is running low (${units} kWh)`,
        intro: `${req.currentUser.name} recorded a meter reading of ${units} kWh. Please schedule a top-up.`,
        dashboardLink: '/inventory/meters',
        details: [
          { label: 'Meter', value: row.name },
          { label: 'Meter Number', value: row.meter_number },
          { label: 'Units Remaining', value: `${units} kWh` },
        ],
        buttons: [{ label: 'Open Meters', url: `${getFrontendUrl()}/inventory/meters` }],
        template: 'meter-low-alert',
        entityType: 'electricity_meter',
        entityId: row.id,
      });
    }
  }

  res.status(201).json({ item: await hydrateMeter(updated.rows[0]) });
});

inventoryRouter.post('/meters/:id/topups', validateBody(createMeterTopUpSchema), async (req, res) => {
  const id = String(req.params.id);
  const existing = await query<MeterRow>('SELECT * FROM electricity_meters WHERE id = $1', [id]);
  const row = existing.rows[0];
  if (!row) throw new HttpError(404, 'Electricity meter not found');

  const { amountNaira, unitsAdded, token, date } = req.body as {
    amountNaira: number;
    unitsAdded: number;
    token?: string;
    date?: string;
  };
  const topUpDate = date ?? new Date().toISOString().slice(0, 10);
  const generatedToken = token ?? generateMeterToken();
  const topUpId = generateId('top');
  const nextUnits = row.units_remaining + unitsAdded;

  await withTransaction(async (client) => {
    await client.query(
      `UPDATE electricity_meters
       SET units_remaining = $1, last_top_up_date = $2, last_top_up_amount_naira = $3
       WHERE id = $4`,
      [nextUnits, topUpDate, amountNaira, row.id]
    );
    await client.query(
      `INSERT INTO meter_top_ups (id, meter_id, date, amount_naira, units_added, token, recorded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [topUpId, row.id, topUpDate, amountNaira, unitsAdded, generatedToken, req.currentUser.name]
    );
  });

  const updated = await query<MeterRow>('SELECT * FROM electricity_meters WHERE id = $1', [row.id]);

  const recipients = await findUsersByRoles(['Admin/Facilities', 'Unit Manager']);
  for (const user of recipients) {
    await notifyUserWithEmail({
      userId: user.id,
      email: user.email,
      name: user.name,
      badge: 'Meter Top-Up',
      subject: `Meter Top-Up Recorded: ${row.name}`,
      title: `Top-up of ₦${amountNaira.toLocaleString()} added to ${row.name}`,
      intro: `${req.currentUser.name} recorded a meter top-up of ${unitsAdded} kWh.`,
      dashboardLink: '/inventory/meters',
      details: [
        { label: 'Meter', value: row.name },
        { label: 'Amount', value: `₦${amountNaira.toLocaleString()}` },
        { label: 'Units Added', value: `${unitsAdded} kWh` },
        { label: 'Token', value: generatedToken },
        { label: 'New Balance', value: `${nextUnits} kWh` },
      ],
      buttons: [{ label: 'View Meters', url: `${getFrontendUrl()}/inventory/meters` }],
      template: 'meter-topup-receipt',
      entityType: 'electricity_meter',
      entityId: row.id,
    });
  }

  res.status(201).json({ item: await hydrateMeter(updated.rows[0]) });
});
