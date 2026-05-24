// SKY HIGH - All Supabase DB operations
import supabase from '@/lib/supabase';
import type {
  Zone, User, DailyEntry, Expense, CashNote, CashHandover, Attachment,
  CashbookEntry, CashbookCategory, AdvanceProfile, AdvanceRecord,
  Notification, ChangeRequest, GrantedDate, ActivityLog,
  InventoryItem, InventoryLog,
} from '@/types/types';
import { nowDateTime } from '@/lib/dateUtils';

// ─── AUTH ─────────────────────────────────────────────────────────────────────

export async function loginUser(employeeId: string, password: string) {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('employee_id', employeeId)
    .eq('is_active', true)
    .maybeSingle();

  if (error || !data) throw new Error('Invalid credentials');

  // Compare using bcrypt via edge function
  const resp = await supabase.functions.invoke('verify-password', {
    body: { hash: data.password_hash, password },
  });
  if (resp.error || !resp.data?.valid) throw new Error('Invalid credentials');

  return data as User;
}

export async function getUserById(id: string): Promise<User | null> {
  const { data } = await supabase
    .from('users')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  return data as User | null;
}

export async function getUserByEmployeeId(employeeId: string): Promise<User | null> {
  const { data } = await supabase
    .from('users')
    .select('*')
    .eq('employee_id', employeeId)
    .maybeSingle();
  return data as User | null;
}

// ─── USERS ────────────────────────────────────────────────────────────────────

export async function getUsers(zone: Zone): Promise<User[]> {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('zone', zone)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return Array.isArray(data) ? data as User[] : [];
}

export async function createUser(payload: Partial<User> & { password_hash: string }): Promise<User> {
  const { data, error } = await supabase
    .from('users')
    .insert(payload)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data as User;
}

export async function updateUser(id: string, payload: Partial<User>): Promise<void> {
  const { error } = await supabase.from('users').update(payload).eq('id', id);
  if (error) throw error;
}

export async function deleteUser(id: string): Promise<void> {
  const { error } = await supabase.from('users').delete().eq('id', id);
  if (error) throw error;
}

// ─── DAILY ENTRIES ────────────────────────────────────────────────────────────

export async function getDailyEntry(zone: Zone, date: string): Promise<DailyEntry | null> {
  const { data } = await supabase
    .from('daily_entries')
    .select('*, expenses(*), cash_notes(*), cash_handover(*), attachments(*)')
    .eq('zone', zone)
    .eq('date', date)
    .maybeSingle();
  return data as DailyEntry | null;
}

export async function upsertDailyEntry(
  zone: Zone, date: string,
  payload: Partial<DailyEntry>,
  editBy: string
): Promise<DailyEntry> {
  const { nowDateTime: _nd, ...rest } = { nowDateTime, ...payload };
  const { date: d, time: t } = nowDateTime();
  const upsertPayload = {
    zone, date,
    store_sale: payload.store_sale ?? 0,
    school_trip: payload.school_trip ?? 0,
    other_sale: payload.other_sale ?? 0,
    upi_payment: payload.upi_payment ?? 0,
    razorpay: payload.razorpay ?? 0,
    remark: payload.remark ?? null,
    last_edit_by: editBy,
    last_edit_time: `${d} ${t}`,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from('daily_entries')
    .upsert(upsertPayload, { onConflict: 'zone,date' })
    .select()
    .maybeSingle();
  if (error) throw error;
  return data as DailyEntry;
}

export async function getEntriesRange(zone: Zone, from: string, to: string): Promise<DailyEntry[]> {
  const { data, error } = await supabase
    .from('daily_entries')
    .select('*, expenses(*)')
    .eq('zone', zone)
    .order('date', { ascending: false });
  if (error) throw error;
  return Array.isArray(data) ? data as DailyEntry[] : [];
}

export async function getMonthlyEntries(zone: Zone, month: number, year: number): Promise<DailyEntry[]> {
  const mm = String(month).padStart(2, '0');
  const { data, error } = await supabase
    .from('daily_entries')
    .select('*, expenses(*)')
    .eq('zone', zone)
    .like('date', `%-${mm}-${year}`)
    .order('date', { ascending: true });
  if (error) throw error;
  return Array.isArray(data) ? data as DailyEntry[] : [];
}

// ─── EXPENSES ─────────────────────────────────────────────────────────────────

export async function addExpense(entryId: string, type: string, amount: number): Promise<Expense> {
  const { data, error } = await supabase
    .from('expenses')
    .insert({ entry_id: entryId, type, amount })
    .select()
    .maybeSingle();
  if (error) throw error;
  return data as Expense;
}

export async function removeExpense(id: string): Promise<void> {
  const { error } = await supabase.from('expenses').delete().eq('id', id);
  if (error) throw error;
}

export async function upsertExpenses(entryId: string, expenses: { type: string; amount: number }[]): Promise<void> {
  await supabase.from('expenses').delete().eq('entry_id', entryId);
  if (expenses.length > 0) {
    const { error } = await supabase.from('expenses').insert(
      expenses.map((e) => ({ entry_id: entryId, type: e.type, amount: e.amount }))
    );
    if (error) throw error;
  }
}

// ─── CASH NOTES & HANDOVER ────────────────────────────────────────────────────

export async function upsertCashNotes(entryId: string, notes: { denomination: number; count: number }[]): Promise<void> {
  await supabase.from('cash_notes').delete().eq('entry_id', entryId);
  if (notes.length > 0) {
    const { error } = await supabase.from('cash_notes').insert(
      notes.filter((n) => n.count > 0).map((n) => ({ entry_id: entryId, denomination: n.denomination, count: n.count }))
    );
    if (error) throw error;
  }
}

export async function upsertCashHandover(entryId: string, notes: { denomination: number; count: number }[]): Promise<void> {
  await supabase.from('cash_handover').delete().eq('entry_id', entryId);
  if (notes.length > 0) {
    const { error } = await supabase.from('cash_handover').insert(
      notes.filter((n) => n.count > 0).map((n) => ({ entry_id: entryId, denomination: n.denomination, count: n.count }))
    );
    if (error) throw error;
  }
}

// ─── CASHBOOK ─────────────────────────────────────────────────────────────────

export async function getCashbookEntries(zone: Zone, from?: string, to?: string): Promise<CashbookEntry[]> {
  let query = supabase.from('cashbook_entries').select('*').eq('zone', zone).order('created_at', { ascending: false });
  const { data, error } = await query;
  if (error) throw error;
  return Array.isArray(data) ? data as CashbookEntry[] : [];
}

export async function addCashbookEntry(payload: Omit<CashbookEntry, 'id' | 'created_at'>): Promise<CashbookEntry> {
  const { data, error } = await supabase.from('cashbook_entries').insert(payload).select().maybeSingle();
  if (error) throw error;
  return data as CashbookEntry;
}

export async function updateCashbookEntry(id: string, payload: Partial<CashbookEntry>): Promise<void> {
  const { error } = await supabase.from('cashbook_entries').update(payload).eq('id', id);
  if (error) throw error;
}

export async function deleteCashbookEntry(id: string): Promise<void> {
  const { error } = await supabase.from('cashbook_entries').delete().eq('id', id);
  if (error) throw error;
}

export async function getCashbookCategories(zone: Zone): Promise<CashbookCategory[]> {
  const { data, error } = await supabase.from('cashbook_categories').select('*').eq('zone', zone).order('name');
  if (error) throw error;
  return Array.isArray(data) ? data as CashbookCategory[] : [];
}

export async function addCashbookCategory(zone: Zone, name: string): Promise<CashbookCategory> {
  const { data, error } = await supabase.from('cashbook_categories').insert({ zone, name }).select().maybeSingle();
  if (error) throw error;
  return data as CashbookCategory;
}

export async function updateCashbookCategory(id: string, name: string): Promise<void> {
  const { error } = await supabase.from('cashbook_categories').update({ name }).eq('id', id);
  if (error) throw error;
}

export async function deleteCashbookCategory(id: string): Promise<void> {
  const { error } = await supabase.from('cashbook_categories').delete().eq('id', id);
  if (error) throw error;
}

// ─── ADVANCES ─────────────────────────────────────────────────────────────────

export async function getAdvanceProfiles(zone: Zone): Promise<AdvanceProfile[]> {
  const { data, error } = await supabase
    .from('advance_profiles')
    .select('*')
    .eq('zone', zone)
    .order('name');
  if (error) throw error;
  return Array.isArray(data) ? data as AdvanceProfile[] : [];
}

export async function createAdvanceProfile(payload: Omit<AdvanceProfile, 'id' | 'created_at' | 'total_advance'>): Promise<AdvanceProfile> {
  const { data, error } = await supabase.from('advance_profiles').insert({ ...payload, total_advance: 0 }).select().maybeSingle();
  if (error) throw error;
  return data as AdvanceProfile;
}

export async function getAdvanceRecords(profileId: string): Promise<AdvanceRecord[]> {
  const { data, error } = await supabase
    .from('advance_records')
    .select('*')
    .eq('profile_id', profileId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return Array.isArray(data) ? data as AdvanceRecord[] : [];
}

export async function addAdvanceRecord(payload: Omit<AdvanceRecord, 'id' | 'created_at'>): Promise<AdvanceRecord> {
  const { data, error } = await supabase.from('advance_records').insert(payload).select().maybeSingle();
  if (error) throw error;
  // Update total advance
  const records = await getAdvanceRecords(payload.profile_id);
  const pending = records.filter((r) => !r.is_repaid).reduce((s, r) => s + r.amount, 0) + (data as AdvanceRecord).amount;
  await supabase.from('advance_profiles').update({ total_advance: pending }).eq('id', payload.profile_id);
  return data as AdvanceRecord;
}

export async function markAdvanceRepaid(id: string, profileId: string): Promise<void> {
  const { date, time } = nowDateTime();
  const { error } = await supabase.from('advance_records').update({ is_repaid: true, repaid_at: `${date} ${time}` }).eq('id', id);
  if (error) throw error;
  // Recalculate total
  const records = await getAdvanceRecords(profileId);
  const pending = records.filter((r) => !r.is_repaid).reduce((s, r) => s + r.amount, 0);
  await supabase.from('advance_profiles').update({ total_advance: pending }).eq('id', profileId);
}

export async function deleteAdvanceRecord(id: string, profileId: string): Promise<void> {
  const { error } = await supabase.from('advance_records').delete().eq('id', id);
  if (error) throw error;
  const records = await getAdvanceRecords(profileId);
  const pending = records.filter((r) => !r.is_repaid).reduce((s, r) => s + r.amount, 0);
  await supabase.from('advance_profiles').update({ total_advance: pending }).eq('id', profileId);
}

// ─── NOTIFICATIONS ────────────────────────────────────────────────────────────

export async function getNotifications(zone: Zone): Promise<Notification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('zone', zone)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return Array.isArray(data) ? data as Notification[] : [];
}

export async function createNotification(payload: Omit<Notification, 'id' | 'created_at' | 'is_read'>): Promise<void> {
  await supabase.from('notifications').insert({ ...payload, is_read: false });
}

export async function markAllNotificationsRead(zone: Zone): Promise<void> {
  await supabase.from('notifications').update({ is_read: true }).eq('zone', zone);
}

export async function markNotificationRead(id: string): Promise<void> {
  await supabase.from('notifications').update({ is_read: true }).eq('id', id);
}

export async function clearAllNotifications(zone: Zone): Promise<void> {
  await supabase.from('notifications').delete().eq('zone', zone);
}

// ─── CHANGE REQUESTS ──────────────────────────────────────────────────────────

export async function getChangeRequests(zone: Zone): Promise<ChangeRequest[]> {
  const { data, error } = await supabase
    .from('change_requests')
    .select('*')
    .eq('zone', zone)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return Array.isArray(data) ? data as ChangeRequest[] : [];
}

export async function createChangeRequest(payload: Omit<ChangeRequest, 'id' | 'created_at' | 'status' | 'reviewed_at'>): Promise<ChangeRequest> {
  const { data, error } = await supabase
    .from('change_requests')
    .insert({ ...payload, status: 'PENDING', reviewed_at: null })
    .select().maybeSingle();
  if (error) throw error;
  return data as ChangeRequest;
}

export async function resolveChangeRequest(
  id: string, status: 'APPROVED' | 'REJECTED', zone: Zone,
  userId: string, date: string, ownerName?: string
): Promise<void> {
  const { date: d, time: t } = nowDateTime();
  await supabase.from('change_requests').update({ status, reviewed_at: `${d} ${t}` }).eq('id', id);
  if (status === 'APPROVED') {
    await supabase.from('granted_dates').upsert(
      { zone, user_id: userId, date, granted_at: `${d} ${t}` },
      { onConflict: 'zone,user_id,date' }
    );
  }
  // Notify employee of resolution in real-time via notifications table
  const msg = status === 'APPROVED'
    ? `✅ Your edit request for ${date} was APPROVED by Owner. You can now edit that entry.`
    : `❌ Your edit request for ${date} was REJECTED by Owner. Please contact the owner.`;
  await supabase.from('notifications').insert({
    zone, field: 'Change Request', value: msg,
    date: d, time: t,
    by_name: ownerName || 'Owner',
    by_user_id: 'OWNER',
    type: status === 'APPROVED' ? 'approval' : 'rejection',
    is_read: false,
  });
}

// ─── GRANTED DATES ────────────────────────────────────────────────────────────

export async function getGrantedDates(zone: Zone, userId: string): Promise<GrantedDate[]> {
  const { data } = await supabase.from('granted_dates').select('*').eq('zone', zone).eq('user_id', userId);
  return Array.isArray(data) ? data as GrantedDate[] : [];
}

export async function isDateGranted(zone: Zone, userId: string, date: string): Promise<boolean> {
  const { data } = await supabase
    .from('granted_dates').select('id').eq('zone', zone).eq('user_id', userId).eq('date', date).maybeSingle();
  return !!data;
}

// ─── ACTIVITY LOG ─────────────────────────────────────────────────────────────

export async function getActivityLogs(zone: Zone): Promise<ActivityLog[]> {
  const { data, error } = await supabase
    .from('activity_logs')
    .select('*')
    .eq('zone', zone)
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) throw error;
  return Array.isArray(data) ? data as ActivityLog[] : [];
}

export async function addActivityLog(payload: Omit<ActivityLog, 'id' | 'created_at'>): Promise<void> {
  await supabase.from('activity_logs').insert(payload);
  // Auto-trim: keep last 500
  const { data } = await supabase
    .from('activity_logs').select('id').eq('zone', payload.zone).order('created_at', { ascending: false }).range(500, 10000);
  if (data && data.length > 0) {
    const ids = data.map((d: { id: string }) => d.id);
    await supabase.from('activity_logs').delete().in('id', ids);
  }
}

export async function clearActivityLogs(zone: Zone): Promise<void> {
  await supabase.from('activity_logs').delete().eq('zone', zone);
}

// ─── INVENTORY ────────────────────────────────────────────────────────────────

export async function getInventoryItems(): Promise<InventoryItem[]> {
  const { data, error } = await supabase
    .from('inventory_items')
    .select('*')
    .eq('zone', 'RESTAURANT')
    .order('name');
  if (error) throw error;
  return Array.isArray(data) ? data as InventoryItem[] : [];
}

export async function createInventoryItem(payload: Omit<InventoryItem, 'id' | 'created_at' | 'usage_logs'>): Promise<InventoryItem> {
  const { data, error } = await supabase.from('inventory_items').insert(payload).select().maybeSingle();
  if (error) throw error;
  return data as InventoryItem;
}

export async function updateInventoryItem(id: string, payload: Partial<InventoryItem>): Promise<void> {
  const { error } = await supabase.from('inventory_items').update(payload).eq('id', id);
  if (error) throw error;
}

export async function deleteInventoryItem(id: string): Promise<void> {
  const { error } = await supabase.from('inventory_items').delete().eq('id', id);
  if (error) throw error;
}

export async function restockInventoryItem(id: string, qty: number, updatedBy: string): Promise<void> {
  const { data } = await supabase.from('inventory_items').select('qty').eq('id', id).maybeSingle();
  const current = (data as { qty: number } | null)?.qty ?? 0;
  const { date } = nowDateTime();
  await supabase.from('inventory_items').update({ qty: current + qty, updated_at: date, updated_by: updatedBy }).eq('id', id);
  await supabase.from('inventory_logs').insert({ item_id: id, qty_used: -qty, unit: '', type: 'restock', note: `Restocked +${qty}`, date, used_by: updatedBy });
}

export async function useInventoryItem(id: string, qtyUsed: number, type: string, note: string, usedBy: string): Promise<void> {
  const { data } = await supabase.from('inventory_items').select('qty, unit').eq('id', id).maybeSingle();
  const item = data as { qty: number; unit: string } | null;
  if (!item) throw new Error('Item not found');
  if (item.qty < qtyUsed) throw new Error('Insufficient stock');
  const { date } = nowDateTime();
  await supabase.from('inventory_items').update({ qty: item.qty - qtyUsed, updated_at: date, updated_by: usedBy }).eq('id', id);
  await supabase.from('inventory_logs').insert({ item_id: id, qty_used: qtyUsed, unit: item.unit, type, note, date, used_by: usedBy });
}

export async function getInventoryLogs(itemId: string): Promise<InventoryLog[]> {
  const { data, error } = await supabase
    .from('inventory_logs')
    .select('*')
    .eq('item_id', itemId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return Array.isArray(data) ? data as InventoryLog[] : [];
}
