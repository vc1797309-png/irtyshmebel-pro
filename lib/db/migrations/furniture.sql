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
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS furniture_orders_status_created_idx
  ON furniture_orders (status, created_at);
