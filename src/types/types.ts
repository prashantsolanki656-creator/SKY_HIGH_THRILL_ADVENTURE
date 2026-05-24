// SKY HIGH Business Hub - Core Types

export type Zone = 'RESTAURANT' | 'GAMEZONE';
export type UserRole = 'OWNER' | 'EMPLOYEE';
export type CashbookType = 'IN' | 'OUT';
export type ChangeRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface User {
  id: string;
  employee_id: string;
  name: string;
  password_hash?: string;
  role: UserRole;
  zone: Zone | null;
  is_active: boolean;
  permissions: string[];
  created_at: string;
  updated_at: string;
}

export interface Expense {
  id: string;
  entry_id: string;
  type: string;
  amount: number;
}

export interface CashNote {
  id: string;
  entry_id: string;
  denomination: number;
  count: number;
}

export interface CashHandover {
  id: string;
  entry_id: string;
  denomination: number;
  count: number;
}

export interface Attachment {
  id: string;
  entry_id: string;
  filename: string;
  file_url: string;
  file_type: string;
  uploaded_by: string;
  created_at: string;
}

export interface DailyEntry {
  id: string;
  zone: Zone;
  date: string;
  store_sale: number;
  school_trip: number;
  other_sale: number;
  upi_payment: number;
  razorpay: number;
  remark: string | null;
  last_edit_by: string;
  last_edit_time: string;
  created_at: string;
  updated_at: string;
  expenses?: Expense[];
  cash_notes?: CashNote[];
  cash_handover?: CashHandover[];
  attachments?: Attachment[];
}

export interface CashbookCategory {
  id: string;
  zone: Zone;
  name: string;
  created_at: string;
}

export interface CashbookEntry {
  id: string;
  zone: Zone;
  type: CashbookType;
  amount: number;
  category: string;
  payer: string;
  note: string | null;
  date: string;
  time: string;
  added_by: string;
  created_at: string;
}

export interface AdvanceProfile {
  id: string;
  zone: Zone;
  employee_id: string;
  name: string;
  role: string;
  total_advance: number;
  created_at: string;
  records?: AdvanceRecord[];
}

export interface AdvanceRecord {
  id: string;
  zone: Zone;
  profile_id: string;
  amount: number;
  reason: string;
  date: string;
  time: string;
  added_by: string;
  is_repaid: boolean;
  repaid_at: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  zone: Zone;
  field: string;
  value: string;
  date: string;
  time: string;
  by_name: string;
  by_user_id: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export interface ChangeRequest {
  id: string;
  zone: Zone;
  requested_by: string;
  requested_by_name: string;
  date: string;
  reason: string;
  status: ChangeRequestStatus;
  reviewed_at: string | null;
  created_at: string;
}

export interface GrantedDate {
  id: string;
  zone: Zone;
  user_id: string;
  date: string;
  granted_at: string;
}

export interface ActivityLog {
  id: string;
  zone: Zone;
  user_id: string;
  user_name: string;
  action: string;
  field: string;
  value: string;
  date: string;
  time: string;
  created_at: string;
}

export interface InventoryItem {
  id: string;
  zone: Zone;
  name: string;
  category: string;
  qty: number;
  unit: string;
  min_qty: number;
  cost_per_unit: number;
  updated_at: string;
  updated_by: string;
  created_at: string;
  usage_logs?: InventoryLog[];
}

export interface InventoryLog {
  id: string;
  item_id: string;
  qty_used: number;
  unit: string;
  type: string;
  note: string;
  date: string;
  used_by: string;
  created_at: string;
}

// Auth types
export interface AuthUser {
  id: string;
  employee_id: string;
  name: string;
  role: UserRole;
  zone: Zone | null;
  permissions: string[];
  is_active: boolean;
}

export interface LoginCredentials {
  employee_id: string;
  password: string;
  zone?: Zone;
}

// Calculated types
export interface DailyTotals {
  total_sale: number;
  cash_sale: number;
  digital_sale: number;
  total_expense: number;
  net_cash: number;
}

export const DENOMINATIONS = [500, 200, 100, 50, 20, 10, 5, 2, 1];

export const EXP_TYPES = [
  'Transport', 'Marketing', 'Staff Salary', 'Electricity', 'Maintenance',
  'Food/Grocery', 'Rent', 'Trampoline Expenses', 'DISCOUNT', 'Gunnu',
  'Advance to Employee', 'Other', 'NIGHT CASH', 'Security', 'Cleaning',
  'Equipment Repair', 'Medical', 'Insurance', 'Internet/Phone', 'Water Bill',
  'Packaging', 'Printing', 'Commission', 'Bank Charges', 'Misc Expense',
];

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const ALL_TABS = [
  { id: 'dashboard',    label: '📊 Dashboard',                     ownerDefault: true },
  { id: 'entry',        label: '📝 Daily Entry',                   ownerDefault: true },
  { id: 'history',      label: '📋 History',                       ownerDefault: true },
  { id: 'advance',      label: '💸 Employee Advances',             ownerDefault: true },
  { id: 'advance_edit', label: '✏️ Advance — Add/Delete Any Date', ownerDefault: false },
  { id: 'summary',      label: '📅 Monthly Summary',               ownerDefault: false },
  { id: 'cashbook',     label: '📒 Cash Book',                     ownerDefault: false },
  { id: 'notifcenter',  label: '🔔 Notifications',                 ownerDefault: false },
  { id: 'actlog',       label: '📜 Activity Log',                  ownerDefault: false },
  { id: 'inventory',    label: '🥘 Restaurant Inventory',          ownerDefault: false },
];

export const PERMISSIONS = [
  { key: 'dashboard',    label: '📊 Dashboard' },
  { key: 'entry',        label: '📝 Daily Entry' },
  { key: 'summary',      label: '📅 Monthly Summary' },
  { key: 'cashbook',     label: '📒 Cash Book' },
  { key: 'history',      label: '📋 History' },
  { key: 'advance',      label: '💸 Advances' },
  { key: 'advance_edit', label: '✏️ Advance Add/Delete Any Date' },
  { key: 'notifcenter',  label: '🔔 Notifications' },
  { key: 'actlog',       label: '📜 Activity Log' },
  { key: 'inventory',    label: '🥘 Inventory' },
  { key: 'users',        label: '👥 Manage Users' },
];

export const ZONE_LABELS: Record<Zone, string> = {
  RESTAURANT: '🍽️ Restaurant',
  GAMEZONE: '🎮 Gamezone',
};
