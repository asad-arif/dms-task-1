-- Source catalog for the planogram review task.
-- Re-runnable. Reviewer corrections are not stored here.
-- Row and slot numbers are 1-based, matching the app.

DROP TABLE IF EXISTS target_cells CASCADE;
DROP TABLE IF EXISTS target_planograms CASCADE;
DROP TABLE IF EXISTS visit_slots CASCADE;
DROP TABLE IF EXISTS visits CASCADE;
DROP TABLE IF EXISTS machines CASCADE;
DROP TABLE IF EXISTS machine_types CASCADE;
DROP TABLE IF EXISTS products CASCADE;

CREATE TABLE products (
  product_id text PRIMARY KEY,
  brand text NOT NULL,
  variant text NOT NULL,
  pack_size integer NOT NULL,
  manufacturer text NOT NULL,
  category text NOT NULL,
  price_eur numeric NOT NULL
);

CREATE TABLE machine_types (
  id text PRIMARY KEY,
  label text NOT NULL,
  kind text NOT NULL,
  rows integer[] NOT NULL
);

CREATE TABLE machines (
  tt_number text PRIMARY KEY,
  machine_type_id text NOT NULL REFERENCES machine_types (id),
  street text NOT NULL,
  postcode text NOT NULL,
  city text NOT NULL,
  lat double precision NOT NULL,
  lon double precision NOT NULL,
  operator text NOT NULL
);

CREATE TABLE visits (
  visit_id text PRIMARY KEY,
  captured_at timestamptz NOT NULL,
  rep text NOT NULL,
  lat double precision NOT NULL,
  lon double precision NOT NULL,
  accuracy_m double precision NOT NULL,
  machine_type_hint text REFERENCES machine_types (id),
  photo text NOT NULL
);

CREATE TABLE visit_slots (
  visit_id text NOT NULL REFERENCES visits (visit_id),
  row_no integer NOT NULL,
  slot_no integer NOT NULL,
  product_id text REFERENCES products (product_id),
  confidence double precision NOT NULL,
  status text NOT NULL CHECK (status IN ('ok', 'sold_out', 'unknown', 'unlisted')),
  raw_label text,
  PRIMARY KEY (visit_id, row_no, slot_no)
);

CREATE TABLE target_planograms (
  tt_number text PRIMARY KEY REFERENCES machines (tt_number),
  valid_from date NOT NULL,
  machine_type_id text NOT NULL REFERENCES machine_types (id)
);

CREATE TABLE target_cells (
  tt_number text NOT NULL REFERENCES target_planograms (tt_number),
  row_no integer NOT NULL,
  slot_no integer NOT NULL,
  product_id text REFERENCES products (product_id),
  PRIMARY KEY (tt_number, row_no, slot_no)
);

CREATE INDEX machines_type_idx ON machines (machine_type_id);
CREATE INDEX visit_slots_product_idx ON visit_slots (product_id);
CREATE INDEX target_cells_product_idx ON target_cells (product_id);
