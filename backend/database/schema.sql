BEGIN;
CREATE SCHEMA IF NOT EXISTS mediflow;
REVOKE ALL ON SCHEMA mediflow FROM PUBLIC;
SET LOCAL search_path = mediflow, pg_catalog;
CREATE TABLE IF NOT EXISTS branches (
  id text PRIMARY KEY, name text NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY, email text NOT NULL UNIQUE, password_hash text NOT NULL,
  name text NOT NULL, role text NOT NULL CHECK (role IN ('admin','patient','doctor','receptionist','lab','approver'))
);
CREATE TABLE IF NOT EXISTS patients (
  id text PRIMARY KEY, user_id text UNIQUE REFERENCES users(id),
  name text NOT NULL, age integer CHECK (age BETWEEN 0 AND 120),
  phone text NOT NULL, branch_id text REFERENCES branches(id), last_visit date
);
CREATE TABLE IF NOT EXISTS doctors (
  id text PRIMARY KEY, user_id text UNIQUE REFERENCES users(id), name text NOT NULL,
  specialty text NOT NULL, branch_id text NOT NULL REFERENCES branches(id),
  availability text NOT NULL DEFAULT 'Available' CHECK (availability IN ('Available','On leave')),
  fee integer NOT NULL CHECK (fee >= 0), initials text NOT NULL
);
CREATE TABLE IF NOT EXISTS doctor_slots (
  doctor_id text REFERENCES doctors(id), slot_time time NOT NULL, PRIMARY KEY (doctor_id,slot_time)
);
CREATE TABLE IF NOT EXISTS appointments (
  id text PRIMARY KEY, patient_id text NOT NULL REFERENCES patients(id), doctor_id text NOT NULL REFERENCES doctors(id),
  branch_id text NOT NULL REFERENCES branches(id), visit_date date NOT NULL, slot_time time NOT NULL,
  status text NOT NULL DEFAULT 'Confirmed' CHECK (status IN ('Confirmed','Waiting','In consultation','Completed','Cancelled','No-show')),
  serial integer NOT NULL CHECK (serial > 0), notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (doctor_id,visit_date,serial)
);
CREATE UNIQUE INDEX IF NOT EXISTS active_appointment_slot ON appointments(doctor_id,visit_date,slot_time) WHERE status NOT IN ('Cancelled','No-show');
CREATE UNIQUE INDEX IF NOT EXISTS one_consultation_per_doctor ON appointments(doctor_id) WHERE status='In consultation';
CREATE INDEX IF NOT EXISTS appointments_patient_idx ON appointments(patient_id);
CREATE TABLE IF NOT EXISTS diagnostic_tests (
  id text PRIMARY KEY, name text NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS diagnostic_orders (
  id text PRIMARY KEY, patient_id text NOT NULL REFERENCES patients(id), doctor_id text REFERENCES doctors(id),
  appointment_id text REFERENCES appointments(id), branch_id text NOT NULL REFERENCES branches(id),
  test_id text NOT NULL REFERENCES diagnostic_tests(id), status text NOT NULL DEFAULT 'Requested'
    CHECK (status IN ('Requested','Sample collected','Processing','Pending approval','Approved')),
  requested_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS medical_reports (
  order_id text PRIMARY KEY REFERENCES diagnostic_orders(id),
  result text NOT NULL CHECK (length(trim(result)) > 0), submitted_by text REFERENCES users(id),
  approved_by text REFERENCES users(id), approved_at timestamptz
);
CREATE TABLE IF NOT EXISTS invoices (
  id text PRIMARY KEY, patient_id text NOT NULL REFERENCES patients(id), service text NOT NULL,
  amount integer NOT NULL CHECK (amount > 0), discount integer NOT NULL DEFAULT 0 CHECK(discount >= 0 AND discount <= amount),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS payments (
  id text PRIMARY KEY, invoice_id text NOT NULL REFERENCES invoices(id), amount integer NOT NULL CHECK(amount > 0),
  recorded_by text REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS notifications (
  id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id), title text NOT NULL, description text NOT NULL,
  link text NOT NULL, read boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id text PRIMARY KEY, actor_id text REFERENCES users(id), action text NOT NULL, reference text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id,created_at DESC);
REVOKE ALL ON ALL TABLES IN SCHEMA mediflow FROM PUBLIC;
COMMIT;
