CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  role TEXT NOT NULL,
  department TEXT NOT NULL,
  unit TEXT NOT NULL,
  line_manager_id TEXT,
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vehicles (
  id TEXT PRIMARY KEY,
  plate_number TEXT NOT NULL UNIQUE,
  make_model TEXT NOT NULL,
  type TEXT NOT NULL,
  insurance_expiry TEXT NOT NULL,
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS drivers (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  licence_number TEXT NOT NULL,
  licence_expiry TEXT NOT NULL,
  default_vehicle_id TEXT,
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  traveller_name TEXT NOT NULL,
  traveller_title TEXT NOT NULL,
  flight_number TEXT,
  purpose TEXT NOT NULL,
  status TEXT NOT NULL,
  activity_log_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trip_legs (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  pickup TEXT NOT NULL,
  dropoff TEXT NOT NULL,
  date_time TEXT NOT NULL,
  driver_id TEXT NOT NULL,
  vehicle_id TEXT NOT NULL,
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS inventory_items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sku TEXT NOT NULL UNIQUE,
  business_unit TEXT NOT NULL,
  category TEXT NOT NULL,
  quantity DOUBLE PRECISION NOT NULL,
  unit TEXT NOT NULL,
  reorder_level DOUBLE PRECISION NOT NULL,
  max_level DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  quantity DOUBLE PRECISION NOT NULL,
  date TEXT NOT NULL,
  recorded_by TEXT NOT NULL,
  note TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS electricity_meters (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  meter_number TEXT NOT NULL UNIQUE,
  location TEXT NOT NULL,
  units_remaining DOUBLE PRECISION NOT NULL,
  avg_daily_use DOUBLE PRECISION NOT NULL,
  last_top_up_date TEXT NOT NULL,
  last_top_up_amount_naira DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS meter_readings (
  id TEXT PRIMARY KEY,
  meter_id TEXT NOT NULL REFERENCES electricity_meters(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  units DOUBLE PRECISION NOT NULL,
  recorded_by TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meter_top_ups (
  id TEXT PRIMARY KEY,
  meter_id TEXT NOT NULL REFERENCES electricity_meters(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  amount_naira DOUBLE PRECISION NOT NULL,
  units_added DOUBLE PRECISION NOT NULL,
  token TEXT NOT NULL,
  recorded_by TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS leave_balances (
  user_id TEXT NOT NULL,
  leave_type TEXT NOT NULL,
  entitlement INTEGER NOT NULL,
  used INTEGER NOT NULL,
  remaining INTEGER NOT NULL,
  PRIMARY KEY (user_id, leave_type)
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  type TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  working_days INTEGER NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL,
  approvals_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS office_requests (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_naira DOUBLE PRECISION,
  requester_id TEXT NOT NULL,
  requester_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  due_date TEXT NOT NULL,
  is_overdue BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL,
  approval_chain_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  channel TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  link TEXT
);
