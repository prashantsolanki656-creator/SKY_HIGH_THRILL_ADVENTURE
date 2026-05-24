// SKY HIGH Business Hub — PDF Export Utility
// All section-specific PDF generators using jsPDF

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatCurrency } from '@/lib/dateUtils';
import { displayDate } from '@/lib/dateUtils';
import type { DailyEntry, CashbookEntry, AdvanceProfile, AdvanceRecord, InventoryItem } from '@/types/types';
import { DENOMINATIONS, EXP_TYPES } from '@/types/types';
import { computeDay, num } from '@/lib/helpers';
import type { Zone } from '@/types/types';

// ─── Brand colors ────────────────────────────────────────────────────────────
const C = {
  primary:   [8, 145, 178]   as [number,number,number],
  orange:    [249, 115, 22]  as [number,number,number],
  green:     [16, 185, 129]  as [number,number,number],
  red:       [239, 68, 68]   as [number,number,number],
  amber:     [245, 158, 11]  as [number,number,number],
  dark:      [15, 23, 42]    as [number,number,number],
  muted:     [100, 116, 139] as [number,number,number],
  border:    [226, 232, 240] as [number,number,number],
  rowAlt:    [248, 250, 252] as [number,number,number],
  white:     [255, 255, 255] as [number,number,number],
  headerBg:  [15, 23, 42]    as [number,number,number],
};

// ─── Shared helpers ───────────────────────────────────────────────────────────

function zoneLabel(zone: Zone | null) {
  return zone === 'RESTAURANT' ? 'Restaurant' : zone === 'GAMEZONE' ? 'Gamezone' : 'All Zones';
}

function zoneColor(zone: Zone | null): [number,number,number] {
  return zone === 'RESTAURANT' ? C.orange : C.primary;
}

/** Draw the SKY HIGH header band on the current page */
function drawHeader(doc: jsPDF, title: string, subtitle: string, zone: Zone | null) {
  const w = doc.internal.pageSize.getWidth();
  const accent = zoneColor(zone);

  // Dark header band
  doc.setFillColor(...C.headerBg);
  doc.rect(0, 0, w, 28, 'F');

  // Left accent strip
  doc.setFillColor(...accent);
  doc.rect(0, 0, 5, 28, 'F');

  // Logo text
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text('SKY HIGH', 12, 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...accent);
  doc.text('BUSINESS HUB', 12, 16);

  // Section title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text(title, w / 2, 12, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(180, 190, 210);
  doc.text(subtitle, w / 2, 20, { align: 'center' });

  // Zone badge (right)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...accent);
  doc.text(zoneLabel(zone), w - 14, 10, { align: 'right' });

  // Generated timestamp
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(150, 160, 180);
  doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, w - 14, 16, { align: 'right' });
}

/** Draw a footer on all pages */
function addPageNumbers(doc: jsPDF, zone: Zone | null) {
  const pageCount = doc.getNumberOfPages();
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const accent = zoneColor(zone);
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFillColor(...accent);
    doc.rect(0, h - 8, w, 8, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(255, 255, 255);
    doc.text('SKY HIGH Business Hub — Confidential', 10, h - 2.5);
    doc.text(`Page ${i} of ${pageCount}`, w - 10, h - 2.5, { align: 'right' });
  }
}

/** KPI box: draws a titled value card, returns new y */
function kpiBox(
  doc: jsPDF, x: number, y: number, w: number,
  label: string, value: string,
  color: [number,number,number],
  bg: [number,number,number] = C.white
): number {
  const h = 18;
  doc.setFillColor(...bg);
  doc.roundedRect(x, y, w, h, 2, 2, 'F');
  doc.setDrawColor(...C.border);
  doc.roundedRect(x, y, w, h, 2, 2, 'S');

  // Top accent bar
  doc.setFillColor(...color);
  doc.roundedRect(x, y, w, 3, 1, 1, 'F');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...C.muted);
  doc.text(label.toUpperCase(), x + 3, y + 8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...color);
  doc.text(value, x + 3, y + 15);

  return y + h + 3;
}

/** Section subheading row */
function sectionHeading(doc: jsPDF, y: number, label: string, color: [number,number,number] = C.primary): number {
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(color[0], color[1], color[2], 0.08);
  doc.setFillColor(color[0], color[1], color[2]);
  doc.rect(0, y, 5, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...color);
  doc.text(label, 9, y + 5);
  doc.setDrawColor(...C.border);
  doc.line(9, y + 7, w - 10, y + 7);
  return y + 12;
}

// ─── 1. DAILY ENTRY PDF ───────────────────────────────────────────────────────

export function exportDailyEntryPDF(
  entry: DailyEntry | null,
  selDate: string,
  zone: Zone | null,
  storeSale: string,
  schoolTrip: string,
  otherSale: string,
  upiPay: string,
  razorpay: string,
  exps: { type: string; amount: string; remark: string }[],
  notes: Record<number, string>,
  handover: Record<number, string>
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const accent = zoneColor(zone);

  // Calc
  const sN = num(storeSale), scN = num(schoolTrip), oN = num(otherSale);
  const uN = num(upiPay), rN = num(razorpay);
  const totalSale = sN + scN + oN;
  const totalCashIn = totalSale - uN - rN;
  const totalExp = exps.reduce((s, e) => s + num(e.amount), 0);
  const netCash = totalCashIn - totalExp;
  const noteTotal = DENOMINATIONS.reduce((s, dn) => s + dn * (parseInt(notes[dn] || '0') || 0), 0);
  const handTotal = DENOMINATIONS.reduce((s, dn) => s + dn * (parseInt(handover[dn] || '0') || 0), 0);
  const remaining = noteTotal - handTotal;
  const cashMatch = remaining - netCash;

  drawHeader(doc, 'Daily Entry Report', displayDate(selDate), zone);
  let y = 34;

  // ── KPI row ──
  y = sectionHeading(doc, y, 'Sales Summary', accent);
  const kpiW = (w - 20 - 15) / 4;
  const kpis = [
    { lbl: 'Store Total Sale', val: formatCurrency(sN + oN), c: C.green },
    { lbl: 'School Trip',      val: formatCurrency(scN),     c: C.amber },
    { lbl: 'UPI + Razorpay',   val: formatCurrency(uN + rN), c: [99, 102, 241] as [number,number,number] },
    { lbl: 'Net Cash',         val: formatCurrency(netCash), c: netCash < 0 ? C.red : C.green },
  ];
  kpis.forEach((k, i) => kpiBox(doc, 10 + i * (kpiW + 5), y, kpiW, k.lbl, k.val, k.c));
  y += 22;

  // ── Sales detail table ──
  y = sectionHeading(doc, y, 'Revenue Breakdown', accent);
  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: 10 },
    head: [['Field', 'Amount (₹)']],
    body: [
      ['Store Total Sale',  formatCurrency(sN)],
      ['School Trip',       formatCurrency(scN)],
      ['Other Sale',        formatCurrency(oN)],
      ['UPI Payment',       formatCurrency(uN)],
      ['Razorpay',          formatCurrency(rN)],
      ['Total Sale',        formatCurrency(totalSale)],
      ['Cash In (after UPI/RZP)', formatCurrency(totalCashIn)],
      ['Total Expenses',    formatCurrency(totalExp)],
      ['NET CASH IN HAND',  formatCurrency(netCash)],
    ],
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold', fontSize: 8 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    bodyStyles: { textColor: C.dark },
    alternateRowStyles: { fillColor: C.rowAlt },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.row.index === 8 && data.column.index === 1) {
        doc.setTextColor(...(netCash < 0 ? C.red : C.green));
      }
    },
  });
  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // ── Expenses table ──
  const validExps = exps.filter(e => e.type && num(e.amount) > 0);
  if (validExps.length > 0) {
    y = sectionHeading(doc, y, 'Expenses Detail', C.orange);
    autoTable(doc, {
      startY: y,
      margin: { left: 10, right: 10 },
      head: [['#', 'Expense Type', 'Amount (₹)', 'Remark']],
      body: [
        ...validExps.map((e, i) => [String(i + 1), e.type, formatCurrency(num(e.amount)), e.remark || '—']),
        ['', 'TOTAL', formatCurrency(totalExp), ''],
      ],
      styles: { fontSize: 8, cellPadding: 3 },
      headStyles: { fillColor: C.orange, textColor: C.white, fontStyle: 'bold', fontSize: 8 },
      columnStyles: { 2: { halign: 'right', fontStyle: 'bold' } },
      alternateRowStyles: { fillColor: C.rowAlt },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === validExps.length) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [255, 247, 237];
          data.cell.styles.textColor = C.orange;
        }
      },
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  }

  // ── Cash Notes table ──
  y = sectionHeading(doc, y, 'Cash Notes Counter', C.primary);
  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: 10 },
    head: [['Denomination', 'Notes Counted', 'Count Total', 'Handed Over', 'Hand Total', 'Remaining', 'Rem. Value']],
    body: DENOMINATIONS.map(dn => {
      const nc = parseInt(notes[dn] || '0') || 0;
      const hc = parseInt(handover[dn] || '0') || 0;
      const rc = nc - hc;
      return [
        `Rs.${dn}`,
        String(nc),
        formatCurrency(dn * nc),
        String(hc),
        formatCurrency(dn * hc),
        String(rc),
        rc !== 0 ? formatCurrency(dn * rc) : '0',
      ];
    }),
    foot: [['TOTAL', '', formatCurrency(noteTotal), '', formatCurrency(handTotal), '', formatCurrency(remaining)]],
    styles: { fontSize: 7, cellPadding: 2.5 },
    headStyles: { fillColor: C.primary, textColor: C.white, fontStyle: 'bold', fontSize: 7 },
    footStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold', fontSize: 7 },
    columnStyles: { 2: { halign: 'right' }, 4: { halign: 'right' }, 6: { halign: 'right' } },
    alternateRowStyles: { fillColor: C.rowAlt },
  });
  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // ── Cash Summary box ──
  y = sectionHeading(doc, y, 'Cash In Store Summary', C.green);
  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: 10 },
    head: [['Summary Item', 'Value']],
    body: [
      ['Total Notes Counted',    formatCurrency(noteTotal)],
      ['Cash Handed Over',       formatCurrency(handTotal)],
      ['Remaining in Counter',   formatCurrency(remaining)],
      ['Net Cash (calculated)',   formatCurrency(netCash)],
      ['Cash Match (diff)',       formatCurrency(cashMatch)],
    ],
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: C.green, textColor: C.white, fontStyle: 'bold', fontSize: 8 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    alternateRowStyles: { fillColor: C.rowAlt },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 1) {
        const idx = data.row.index;
        if (idx === 4) data.cell.styles.textColor = Math.abs(cashMatch) < 1 ? C.green : C.red;
        if (idx === 2) data.cell.styles.textColor = remaining < 0 ? C.red : C.green;
      }
    },
  });

  if (entry?.last_edit_by) {
    const fy = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...C.muted);
    doc.text(`Last edited by: ${entry.last_edit_by}  at  ${entry.last_edit_time || ''}`, 10, fy);
  }

  addPageNumbers(doc, zone);
  doc.save(`SKY-HIGH_Daily-Entry_${selDate.replace(/-/g, '')}_${zoneLabel(zone)}.pdf`);
}

// ─── 2. DASHBOARD PDF ─────────────────────────────────────────────────────────

export function exportDashboardPDF(
  entry: DailyEntry | null,
  selDate: string,
  zone: Zone | null,
  chartData: { date: string; sale: number; expense: number }[]
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const accent = zoneColor(zone);

  const c = entry ? computeDay(entry) : {
    storeSale: 0, schoolTrip: 0, otherSale: 0, upiPayment: 0, razorpay: 0,
    totalSale: 0, totalCashIn: 0, totalExpenses: 0, netCash: 0,
    noteTotal: 0, handoverTotal: 0, remainingCounter: 0, cashMatch: 0,
  };

  const expenses = entry?.expenses ?? [];
  const expBreak: Record<string, number> = {};
  expenses.forEach(e => { expBreak[e.type] = (expBreak[e.type] || 0) + e.amount; });

  drawHeader(doc, 'Dashboard Report', displayDate(selDate), zone);
  let y = 34;

  // ── 8 KPI cards (2 rows × 4) ──
  y = sectionHeading(doc, y, 'Key Performance Indicators', accent);
  const kpiW = (w - 20 - 15) / 4;
  const kpis8 = [
    { lbl: 'Store Total Sale',  val: formatCurrency(c.storeSale + c.otherSale + c.schoolTrip), c: C.primary },
    { lbl: 'UPI Payment',       val: formatCurrency(c.upiPayment),   c: C.primary },
    { lbl: 'Razorpay',          val: formatCurrency(c.razorpay),     c: C.primary },
    { lbl: 'School Trip',       val: formatCurrency(c.schoolTrip),   c: C.primary },
    { lbl: 'Total Expenses',    val: formatCurrency(c.totalExpenses), c: C.orange },
    { lbl: 'Net Cash In Hand',  val: formatCurrency(c.netCash),      c: c.netCash < 0 ? C.red : C.green },
    { lbl: 'Total Notes',       val: formatCurrency(c.noteTotal),    c: C.amber },
    { lbl: 'Cash Handover',     val: formatCurrency(c.handoverTotal), c: C.orange },
  ];
  kpis8.slice(0, 4).forEach((k, i) => kpiBox(doc, 10 + i * (kpiW + 5), y, kpiW, k.lbl, k.val, k.c));
  y += 22;
  kpis8.slice(4, 8).forEach((k, i) => kpiBox(doc, 10 + i * (kpiW + 5), y, kpiW, k.lbl, k.val, k.c));
  y += 24;

  // ── Cash Summary ──
  y = sectionHeading(doc, y, 'Cash Summary', accent);
  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: w / 2 + 5 },
    head: [['Item', 'Value']],
    body: [
      ['Opening Cash',         'Rs.0'],
      ['Cash Collected',       formatCurrency(c.totalCashIn)],
      ['Total Notes Counted',  formatCurrency(c.noteTotal)],
      ['Cash Handed Over',     formatCurrency(c.handoverTotal)],
      ['Remaining in Counter', formatCurrency(c.remainingCounter)],
      ['Cash Match',           formatCurrency(c.cashMatch)],
    ],
    styles: { fontSize: 7.5, cellPadding: 2.5 },
    headStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold', fontSize: 7.5 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    alternateRowStyles: { fillColor: C.rowAlt },
  });

  // ── Expense Breakdown (right col) ──
  autoTable(doc, {
    startY: y,
    margin: { left: w / 2 + 5, right: 10 },
    head: [['Expense Type', 'Amount']],
    body: Object.entries(expBreak)
      .filter(([, v]) => v > 0)
      .map(([t, v]) => [t, formatCurrency(v)]),
    foot: [['TOTAL', formatCurrency(c.totalExpenses)]],
    styles: { fontSize: 7.5, cellPadding: 2.5 },
    headStyles: { fillColor: C.orange, textColor: C.white, fontStyle: 'bold', fontSize: 7.5 },
    footStyles: { fillColor: [255, 247, 237] as [number,number,number], textColor: C.orange, fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    alternateRowStyles: { fillColor: C.rowAlt },
  });

  const fy = Math.max(
    (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY,
    y
  ) + 6;

  // ── 7-Day chart as table ──
  if (chartData.length > 0) {
    let cy = sectionHeading(doc, fy, 'Last 7 Days Overview', accent);
    autoTable(doc, {
      startY: cy,
      margin: { left: 10, right: 10 },
      head: [['Date', 'Total Sale', 'Expenses', 'Net']],
      body: chartData.map(d => [
        d.date,
        formatCurrency(d.sale),
        formatCurrency(d.expense),
        formatCurrency(d.sale - d.expense),
      ]),
      foot: [[
        'TOTAL',
        formatCurrency(chartData.reduce((s, d) => s + d.sale, 0)),
        formatCurrency(chartData.reduce((s, d) => s + d.expense, 0)),
        formatCurrency(chartData.reduce((s, d) => s + d.sale - d.expense, 0)),
      ]],
      styles: { fontSize: 8, cellPadding: 3 },
      headStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold', fontSize: 8 },
      footStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold' },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right', fontStyle: 'bold' } },
      alternateRowStyles: { fillColor: C.rowAlt },
    });
    cy = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  }

  addPageNumbers(doc, zone);
  doc.save(`SKY-HIGH_Dashboard_${selDate.replace(/-/g, '')}_${zoneLabel(zone)}.pdf`);
}

// ─── 3. MONTHLY SUMMARY PDF ───────────────────────────────────────────────────

interface MonthCalcPDF {
  storeTotal: number; schoolTotal: number; upiTotal: number; rzpTotal: number;
  expTotal: number; grandTotal: number; grandNet: number;
  expBreak: Record<string, number>; filteredDays: number | null;
}

export function exportMonthlySummaryPDF(
  m: MonthCalcPDF,
  month: number,
  year: number,
  zone: Zone | null,
  fromDate: string,
  toDate: string
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const accent = zoneColor(zone);
  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const periodLabel = fromDate || toDate
    ? `${fromDate || '…'} → ${toDate || '…'}${m.filteredDays !== null ? ` (${m.filteredDays} days)` : ''}`
    : `${monthNames[month - 1]} ${year}`;

  drawHeader(doc, 'Monthly Summary Report', periodLabel, zone);
  let y = 34;

  // ── KPI row ──
  y = sectionHeading(doc, y, 'Monthly Totals', accent);
  const kpiW = (w - 20 - 15) / 4;
  [
    { lbl: 'Store Total',    val: formatCurrency(m.storeTotal),  c: C.green },
    { lbl: 'School Trip',    val: formatCurrency(m.schoolTotal), c: C.amber },
    { lbl: 'Total Expenses', val: formatCurrency(m.expTotal),    c: C.orange },
    { lbl: 'Grand Net',      val: formatCurrency(m.grandNet),    c: m.grandNet < 0 ? C.red : C.green },
  ].forEach((k, i) => kpiBox(doc, 10 + i * (kpiW + 5), y, kpiW, k.lbl, k.val, k.c));
  y += 24;

  // ── Revenue Summary Table ──
  y = sectionHeading(doc, y, 'Revenue Summary', C.green);
  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: 10 },
    head: [['Section', 'Total (Rs.)', 'Expenses (Rs.)', 'Net (Rs.)']],
    body: [
      ['Store Total Sale', formatCurrency(m.storeTotal),  '—', formatCurrency(m.storeTotal)],
      ['School Trip',      formatCurrency(m.schoolTotal), '—', formatCurrency(m.schoolTotal)],
      ['UPI + Razorpay',   formatCurrency(m.upiTotal + m.rzpTotal), '—', '—'],
      ['Total Expenses',   '—', formatCurrency(m.expTotal), `(${formatCurrency(m.expTotal)})`],
    ],
    foot: [[
      `GRAND TOTAL${m.filteredDays !== null ? ` (${m.filteredDays} days)` : ''}`,
      formatCurrency(m.grandTotal),
      formatCurrency(m.expTotal),
      formatCurrency(m.grandNet),
    ]],
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold', fontSize: 8 },
    footStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold', fontSize: 9 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right', fontStyle: 'bold' } },
    alternateRowStyles: { fillColor: C.rowAlt },
  });
  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // ── Expense Head-wise Breakdown ──
  y = sectionHeading(doc, y, 'Expense Head-wise Breakdown', C.orange);
  const expRows = EXP_TYPES.map(t => {
    const v = m.expBreak[t] || 0;
    const pct = m.expTotal > 0 ? ((v / m.expTotal) * 100).toFixed(1) : '0.0';
    return [t, formatCurrency(v), `${pct}%`];
  });
  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: 10 },
    head: [['Expense Type', 'Amount (Rs.)', '% Share']],
    body: expRows,
    foot: [['TOTAL', formatCurrency(m.expTotal), '100%']],
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: C.orange, textColor: C.white, fontStyle: 'bold', fontSize: 8 },
    footStyles: { fillColor: [255, 247, 237] as [number,number,number], textColor: C.orange, fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' }, 2: { halign: 'right' } },
    alternateRowStyles: { fillColor: C.rowAlt },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 1) {
        const v = m.expBreak[EXP_TYPES[data.row.index]] || 0;
        if (v > 0) data.cell.styles.textColor = C.amber;
        else data.cell.styles.textColor = C.muted;
      }
    },
  });

  addPageNumbers(doc, zone);
  doc.save(`SKY-HIGH_Monthly-Summary_${monthNames[month-1]}-${year}_${zoneLabel(zone)}.pdf`);
}

// ─── 4. HISTORY PDF ───────────────────────────────────────────────────────────

export function exportHistoryPDF(
  entries: DailyEntry[],
  zone: Zone | null,
  fromDate: string,
  toDate: string
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const accent = zoneColor(zone);
  const rangeLabel = fromDate || toDate ? `${fromDate || '…'} → ${toDate || '…'}` : `All Records (${entries.length})`;

  drawHeader(doc, 'History Report', rangeLabel, zone);
  let y = 34;

  // Grand totals
  let gtSale = 0, gtSchool = 0, gtUpi = 0, gtRzp = 0, gtExp = 0, gtNet = 0;
  entries.forEach(e => {
    const c = computeDay(e);
    gtSale   += c.storeSale + c.otherSale;
    gtSchool += c.schoolTrip;
    gtUpi    += c.upiPayment;
    gtRzp    += c.razorpay;
    gtExp    += c.totalExpenses;
    gtNet    += c.netCash;
  });

  // ── KPI strip ──
  y = sectionHeading(doc, y, `Period Totals  —  ${entries.length} entries`, accent);
  const kpiW = (w - 20 - 20) / 5;
  [
    { lbl: 'Total Store Sale', val: formatCurrency(gtSale),   c: C.primary },
    { lbl: 'School Trip',      val: formatCurrency(gtSchool), c: C.amber },
    { lbl: 'UPI',              val: formatCurrency(gtUpi),    c: [99,102,241] as [number,number,number] },
    { lbl: 'Expenses',         val: formatCurrency(gtExp),    c: C.orange },
    { lbl: 'Net Cash',         val: formatCurrency(gtNet),    c: gtNet < 0 ? C.red : C.green },
  ].forEach((k, i) => kpiBox(doc, 10 + i * (kpiW + 5), y, kpiW, k.lbl, k.val, k.c));
  y += 24;

  // ── Main history table ──
  y = sectionHeading(doc, y, 'Entry Log', accent);
  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: 10 },
    head: [['Date', 'Edited By', 'Store Sale', 'School Trip', 'UPI', 'Razorpay', 'Expenses', 'Net Cash', 'Remark']],
    body: entries.map(e => {
      const c = computeDay(e);
      return [
        e.date,
        e.last_edit_by || '—',
        formatCurrency(c.storeSale + c.otherSale),
        formatCurrency(c.schoolTrip),
        formatCurrency(c.upiPayment),
        formatCurrency(c.razorpay),
        formatCurrency(c.totalExpenses),
        formatCurrency(c.netCash),
        e.remark || '—',
      ];
    }),
    foot: [[
      `GRAND TOTAL (${entries.length} days)`, '',
      formatCurrency(gtSale), formatCurrency(gtSchool),
      formatCurrency(gtUpi),  formatCurrency(gtRzp),
      formatCurrency(gtExp),  formatCurrency(gtNet), '',
    ]],
    styles: { fontSize: 7, cellPadding: 2 },
    headStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold', fontSize: 7 },
    footStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold', fontSize: 7 },
    columnStyles: {
      2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' },
      5: { halign: 'right' }, 6: { halign: 'right' }, 7: { halign: 'right', fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: C.rowAlt },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 7) {
        const e = entries[data.row.index];
        if (e) {
          const net = computeDay(e).netCash;
          data.cell.styles.textColor = net < 0 ? C.red : C.green;
        }
      }
    },
  });

  addPageNumbers(doc, zone);
  const fn = fromDate ? `${fromDate}_${toDate || 'all'}` : 'all';
  doc.save(`SKY-HIGH_History_${fn.replace(/-/g,'')}_${zoneLabel(zone)}.pdf`);
}

// ─── 5. CASH BOOK PDF ─────────────────────────────────────────────────────────

export function exportCashBookPDF(
  entries: CashbookEntry[],
  zone: Zone | null,
  tab: 'IN' | 'OUT' | 'ALL'
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const accent = zoneColor(zone);

  const totalIn  = entries.filter(e => e.type === 'IN' ).reduce((s, e) => s + e.amount, 0);
  const totalOut = entries.filter(e => e.type === 'OUT').reduce((s, e) => s + e.amount, 0);
  const balance  = totalIn - totalOut;

  drawHeader(doc, 'Cash Book Report', `Tab: ${tab}  —  ${entries.length} entries`, zone);
  let y = 34;

  // ── KPI strip ──
  y = sectionHeading(doc, y, 'Summary', accent);
  const w = doc.internal.pageSize.getWidth();
  const kpiW = (w - 20 - 10) / 3;
  [
    { lbl: 'Total Cash IN',  val: formatCurrency(totalIn),  c: C.green },
    { lbl: 'Total Cash OUT', val: formatCurrency(totalOut), c: C.red },
    { lbl: 'Balance',        val: formatCurrency(balance),  c: balance < 0 ? C.red : C.primary },
  ].forEach((k, i) => kpiBox(doc, 10 + i * (kpiW + 5), y, kpiW, k.lbl, k.val, k.c));
  y += 24;

  // ── Entries Table ──
  y = sectionHeading(doc, y, 'Transactions', accent);
  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: 10 },
    head: [['Date', 'Type', 'Category', 'Payer / Party', 'Amount (Rs.)', 'Note', 'Added By']],
    body: entries.map(e => [
      e.date,
      e.type,
      e.category,
      e.payer || '—',
      formatCurrency(e.amount),
      e.note || '—',
      e.added_by || '—',
    ]),
    foot: [['', '', '', 'TOTAL IN', formatCurrency(totalIn), '', ''],
           ['', '', '', 'TOTAL OUT', formatCurrency(totalOut), '', ''],
           ['', '', '', 'BALANCE', formatCurrency(balance), '', '']],
    styles: { fontSize: 7.5, cellPadding: 2.5 },
    headStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold', fontSize: 7.5 },
    footStyles: { fontStyle: 'bold', fontSize: 7.5 },
    columnStyles: { 4: { halign: 'right', fontStyle: 'bold' } },
    alternateRowStyles: { fillColor: C.rowAlt },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 1) {
        data.cell.styles.textColor = data.cell.text[0] === 'IN' ? C.green : C.red;
        data.cell.styles.fontStyle = 'bold';
      }
      if (data.section === 'foot') {
        if (data.row.index === 0) data.cell.styles.textColor = C.green;
        if (data.row.index === 1) data.cell.styles.textColor = C.red;
        if (data.row.index === 2) data.cell.styles.textColor = balance < 0 ? C.red : C.primary;
      }
    },
  });

  addPageNumbers(doc, zone);
  doc.save(`SKY-HIGH_CashBook_${tab}_${zoneLabel(zone)}_${new Date().toISOString().slice(0,10)}.pdf`);
}

// ─── 6. ADVANCE PDF ───────────────────────────────────────────────────────────

export function exportAdvancePDF(
  profiles: AdvanceProfile[],
  records: AdvanceRecord[],
  selectedProfile: AdvanceProfile | null,
  zone: Zone | null
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const accent = zoneColor(zone);
  const title = selectedProfile ? `Advance — ${selectedProfile.name}` : 'Advance Management';
  const subtitle = selectedProfile ? `ID: ${selectedProfile.employee_id}  ·  ${selectedProfile.role || 'Staff'}` : `${profiles.length} employees`;

  drawHeader(doc, title, subtitle, zone);
  let y = 34;

  if (selectedProfile) {
    // ── Single employee view ──
    const totalDue  = records.filter(r => !r.is_repaid).reduce((s, r) => s + r.amount, 0);
    const totalPaid = records.filter(r =>  r.is_repaid).reduce((s, r) => s + r.amount, 0);

    y = sectionHeading(doc, y, 'Employee Overview', accent);
    const kpiW = (w - 20 - 10) / 3;
    [
      { lbl: 'Total Advance', val: formatCurrency(selectedProfile.total_advance), c: C.orange },
      { lbl: 'Repaid',        val: formatCurrency(totalPaid),                     c: C.green },
      { lbl: 'Pending',       val: formatCurrency(totalDue),                      c: C.red },
    ].forEach((k, i) => kpiBox(doc, 10 + i * (kpiW + 5), y, kpiW, k.lbl, k.val, k.c));
    y += 24;

    y = sectionHeading(doc, y, 'Advance Records', accent);
    autoTable(doc, {
      startY: y,
      margin: { left: 10, right: 10 },
      head: [['Date', 'Amount (Rs.)', 'Reason', 'Added By', 'Status', 'Repaid At']],
      body: records.map(r => [
        displayDate(r.date),
        formatCurrency(r.amount),
        r.reason || '—',
        r.added_by || '—',
        r.is_repaid ? 'Repaid' : 'Pending',
        r.repaid_at || '—',
      ]),
      foot: [
        ['TOTAL DUE',  '', formatCurrency(totalDue),  '', '', ''],
        ['TOTAL PAID', '', formatCurrency(totalPaid), '', '', ''],
      ],
      styles: { fontSize: 8, cellPadding: 3 },
      headStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold', fontSize: 8 },
      footStyles: { fontStyle: 'bold', fontSize: 8 },
      columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
      alternateRowStyles: { fillColor: C.rowAlt },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 4) {
          const rec = records[data.row.index];
          if (rec) data.cell.styles.textColor = rec.is_repaid ? C.green : C.orange;
          data.cell.styles.fontStyle = 'bold';
        }
        if (data.section === 'foot') {
          data.cell.styles.textColor = data.row.index === 0 ? C.red : C.green;
        }
      },
    });
  } else {
    // ── All profiles overview ──
    const totalAdvance = profiles.reduce((s, p) => s + p.total_advance, 0);

    y = sectionHeading(doc, y, 'All Employees Overview', accent);
    const kpiW = (w - 20 - 5) / 2;
    [
      { lbl: 'Total Employees', val: String(profiles.length),     c: C.primary },
      { lbl: 'Total Advance Due', val: formatCurrency(totalAdvance), c: C.orange },
    ].forEach((k, i) => kpiBox(doc, 10 + i * (kpiW + 5), y, kpiW, k.lbl, k.val, k.c));
    y += 24;

    y = sectionHeading(doc, y, 'Employee Summary Table', accent);
    autoTable(doc, {
      startY: y,
      margin: { left: 10, right: 10 },
      head: [['#', 'Employee ID', 'Name', 'Role', 'Total Advance (Rs.)']],
      body: profiles.map((p, i) => [
        String(i + 1),
        p.employee_id,
        p.name,
        p.role || 'Staff',
        formatCurrency(p.total_advance),
      ]),
      foot: [['', '', 'TOTAL', '', formatCurrency(totalAdvance)]],
      styles: { fontSize: 8, cellPadding: 3 },
      headStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold', fontSize: 8 },
      footStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold', fontSize: 9 },
      columnStyles: { 4: { halign: 'right', fontStyle: 'bold', textColor: C.orange } },
      alternateRowStyles: { fillColor: C.rowAlt },
    });
  }

  addPageNumbers(doc, zone);
  const name = selectedProfile ? selectedProfile.name.replace(/\s/g, '-') : 'all';
  doc.save(`SKY-HIGH_Advance_${name}_${zoneLabel(zone)}.pdf`);
}

// ─── 7. INVENTORY PDF ────────────────────────────────────────────────────────

export function exportInventoryPDF(
  items: InventoryItem[],
  zone: Zone | null,
  statusFilter: string
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const accent = zoneColor(zone);

  const getStatus = (item: InventoryItem): 'OUT' | 'LOW' | 'OK' => {
    if (item.qty <= 0) return 'OUT';
    if (item.qty <= (item.min_qty || 5)) return 'LOW';
    return 'OK';
  };

  const outItems  = items.filter(i => getStatus(i) === 'OUT').length;
  const lowItems  = items.filter(i => getStatus(i) === 'LOW').length;
  const okItems   = items.filter(i => getStatus(i) === 'OK').length;
  const totalValue = items.reduce((s, i) => s + i.qty * (i.cost_per_unit || 0), 0);

  drawHeader(doc, 'Inventory Report', `Filter: ${statusFilter}  —  ${items.length} items`, zone);
  let y = 34;

  // ── KPI row ──
  y = sectionHeading(doc, y, 'Stock Overview', accent);
  const kpiW = (w - 20 - 15) / 4;
  [
    { lbl: 'Total Items',  val: String(items.length), c: C.primary },
    { lbl: 'Out of Stock', val: String(outItems),     c: C.red },
    { lbl: 'Low Stock',    val: String(lowItems),     c: C.orange },
    { lbl: 'Total Value',  val: formatCurrency(totalValue), c: C.green },
  ].forEach((k, i) => kpiBox(doc, 10 + i * (kpiW + 5), y, kpiW, k.lbl, k.val, k.c));
  y += 24;

  // ── Inventory Table ──
  y = sectionHeading(doc, y, 'Item List', accent);
  autoTable(doc, {
    startY: y,
    margin: { left: 10, right: 10 },
    head: [['#', 'Name', 'Category', 'Qty', 'Unit', 'Min Qty', 'Cost/Unit', 'Total Value', 'Status', 'Updated By', 'Updated At']],
    body: items.map((item, idx) => {
      const status = getStatus(item);
      return [
        String(idx + 1),
        item.name,
        item.category || 'General',
        String(item.qty),
        item.unit,
        String(item.min_qty || 5),
        formatCurrency(item.cost_per_unit || 0),
        formatCurrency(item.qty * (item.cost_per_unit || 0)),
        status,
        item.updated_by || '—',
        item.updated_at ? new Date(item.updated_at).toLocaleDateString('en-IN') : '—',
      ];
    }),
    foot: [['', '', 'TOTAL', String(items.reduce((s, i) => s + i.qty, 0)), '', '', '', formatCurrency(totalValue), '', '', '']],
    styles: { fontSize: 6.5, cellPadding: 2 },
    headStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold', fontSize: 6.5 },
    footStyles: { fillColor: C.headerBg, textColor: C.white, fontStyle: 'bold', fontSize: 6.5 },
    columnStyles: {
      3:  { halign: 'right', fontStyle: 'bold' },
      6:  { halign: 'right' },
      7:  { halign: 'right', fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: C.rowAlt },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 8) {
        const item = items[data.row.index];
        if (item) {
          const st = getStatus(item);
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = st === 'OUT' ? C.red : st === 'LOW' ? C.orange : C.green;
        }
      }
    },
  });

  // ── Status summary at bottom ──
  const fy = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...C.muted);
  doc.text(
    `Summary: ${okItems} OK  |  ${lowItems} Low Stock  |  ${outItems} Out of Stock  |  Total Value: ${formatCurrency(totalValue)}`,
    10, fy
  );

  addPageNumbers(doc, zone);
  doc.save(`SKY-HIGH_Inventory_${statusFilter}_${zoneLabel(zone)}_${new Date().toISOString().slice(0,10)}.pdf`);
}
