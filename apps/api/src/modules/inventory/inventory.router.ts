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
import { createNotification, generateId, generateMeterToken } from '../../utils/helpers.js';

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
  const unit = req.query.businessUnit;
  const result = unit
    ? await query<ItemRow>(
        'SELECT * FROM inventory_items WHERE business_unit = $1 ORDER BY name ASC',
        [String(unit)]
      )
    : await query<ItemRow>('SELECT * FROM inventory_items ORDER BY name ASC');
  res.json({ items: result.rows.map(mapItem) });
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
  const movements = await query<MovementRow>(
    'SELECT * FROM stock_movements WHERE item_id = $1 ORDER BY date DESC',
    [String(req.params.id)]
  );
  res.json({ items: movements.rows.map(mapMovement) });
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
      await createNotification({
        title: nextQty === 0 ? `Out of Stock Alert: ${row.name}` : `Low Stock Alert: ${row.name}`,
        message: `${row.business_unit} ${row.category} stock is at ${nextQty} ${row.unit} (reorder level: ${row.reorder_level}).`,
        channel: 'Email',
        link: `/inventory/items/${row.id}`,
      });
    }

    const [updatedItemRes, createdMovementRes] = await Promise.all([
      query<ItemRow>('SELECT * FROM inventory_items WHERE id = $1', [row.id]),
      query<MovementRow>('SELECT * FROM stock_movements WHERE id = $1', [movementId]),
    ]);

    res.status(201).json({
      item: mapItem(updatedItemRes.rows[0]),
      movement: mapMovement(createdMovementRes.rows[0]),
    });
  }
);

// Electricity Meters
inventoryRouter.get('/meters', async (_req, res) => {
  const result = await query<MeterRow>('SELECT * FROM electricity_meters ORDER BY name ASC');
  const items = await Promise.all(result.rows.map(hydrateMeter));
  res.json({ items });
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
  res.status(201).json({ item: await hydrateMeter(updated.rows[0]) });
});
