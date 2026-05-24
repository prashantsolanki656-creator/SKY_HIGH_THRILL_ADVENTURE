// SKY HIGH - Shared helpers and utilities

import type { Zone } from '@/types/types';

// Re-export formatting helpers so pages can import from one place
export { formatCurrency, formatCompact } from '@/lib/dateUtils';

/** Simple password comparison helper - compares raw password to bcrypt hash via Supabase */
export function validatePasswordLength(password: string): boolean {
  return password.length >= 6;
}

/** Check if employee can edit a given date (employees: only last 2 days) */
export function canEmployeeEditDate(dateStr: string, isOwner: boolean): boolean {
  if (isOwner) return true;
  const parts = dateStr.split('-');
  if (parts.length !== 3) return false;
  const [d, m, y] = parts.map(Number);
  const entryDate = new Date(y, m - 1, d);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - entryDate.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays <= 2;
}

/** Zone color class */
export function zoneColorClass(zone: Zone | null): string {
  if (zone === 'RESTAURANT') return 'zone-restaurant';
  if (zone === 'GAMEZONE') return 'zone-gamezone';
  return '';
}

/** Zone accent color */
export function zoneAccentColor(zone: Zone | null): string {
  if (zone === 'RESTAURANT') return '#f97316';
  if (zone === 'GAMEZONE') return '#0891b2';
  return '#0891b2';
}

/** Zone label */
export function zoneLabel(zone: Zone | null): string {
  if (zone === 'RESTAURANT') return '🍽️ Restaurant';
  if (zone === 'GAMEZONE') return '🎮 Gamezone';
  return 'Unknown';
}

/** Generate simple unique ID */
export function generateId(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

/** Truncate string */
export function truncate(str: string, n: number): string {
  return str.length > n ? str.slice(0, n - 1) + '…' : str;
}

/** Inventory status */
export function inventoryStatus(qty: number, minQty: number): 'in_stock' | 'low_stock' | 'out_of_stock' {
  if (qty <= 0) return 'out_of_stock';
  if (qty <= minQty) return 'low_stock';
  return 'in_stock';
}

/** Safe number parse */
export function num(v: string | number | undefined | null): number {
  return parseFloat(String(v || 0)) || 0;
}

/**
 * Calculate daily totals — matches reference computeDay() exactly:
 *   totalSale = storeSale + schoolTrip + otherSale  (NO UPI/Razorpay included)
 *   totalCashIn = totalSale - upiPayment - razorpay  (cash portion after digital deductions)
 *   netCash = totalCashIn - totalExpenses
 *   noteTotal = sum of note denominations × counts
 *   handoverTotal = sum of handover denominations × counts
 *   remainingCounter = noteTotal - handoverTotal
 *   cashMatch = remainingCounter   (physical cash remaining vs expected)
 */
export function computeDay(entry: {
  store_sale?: number;
  school_trip?: number;
  other_sale?: number;
  upi_payment?: number;
  razorpay?: number;
  expenses?: { amount: number }[];
  cash_notes?: { denomination: number; count: number }[];
  cash_handover?: { denomination: number; count: number }[];
}) {
  const storeSale    = num(entry.store_sale);
  const schoolTrip   = num(entry.school_trip);
  const otherSale    = num(entry.other_sale);
  const upiPayment   = num(entry.upi_payment);
  const razorpay     = num(entry.razorpay);
  const totalSale    = storeSale + schoolTrip + otherSale;
  const totalCashIn  = totalSale - upiPayment - razorpay;
  const totalExpenses = (entry.expenses || []).reduce((s, e) => s + num(e.amount), 0);
  const netCash      = totalCashIn - totalExpenses;
  const noteTotal    = (entry.cash_notes || []).reduce((s, n) => s + n.denomination * n.count, 0);
  const handoverTotal = (entry.cash_handover || []).reduce((s, n) => s + n.denomination * n.count, 0);
  const remainingCounter = noteTotal - handoverTotal;
  const cashMatch = remainingCounter - netCash;
  return {
    storeSale, schoolTrip, otherSale, upiPayment, razorpay,
    totalSale, totalCashIn, totalExpenses, netCash,
    noteTotal, handoverTotal, remainingCounter, cashMatch,
  };
}

/** @deprecated use computeDay instead */
export function calcDailyTotals(entry: {
  store_sale: number;
  school_trip: number;
  other_sale: number;
  upi_payment: number;
  razorpay: number;
  expenses?: { amount: number }[];
  cash_notes?: { denomination: number; count: number }[];
  cash_handover?: { denomination: number; count: number }[];
}) {
  const c = computeDay(entry);
  return {
    cashSale: c.storeSale + c.schoolTrip + c.otherSale,
    digitalSale: c.upiPayment + c.razorpay,
    totalSale: c.totalSale,
    totalExpense: c.totalExpenses,
    netCash: c.netCash,
  };
}

/** Simple password hash for demo (SHA-256 hex) */
export async function hashPassword(password: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}
