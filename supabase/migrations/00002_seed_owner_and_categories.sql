
-- Insert default OWNER user (password: "skyhigh123" bcrypt-hashed)
-- Using a pre-hashed value for "skyhigh123" with 12 salt rounds
INSERT INTO users (employee_id, name, password_hash, role, zone, is_active, permissions)
VALUES (
  'OWNER',
  'SKY HIGH Owner',
  '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TsnnMS02byTl5W1eKL6jW7u5grp6',
  'OWNER',
  NULL,
  true,
  ARRAY['dashboard','entry','summary','cashbook','history','advance','notifications','actlog','inventory','users']
);

-- Insert default categories for both zones
INSERT INTO cashbook_categories (zone, name) VALUES
  ('RESTAURANT', 'Food Purchase'),
  ('RESTAURANT', 'Staff Salary'),
  ('RESTAURANT', 'Utilities'),
  ('RESTAURANT', 'Maintenance'),
  ('RESTAURANT', 'Marketing'),
  ('RESTAURANT', 'Miscellaneous'),
  ('GAMEZONE', 'Equipment'),
  ('GAMEZONE', 'Staff Salary'),
  ('GAMEZONE', 'Utilities'),
  ('GAMEZONE', 'Maintenance'),
  ('GAMEZONE', 'Marketing'),
  ('GAMEZONE', 'Miscellaneous');

-- Sample inventory items for restaurant
INSERT INTO inventory_items (zone, name, category, qty, unit, min_qty, cost_per_unit, updated_at, updated_by)
VALUES
  ('RESTAURANT', 'Rice', 'Grains', 50, 'kg', 10, 45.00, '22-05-2026', 'OWNER'),
  ('RESTAURANT', 'Cooking Oil', 'Oil & Ghee', 20, 'L', 5, 120.00, '22-05-2026', 'OWNER'),
  ('RESTAURANT', 'Chicken', 'Meat', 15, 'kg', 5, 280.00, '22-05-2026', 'OWNER'),
  ('RESTAURANT', 'Tomatoes', 'Vegetables', 10, 'kg', 3, 40.00, '22-05-2026', 'OWNER'),
  ('RESTAURANT', 'Onions', 'Vegetables', 25, 'kg', 5, 30.00, '22-05-2026', 'OWNER');
