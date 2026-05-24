import { useState, useEffect, useCallback } from 'react';
import { useAuthStore } from '@/store/authStore';
import { getMonthlyEntries } from '@/services/db';
import { currentMonthYear, monthName } from '@/lib/dateUtils';
import { num, formatCurrency } from '@/lib/helpers';
import type { DailyEntry } from '@/types/types';
import { EXP_TYPES, MONTH_NAMES } from '@/types/types';
import { exportMonthlySummaryPDF } from '@/lib/pdfExport';

const MONTHS = MONTH_NAMES.map((n, i) => ({ val: i + 1, label: n }));
const YEARS = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

interface MonthCalc {
  storeTotal: number; schoolTotal: number; upiTotal: number; rzpTotal: number;
  expTotal: number; grandTotal: number; grandNet: number;
  expBreak: Record<string, number>; filteredDays: number | null;
}

function computeMonth(entries: DailyEntry[], fromDate?: string, toDate?: string): MonthCalc {
  let storeTotal=0, schoolTotal=0, upiTotal=0, rzpTotal=0, expTotal=0;
  const expBreak: Record<string,number> = {};
  EXP_TYPES.forEach(t => expBreak[t] = 0);
  let filteredDays: number | null = null;
  if (fromDate || toDate) filteredDays = 0;

  entries.forEach(d => {
    if (fromDate || toDate) {
      // date range filter: compare DD-MM-YYYY as date objects
      const parts = d.date.split('-');
      if (parts.length !== 3) return;
      const [dd, mm, yyyy] = parts;
      const dt = `${yyyy}-${mm}-${dd}`;
      if (fromDate && dt < fromDate) return;
      if (toDate   && dt > toDate)   return;
      if (filteredDays !== null) filteredDays++;
    }
    storeTotal  += num(d.store_sale) + num(d.other_sale);
    schoolTotal += num(d.school_trip);
    upiTotal    += num(d.upi_payment);
    rzpTotal    += num(d.razorpay);
    (d.expenses || []).forEach(e => {
      expTotal += num(e.amount);
      if (expBreak[e.type] !== undefined) expBreak[e.type] += num(e.amount);
      else expBreak['Other'] = (expBreak['Other'] || 0) + num(e.amount);
    });
  });
  return { storeTotal, schoolTotal, upiTotal, rzpTotal, expTotal, expBreak, filteredDays,
    grandTotal: storeTotal + schoolTotal, grandNet: storeTotal + schoolTotal - expTotal };
}

const sel: React.CSSProperties = { background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8, padding:'8px 12px', fontSize:13, color:'#0f172a', fontFamily:"'Exo 2',sans-serif", outline:'none', cursor:'pointer' };
const cardSty: React.CSSProperties = { background:'#ffffff', border:'1px solid #e2e8f0', borderRadius:16, boxShadow:'0 2px 10px rgba(15,23,42,0.06)' };

export default function MonthlySummaryPage() {
  const { activeZone } = useAuthStore();
  const { month: curM, year: curY } = currentMonthYear();
  const [month, setMonth] = useState(curM);
  const [year,  setYear]  = useState(curY);
  const [fromDate, setFromDate] = useState('');
  const [toDate,   setToDate]   = useState('');
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchEntries = useCallback(async () => {
    if (!activeZone) return;
    setLoading(true);
    const data = await getMonthlyEntries(activeZone, month, year);
    setEntries(data);
    setLoading(false);
  }, [activeZone, month, year]);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  const m = computeMonth(entries, fromDate || undefined, toDate || undefined);
  const hasRange = !!(fromDate || toDate);
  const activeExp = EXP_TYPES.filter(t => (m.expBreak[t] || 0) > 0);

  return (
    <div style={{ padding:'16px 20px', maxWidth:1000, margin:'0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom:18 }}>
        <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:26, fontWeight:800, color:'#0f172a', letterSpacing:1 }}>📅 Monthly Summary</div>
        <div style={{ fontSize:13, color:'#64748b' }}>{MONTH_NAMES[month-1]} {year}</div>
      </div>

      {/* Controls */}
      <div style={{ ...cardSty, padding:'14px 18px', marginBottom:18, display:'flex', flexWrap:'wrap', gap:12, alignItems:'center' }}>
        <span style={{ fontSize:11, fontWeight:800, color:'#0891b2', letterSpacing:1 }}>📅 PERIOD</span>
        <select value={month} onChange={e=>setMonth(Number(e.target.value))} style={sel}>
          {MONTHS.map(mo=><option key={mo.val} value={mo.val}>{mo.label}</option>)}
        </select>
        <select value={year} onChange={e=>setYear(Number(e.target.value))} style={sel}>
          {YEARS.map(yr=><option key={yr}>{yr}</option>)}
        </select>

        <span style={{ fontSize:11, fontWeight:800, color:'#64748b', letterSpacing:1, marginLeft:8 }}>📆 RANGE</span>
        <input type="date" value={fromDate} onChange={e=>setFromDate(e.target.value)} style={{ ...sel, width:140 }} />
        <span style={{ fontSize:12, color:'#94a3b8' }}>→</span>
        <input type="date" value={toDate}   onChange={e=>setToDate(e.target.value)}   style={{ ...sel, width:140 }} />
        {hasRange && (
          <button onClick={()=>{ setFromDate(''); setToDate(''); }}
            style={{ background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.3)', color:'#ef4444', padding:'6px 12px', borderRadius:7, fontSize:12, fontWeight:700, cursor:'pointer' }}>
            ✕ Clear Range
          </button>
        )}

        {hasRange && (
          <span style={{ background:'rgba(8,145,178,0.1)', border:'1px solid rgba(8,145,178,0.25)', color:'#0891b2', padding:'4px 10px', borderRadius:6, fontSize:11, fontWeight:700 }}>
            {fromDate||'…'} → {toDate||'…'}{m.filteredDays !== null ? ` (${m.filteredDays} days)` : ''}
          </span>
        )}

        {!hasRange && (
          <span style={{ background:'rgba(16,185,129,0.1)', border:'1px solid rgba(16,185,129,0.25)', color:'#10b981', padding:'4px 10px', borderRadius:6, fontSize:11, fontWeight:700, marginLeft:'auto' }}>
            {MONTH_NAMES[month-1]} {year}
          </span>
        )}
        <button onClick={()=>exportMonthlySummaryPDF(m, month, year, activeZone, fromDate, toDate)}
          style={{ background:'linear-gradient(135deg,#0891b2,#06b6d4)', border:'none', color:'#ffffff', padding:'7px 16px', borderRadius:8, fontSize:12, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:6, marginLeft:'auto' }}>
          📥 Download PDF
        </button>
      </div>

      {loading ? (
        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          {[1,2].map(i=><div key={i} style={{ ...cardSty, height:160, animation:'pulse 1.5s infinite' }} />)}
        </div>
      ) : (<>
        {/* Revenue Table */}
        <div style={{ ...cardSty, marginBottom:18, overflow:'hidden' }}>
          <div style={{ padding:'12px 18px', borderBottom:'1px solid #f1f5f9', display:'flex', alignItems:'center', gap:8 }}>
            <span style={{ fontSize:18 }}>💰</span>
            <span style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:14, color:'#0f172a', letterSpacing:.5 }}>Revenue Summary</span>
          </div>
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr style={{ background:'#f8fafc' }}>
                  {['Section','Total (₹)','Expenses (₹)','Net (₹)'].map((h,i)=>
                    <th key={h} style={{ padding:'10px 16px', textAlign:i===0?'left':'right', color:'#64748b', fontWeight:700, fontSize:11, textTransform:'uppercase', letterSpacing:.5, whiteSpace:'nowrap' }}>{h}</th>
                  )}
                </tr>
              </thead>
              <tbody>
                <tr style={{ background:'rgba(16,185,129,0.05)' }}>
                  <td style={{ padding:'10px 16px', color:'#0891b2', fontWeight:600, fontSize:13 }}>Store Total Sale</td>
                  <td style={{ padding:'10px 16px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#10b981' }}>{formatCurrency(m.storeTotal)}</td>
                  <td style={{ padding:'10px 16px', textAlign:'right', color:'#94a3b8', fontSize:12 }}>—</td>
                  <td style={{ padding:'10px 16px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#10b981' }}>{formatCurrency(m.storeTotal)}</td>
                </tr>
                <tr>
                  <td style={{ padding:'10px 16px', color:'#0891b2', fontWeight:600, fontSize:13 }}>School Trip</td>
                  <td style={{ padding:'10px 16px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#10b981' }}>{formatCurrency(m.schoolTotal)}</td>
                  <td style={{ padding:'10px 16px', textAlign:'right', color:'#94a3b8', fontSize:12 }}>—</td>
                  <td style={{ padding:'10px 16px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#10b981' }}>{formatCurrency(m.schoolTotal)}</td>
                </tr>
                <tr style={{ background:'rgba(251,191,36,0.06)' }}>
                  <td style={{ padding:'10px 16px', color:'#0891b2', fontWeight:600, fontSize:13 }}>UPI + Razorpay</td>
                  <td style={{ padding:'10px 16px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:700 }}>{formatCurrency(m.upiTotal+m.rzpTotal)}</td>
                  <td style={{ padding:'10px 16px', textAlign:'right', color:'#94a3b8', fontSize:12 }}>—</td>
                  <td style={{ padding:'10px 16px', textAlign:'right', color:'#94a3b8', fontSize:12 }}>—</td>
                </tr>
                <tr style={{ background:'rgba(249,115,22,0.06)' }}>
                  <td style={{ padding:'10px 16px', color:'#f97316', fontWeight:600, fontSize:13 }}>Total Expenses</td>
                  <td style={{ padding:'10px 16px', textAlign:'right', color:'#94a3b8', fontSize:12 }}>—</td>
                  <td style={{ padding:'10px 16px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#ef4444' }}>{formatCurrency(m.expTotal)}</td>
                  <td style={{ padding:'10px 16px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#ef4444' }}>({formatCurrency(m.expTotal)})</td>
                </tr>
              </tbody>
              <tfoot>
                <tr style={{ background:'#f0f4f8', borderTop:'2px solid #e2e8f0' }}>
                  <td style={{ padding:'12px 16px', fontWeight:800, fontFamily:"'Rajdhani',sans-serif", fontSize:14 }}>
                    GRAND TOTAL{m.filteredDays !== null ? ` (${m.filteredDays} days)` : ''}
                  </td>
                  <td style={{ padding:'12px 16px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:15 }}>{formatCurrency(m.grandTotal)}</td>
                  <td style={{ padding:'12px 16px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:15, color:'#ef4444' }}>{formatCurrency(m.expTotal)}</td>
                  <td style={{ padding:'12px 16px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:15, color:m.grandNet>=0?'#10b981':'#ef4444' }}>{formatCurrency(m.grandNet)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Expense Breakdown Table with % bars */}
        <div style={{ ...cardSty, overflow:'hidden' }}>
          <div style={{ padding:'12px 18px', borderBottom:'1px solid #f1f5f9', display:'flex', alignItems:'center', gap:8 }}>
            <span style={{ fontSize:18 }}>📋</span>
            <span style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:14, color:'#0f172a', letterSpacing:.5 }}>Expense Head-wise Breakdown</span>
            <span style={{ marginLeft:'auto', fontFamily:"'Rajdhani',sans-serif", fontWeight:800, color:'#ef4444' }}>{formatCurrency(m.expTotal)}</span>
          </div>
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr style={{ background:'#f8fafc' }}>
                  {['Expense Type','Amount (₹)','% Share','Bar'].map((h,i)=>
                    <th key={h} style={{ padding:'10px 16px', textAlign:i===0?'left':i===3?'left':'right', color:'#64748b', fontWeight:700, fontSize:11, textTransform:'uppercase', letterSpacing:.5, whiteSpace:'nowrap' }}>{h}</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {EXP_TYPES.map((t, i) => {
                  const v = m.expBreak[t] || 0;
                  const pct = m.expTotal > 0 ? ((v / m.expTotal) * 100).toFixed(1) : '0.0';
                  const barW = m.expTotal > 0 ? (v / m.expTotal * 100) : 0;
                  return (
                    <tr key={t} style={{ background: i%2===0?'rgba(248,250,252,0.8)':'transparent', borderBottom:'1px solid #f1f5f9' }}>
                      <td style={{ padding:'8px 16px', color:'#334155', fontSize:13 }}>{t}</td>
                      <td style={{ padding:'8px 16px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:v>0?'#f59e0b':'#94a3b8', fontSize:13 }}>{formatCurrency(v)}</td>
                      <td style={{ padding:'8px 16px', textAlign:'right', color:'#64748b', fontSize:12 }}>{pct}%</td>
                      <td style={{ padding:'8px 16px', minWidth:100 }}>
                        <div style={{ background:'rgba(226,232,240,0.7)', borderRadius:4, height:8, overflow:'hidden' }}>
                          <div style={{ background:'linear-gradient(90deg,#f59e0b,#fbbf24)', height:'100%', width:`${barW}%`, borderRadius:4, transition:'width .3s' }} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ background:'#f0f4f8', borderTop:'2px solid #f97316' }}>
                  <td style={{ padding:'10px 16px', fontWeight:800, fontFamily:"'Rajdhani',sans-serif" }}>TOTAL</td>
                  <td style={{ padding:'10px 16px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:14, color:'#f97316' }}>{formatCurrency(m.expTotal)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
          {activeExp.length === 0 && (
            <div style={{ padding:'24px', textAlign:'center', color:'#94a3b8', fontSize:13 }}>No expenses recorded for this period</div>
          )}
        </div>
      </>)}
    </div>
  );
}
