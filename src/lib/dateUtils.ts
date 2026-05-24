// SKY HIGH - Date + formatting utilities
import { format, parse, parseISO, isValid, differenceInDays } from 'date-fns';

/** Format a Date to DD-MM-YYYY */
export function formatDate(date: Date): string {
  return format(date, 'dd-MM-yyyy');
}

/** Parse DD-MM-YYYY string to Date */
export function parseDate(dateStr: string): Date {
  return parse(dateStr, 'dd-MM-yyyy', new Date());
}

/** Today as DD-MM-YYYY */
export function today(): string {
  return formatDate(new Date());
}

/** Format time HH:mm */
export function formatTime(date: Date): string {
  return format(date, 'HH:mm');
}

/** Now time string */
export function nowTime(): string {
  return formatTime(new Date());
}

/** Current date/time for logging */
export function nowDateTime(): { date: string; time: string } {
  const now = new Date();
  return { date: formatDate(now), time: formatTime(now) };
}

/** Check if a date string (DD-MM-YYYY) is older than N days */
export function isOlderThan(dateStr: string, days: number): boolean {
  const d = parseDate(dateStr);
  if (!isValid(d)) return false;
  return differenceInDays(new Date(), d) > days;
}

/** Format currency */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Format number compact (1234 → ₹1.2K) */
export function formatCompact(amount: number): string {
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}K`;
  return `₹${amount.toFixed(0)}`;
}

/** Get month name */
export function monthName(month: number): string {
  return format(new Date(2024, month - 1, 1), 'MMMM');
}

/** Get last N days as DD-MM-YYYY array */
export function getLastNDays(n: number): string[] {
  const days: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(formatDate(d));
  }
  return days;
}

/** DD-MM-YYYY to display format (e.g. "22 May 2026") */
export function displayDate(dateStr: string): string {
  const d = parseDate(dateStr);
  if (!isValid(d)) return dateStr;
  return format(d, 'd MMM yyyy');
}

/** Get all dates in a month */
export function getDatesInMonth(month: number, year: number): string[] {
  const dates: string[] = [];
  const daysInMonth = new Date(year, month, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    dates.push(formatDate(new Date(year, month - 1, d)));
  }
  return dates;
}

/** Current month and year */
export function currentMonthYear(): { month: number; year: number } {
  const now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}

export { parseISO, isValid };
