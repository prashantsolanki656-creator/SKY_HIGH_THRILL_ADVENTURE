
-- ENUMS
CREATE TYPE zone_enum AS ENUM ('RESTAURANT', 'GAMEZONE');
CREATE TYPE user_role AS ENUM ('OWNER', 'EMPLOYEE');
CREATE TYPE cashbook_type AS ENUM ('IN', 'OUT');
CREATE TYPE change_request_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- USERS TABLE
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id text UNIQUE NOT NULL,
  name text NOT NULL,
  password_hash text NOT NULL,
  role user_role NOT NULL DEFAULT 'EMPLOYEE',
  zone zone_enum,
  is_active boolean NOT NULL DEFAULT true,
  permissions text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- DAILY ENTRIES TABLE
CREATE TABLE daily_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone zone_enum NOT NULL,
  date text NOT NULL,
  store_sale numeric NOT NULL DEFAULT 0,
  school_trip numeric NOT NULL DEFAULT 0,
  other_sale numeric NOT NULL DEFAULT 0,
  upi_payment numeric NOT NULL DEFAULT 0,
  razorpay numeric NOT NULL DEFAULT 0,
  remark text,
  last_edit_by text NOT NULL DEFAULT '',
  last_edit_time text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(zone, date)
);

-- EXPENSES TABLE
CREATE TABLE expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES daily_entries(id) ON DELETE CASCADE,
  type text NOT NULL,
  amount numeric NOT NULL
);

-- CASH NOTES TABLE
CREATE TABLE cash_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES daily_entries(id) ON DELETE CASCADE,
  denomination int NOT NULL,
  count int NOT NULL DEFAULT 0
);

-- CASH HANDOVER TABLE
CREATE TABLE cash_handover (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES daily_entries(id) ON DELETE CASCADE,
  denomination int NOT NULL,
  count int NOT NULL DEFAULT 0
);

-- ATTACHMENTS TABLE
CREATE TABLE attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES daily_entries(id) ON DELETE CASCADE,
  filename text NOT NULL,
  file_url text NOT NULL,
  file_type text NOT NULL DEFAULT 'image',
  uploaded_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- CASHBOOK CATEGORIES
CREATE TABLE cashbook_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone zone_enum NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- CASHBOOK ENTRIES
CREATE TABLE cashbook_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone zone_enum NOT NULL,
  type cashbook_type NOT NULL,
  amount numeric NOT NULL,
  category text NOT NULL,
  payer text NOT NULL DEFAULT '',
  note text,
  date text NOT NULL,
  time text NOT NULL,
  added_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ADVANCE PROFILES
CREATE TABLE advance_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone zone_enum NOT NULL,
  employee_id text NOT NULL,
  name text NOT NULL,
  role text NOT NULL DEFAULT '',
  total_advance numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ADVANCE RECORDS
CREATE TABLE advance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone zone_enum NOT NULL,
  profile_id uuid NOT NULL REFERENCES advance_profiles(id) ON DELETE CASCADE,
  amount numeric NOT NULL,
  reason text NOT NULL,
  date text NOT NULL,
  time text NOT NULL,
  added_by text NOT NULL,
  is_repaid boolean NOT NULL DEFAULT false,
  repaid_at text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- NOTIFICATIONS
CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone zone_enum NOT NULL,
  field text NOT NULL DEFAULT '',
  value text NOT NULL DEFAULT '',
  date text NOT NULL,
  time text NOT NULL,
  by_name text NOT NULL,
  by_user_id text NOT NULL,
  type text NOT NULL DEFAULT 'info',
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- CHANGE REQUESTS
CREATE TABLE change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone zone_enum NOT NULL,
  requested_by text NOT NULL,
  requested_by_name text NOT NULL,
  date text NOT NULL,
  reason text NOT NULL,
  status change_request_status NOT NULL DEFAULT 'PENDING',
  reviewed_at text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- GRANTED DATES
CREATE TABLE granted_dates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone zone_enum NOT NULL,
  user_id text NOT NULL,
  date text NOT NULL,
  granted_at text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(zone, user_id, date)
);

-- ACTIVITY LOG
CREATE TABLE activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone zone_enum NOT NULL,
  user_id text NOT NULL,
  user_name text NOT NULL,
  action text NOT NULL,
  field text NOT NULL DEFAULT '',
  value text NOT NULL DEFAULT '',
  date text NOT NULL,
  time text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- INVENTORY ITEMS (RESTAURANT ONLY)
CREATE TABLE inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  zone zone_enum NOT NULL DEFAULT 'RESTAURANT',
  name text NOT NULL,
  category text NOT NULL,
  qty numeric NOT NULL DEFAULT 0,
  unit text NOT NULL,
  min_qty numeric NOT NULL DEFAULT 0,
  cost_per_unit numeric NOT NULL DEFAULT 0,
  updated_at text NOT NULL DEFAULT '',
  updated_by text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- INVENTORY LOGS
CREATE TABLE inventory_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  qty_used numeric NOT NULL,
  unit text NOT NULL,
  type text NOT NULL,
  note text NOT NULL DEFAULT '',
  date text NOT NULL,
  used_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_handover ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE cashbook_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE cashbook_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE advance_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE advance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE granted_dates ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_logs ENABLE ROW LEVEL SECURITY;

-- Allow full public access (auth handled in app layer via custom JWT-less approach using anon key)
CREATE POLICY "public_access" ON users FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON daily_entries FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON expenses FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON cash_notes FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON cash_handover FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON attachments FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON cashbook_categories FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON cashbook_entries FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON advance_profiles FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON advance_records FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON notifications FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON change_requests FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON granted_dates FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON activity_logs FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON inventory_items FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY "public_access" ON inventory_logs FOR ALL TO anon USING (true) WITH CHECK (true);

-- Enable Realtime on key tables
ALTER PUBLICATION supabase_realtime ADD TABLE daily_entries;
ALTER PUBLICATION supabase_realtime ADD TABLE cashbook_entries;
ALTER PUBLICATION supabase_realtime ADD TABLE advance_records;
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE change_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE inventory_items;
ALTER PUBLICATION supabase_realtime ADD TABLE activity_logs;
ALTER PUBLICATION supabase_realtime ADD TABLE users;
