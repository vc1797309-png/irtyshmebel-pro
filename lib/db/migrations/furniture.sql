-- Additive schema for the IrtyshMebel Pro first-iteration demo.
-- Safe to apply more than once; does not alter other products' tables.

CREATE TABLE IF NOT EXISTS furniture_materials (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  category text NOT NULL,
  brand text NOT NULL,
  unit text NOT NULL,
  price_per_unit integer NOT NULL,
  stock real NOT NULL DEFAULT 0,
  minimum_stock real NOT NULL DEFAULT 5,
  texture text NOT NULL DEFAULT 'oak',
  durability text NOT NULL,
  available boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS furniture_materials_category_idx
  ON furniture_materials (category);

CREATE TABLE IF NOT EXISTS furniture_products (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  category text NOT NULL,
  description text NOT NULL,
  price integer NOT NULL,
  width_mm integer NOT NULL,
  stock integer NOT NULL DEFAULT 0,
  image_url text NOT NULL,
  badge text
);
CREATE INDEX IF NOT EXISTS furniture_products_category_idx
  ON furniture_products (category);

CREATE TABLE IF NOT EXISTS furniture_projects (
  id serial PRIMARY KEY,
  title text NOT NULL UNIQUE,
  district text NOT NULL,
  description text NOT NULL,
  materials text[] NOT NULL DEFAULT '{}'::text[],
  hardware text NOT NULL,
  duration_days integer NOT NULL,
  price integer NOT NULL,
  image_url text NOT NULL
);

CREATE TABLE IF NOT EXISTS furniture_orders (
  id serial PRIMARY KEY,
  order_number text NOT NULL UNIQUE,
  kind text NOT NULL,
  customer_name text NOT NULL,
  phone text NOT NULL,
  district text NOT NULL,
  address text,
  product_name text NOT NULL,
  summary text NOT NULL,
  total_price integer NOT NULL,
  status text NOT NULL DEFAULT 'new',
  configuration jsonb NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  note text NOT NULL DEFAULT '',
  production_stage text NOT NULL DEFAULT 'measure_project',
  planned_install_date date,
  prepayment_amount integer NOT NULL DEFAULT 0,
  technician_comment text NOT NULL DEFAULT 'Демонстрационный заказ',
  measurement jsonb NOT NULL DEFAULT '{"corners90":false,"wallMaterial":"","gasRiser":false,"waterOutlets":false,"ventilation":false,"floor":null,"freightElevator":false,"notes":"","photos":[]}'::jsonb,
  installation_checklist jsonb NOT NULL DEFAULT '{"items":[]}'::jsonb,
  parts jsonb NOT NULL DEFAULT '[]'::jsonb,
  claims jsonb NOT NULL DEFAULT '[]'::jsonb,
  labor jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS furniture_orders_status_created_idx
  ON furniture_orders (status, created_at);

ALTER TABLE furniture_materials
  ADD COLUMN IF NOT EXISTS minimum_stock real NOT NULL DEFAULT 5;
ALTER TABLE furniture_orders
  ADD COLUMN IF NOT EXISTS production_stage text NOT NULL DEFAULT 'measure_project',
  ADD COLUMN IF NOT EXISTS planned_install_date date,
  ADD COLUMN IF NOT EXISTS prepayment_amount integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS lead_source text NOT NULL DEFAULT 'Сайт',
  ADD COLUMN IF NOT EXISTS technician_comment text NOT NULL DEFAULT 'Демонстрационный заказ',
  ADD COLUMN IF NOT EXISTS completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS measurement jsonb NOT NULL DEFAULT '{"corners90":false,"wallMaterial":"","gasRiser":false,"waterOutlets":false,"ventilation":false,"floor":null,"freightElevator":false,"notes":"","photos":[]}'::jsonb,
  ADD COLUMN IF NOT EXISTS installation_checklist jsonb NOT NULL DEFAULT '{"items":[]}'::jsonb,
  ADD COLUMN IF NOT EXISTS parts jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS claims jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS labor jsonb NOT NULL DEFAULT '[]'::jsonb;

UPDATE furniture_orders
SET measurement = measurement || '{"photos":[]}'::jsonb
WHERE NOT (measurement ? 'photos');

ALTER TABLE furniture_orders
  ADD COLUMN IF NOT EXISTS tracking_token_hash text,
  ADD COLUMN IF NOT EXISTS consent_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS privacy_policy_version text;
CREATE UNIQUE INDEX IF NOT EXISTS furniture_orders_tracking_token_hash_uidx
  ON furniture_orders (tracking_token_hash)
  WHERE tracking_token_hash IS NOT NULL;

UPDATE furniture_orders
SET lead_source = 'Яндекс.Директ'
WHERE order_number = 'ИМ-2026-041' AND lead_source = 'Сайт';

UPDATE furniture_orders
SET lead_source = '2ГИС'
WHERE order_number = 'ИМ-2026-042' AND lead_source = 'Сайт';

UPDATE furniture_orders
SET lead_source = 'Интернет-магазин'
WHERE order_number = 'ИМ-2026-043' AND lead_source = 'Сайт';

CREATE TABLE IF NOT EXISTS furniture_material_reservations (
  id serial PRIMARY KEY,
  order_id integer NOT NULL REFERENCES furniture_orders(id) ON DELETE CASCADE,
  material_id integer NOT NULL REFERENCES furniture_materials(id) ON DELETE CASCADE,
  quantity real NOT NULL,
  state text NOT NULL DEFAULT 'reserved',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT furniture_material_reservations_order_material_unique UNIQUE (order_id, material_id)
);
CREATE INDEX IF NOT EXISTS furniture_material_reservations_material_state_idx
  ON furniture_material_reservations (material_id, state);

CREATE TABLE IF NOT EXISTS furniture_offcuts (
  id serial PRIMARY KEY,
  material_id integer NOT NULL REFERENCES furniture_materials(id) ON DELETE CASCADE,
  width_mm integer NOT NULL CHECK (width_mm > 0),
  height_mm integer NOT NULL CHECK (height_mm > 0),
  state text NOT NULL DEFAULT 'available' CHECK (state IN ('available', 'reserved', 'consumed')),
  reserved_order_id integer REFERENCES furniture_orders(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS furniture_offcuts_material_state_idx
  ON furniture_offcuts (material_id, state);
CREATE INDEX IF NOT EXISTS furniture_offcuts_reserved_order_idx
  ON furniture_offcuts (reserved_order_id);

CREATE TABLE IF NOT EXISTS furniture_labor_rates (
  stage text PRIMARY KEY,
  master text NOT NULL,
  unit text NOT NULL,
  rate_per_unit integer NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO furniture_labor_rates (stage, master, unit, rate_per_unit) VALUES
  ('measurement', 'Елена', 'заказ', 3500),
  ('cutting', 'Александр', 'м²', 420),
  ('edging', 'Дмитрий', 'пог. м', 85),
  ('assembly', 'Сергей', 'операция', 1200),
  ('installation', 'Бригада 1', 'выезд', 4500)
ON CONFLICT (stage) DO NOTHING;

CREATE TABLE IF NOT EXISTS furniture_supplier_requests (
  id serial PRIMARY KEY,
  material_id integer NOT NULL REFERENCES furniture_materials(id) ON DELETE CASCADE,
  quantity real NOT NULL,
  note text NOT NULL DEFAULT 'Демонстрационный черновик',
  state text NOT NULL DEFAULT 'draft',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS furniture_supplier_requests_state_created_idx
  ON furniture_supplier_requests (state, created_at);

CREATE TABLE IF NOT EXISTS furniture_audit_log (
  id serial PRIMARY KEY,
  actor_clerk_id text NOT NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  resource text NOT NULL,
  resource_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS furniture_audit_log_created_at_idx
  ON furniture_audit_log (created_at);
CREATE INDEX IF NOT EXISTS furniture_audit_log_actor_idx
  ON furniture_audit_log (actor_clerk_id);

CREATE TABLE IF NOT EXISTS furniture_public_request_limits (
  id serial PRIMARY KEY,
  ip_hash text NOT NULL,
  window_start timestamptz NOT NULL,
  count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT furniture_public_request_limits_ip_window_unique UNIQUE (ip_hash, window_start)
);
CREATE INDEX IF NOT EXISTS furniture_public_request_limits_window_idx
  ON furniture_public_request_limits (window_start);

CREATE TABLE IF NOT EXISTS furniture_demo_seed_versions (
  version text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);
