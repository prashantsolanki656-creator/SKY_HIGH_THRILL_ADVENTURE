import { useState, useEffect, useCallback } from 'react';
import { useAuthStore } from '@/store/authStore';
import { getDailyEntry, getEntriesRange } from '@/services/db';
import { today, getLastNDays, displayDate } from '@/lib/dateUtils';
import { computeDay, formatCurrency, zoneAccentColor } from '@/lib/helpers';
import { exportDashboardPDF } from '@/lib/pdfExport';
import type { DailyEntry } from '@/types/types';
import { DENOMINATIONS } from '@/types/types';
import { useTableRealtime } from '@/hooks/useRealtime';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
} from 'recharts';

function KPI({ icon, label, value, color, bg, border }: { icon:string; label:string; value:number; color:string; bg:string; border:string }) {
  return (
    <div style={{ background:bg, border:`1px solid ${border}`, borderRadius:14, padding:'14px 16px', display:'flex', flexDirection:'column', gap:6 }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
        <span style={{ fontSize:10, fontWeight:800, color, letterSpacing:1.5, textTransform:'uppercase' }}>{label}</span>
        <span style={{ fontSize:20 }}>{icon}</span>
      </div>
      <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:22, fontWeight:800, color:'#0f172a' }}>
        {formatCurrency(value)}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { activeZone } = useAuthStore();
  const accent = zoneAccentColor(activeZone);
  const [selDate, setSelDate] = useState(today());
  const [entry, setEntry] = useState<DailyEntry | null>(null);
  const [chart, setChart] = useState<{ date:string; sale:number; expense:number }[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchEntry = useCallback(async () => {
    if (!activeZone) return;
    setLoading(true);
    const e = await getDailyEntry(activeZone, selDate);
    setEntry(e);
    setLoading(false);
  }, [activeZone, selDate]);

  const fetchChart = useCallback(async () => {
    if (!activeZone) return;
    const days = getLastNDays(7);
    const entries = await getEntriesRange(activeZone, days[0], days[days.length-1]);
    const mapped = days.map(d => {
      const e = entries.find(en => en.date === d);
      if (!e) return { date: d.slice(0,5), sale:0, expense:0 };
      const c = computeDay(e);
      return { date: d.slice(0,5), sale: c.totalSale, expense: c.totalExpenses };
    });
    setChart(mapped);
  }, [activeZone]);

  useEffect(() => { fetchEntry(); fetchChart(); }, [fetchEntry, fetchChart]);
  useTableRealtime('daily_entries', activeZone, () => { fetchEntry(); fetchChart(); });

  const c = entry ? computeDay(entry) : {
    storeSale:0, schoolTrip:0, otherSale:0, upiPayment:0, razorpay:0,
    totalSale:0, totalCashIn:0, totalExpenses:0, netCash:0,
    noteTotal:0, handoverTotal:0, remainingCounter:0, cashMatch:0,
  };
  const expenses = entry?.expenses ?? [];
  const expBreak: Record<string,number> = {};
  expenses.forEach(e => { expBreak[e.type] = (expBreak[e.type]||0) + e.amount; });

  const [dd,mm,yy] = selDate.split('-');
  const dtVal = `${yy}-${mm}-${dd}`;
  const onDate = (e:React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.value) return;
    const [yr,mo,dy] = e.target.value.split('-');
    setSelDate(`${dy}-${mo}-${yr}`);
  };

  const cardSty: React.CSSProperties = { background:'#ffffff', border:'1px solid #e2e8f0', borderRadius:16, boxShadow:'0 2px 10px rgba(15,23,42,0.06)' };

  return (
    <div style={{ padding:'16px 20px', maxWidth:1100, margin:'0 auto' }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:18, flexWrap:'wrap', gap:10 }}>
        <div>
          <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:26, fontWeight:800, color:'#0f172a', letterSpacing:1 }}>📊 Dashboard</div>
          <div style={{ fontSize:13, color:'#64748b' }}>{displayDate(selDate)} · {activeZone === 'RESTAURANT' ? '🍽️ Restaurant' : '🎮 Gamezone'}</div>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <input type="date" value={dtVal} onChange={onDate}
            style={{ background:'#ffffff', border:'1.5px solid #e2e8f0', borderRadius:10, padding:'8px 12px', fontSize:13, color:'#0f172a', outline:'none', fontFamily:"'Exo 2',sans-serif" }} />
          <button onClick={()=>setSelDate(today())}
            style={{ background:'rgba(8,145,178,0.1)', border:'1.5px solid rgba(8,145,178,0.25)', color:'#0891b2', padding:'8px 16px', borderRadius:10, fontSize:13, fontWeight:700, cursor:'pointer' }}>
            Today
          </button>
          <button onClick={()=>exportDashboardPDF(entry, selDate, activeZone, chart)}
            style={{ background:'linear-gradient(135deg,#0891b2,#06b6d4)', border:'none', color:'#ffffff', padding:'8px 16px', borderRadius:10, fontSize:13, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
            📥 PDF
          </button>
        </div>
      </div>

      {/* KPI Grid — 8 cards matching reference */}
      {loading ? (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))', gap:12, marginBottom:18 }}>
          {[...Array(8)].map((_,i)=><div key={i} style={{ ...cardSty, height:88, animation:'pulse 1.5s infinite' }} />)}
        </div>
      ) : (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))', gap:12, marginBottom:18 }}>
          <KPI icon="🏪" label="Store Total Sale"    value={c.storeSale+c.otherSale+c.schoolTrip} color="#0891b2" bg="rgba(8,145,178,0.07)"   border="rgba(8,145,178,0.2)" />
          <KPI icon="💳" label="UPI Payment"          value={c.upiPayment}                          color="#0891b2" bg="rgba(8,145,178,0.04)"   border="rgba(8,145,178,0.15)" />
          <KPI icon="📱" label="Razorpay"              value={c.razorpay}                            color="#0891b2" bg="rgba(8,145,178,0.04)"   border="rgba(8,145,178,0.15)" />
          <KPI icon="🎫" label="School Trip"           value={c.schoolTrip}                          color="#0891b2" bg="rgba(8,145,178,0.04)"   border="rgba(8,145,178,0.15)" />
          <KPI icon="📋" label="Total Expenses"        value={c.totalExpenses}                        color="#f97316" bg="rgba(249,115,22,0.07)" border="rgba(249,115,22,0.2)" />
          <KPI icon="💰" label="Net Cash In Hand"      value={c.netCash}                              color={c.netCash<0?"#ef4444":"#10b981"} bg={c.netCash<0?"rgba(239,68,68,0.07)":"rgba(16,185,129,0.07)"} border={c.netCash<0?"rgba(239,68,68,0.2)":"rgba(16,185,129,0.25)"} />
          <KPI icon="🗒️" label="Total Notes"           value={c.noteTotal}                            color="#f59e0b" bg="rgba(251,191,36,0.08)" border="rgba(251,191,36,0.25)" />
          <KPI icon="💼" label="Cash Handover"         value={c.handoverTotal}                        color="#f97316" bg="rgba(249,115,22,0.05)" border="rgba(249,115,22,0.15)" />
        </div>
      )}

      {/* Cash Summary + Expense Breakdown */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))', gap:14, marginBottom:18 }}>
        {/* Cash Summary */}
        <div style={cardSty}>
          <div style={{ padding:'14px 18px', borderBottom:'1px solid #f1f5f9', display:'flex', alignItems:'center', gap:8 }}>
            <span style={{ fontSize:18 }}>🏦</span>
            <span style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:14, color:'#0f172a', letterSpacing:.5 }}>Cash Summary</span>
            <span style={{ marginLeft:'auto', fontSize:13, fontWeight:700, color:accent }}>{formatCurrency(c.netCash)}</span>
          </div>
          <div style={{ padding:'14px 18px' }}>
            {entry ? [
              { lbl:'Opening Cash',           val: '₹0',                      c:'#64748b' },
              { lbl:'Cash Collected',          val: formatCurrency(c.totalCashIn), c:'#0f172a' },
              { lbl:'Total Notes Counted',     val: formatCurrency(c.noteTotal),   c:'#f59e0b' },
              { lbl:'Cash Handed Over',        val: formatCurrency(c.handoverTotal), c:'#f97316' },
              null,
              { lbl:'✅ Remaining in Counter', val: formatCurrency(c.remainingCounter), c:c.remainingCounter<0?'#ef4444':'#10b981', big:true },
              { lbl:'🔍 Cash Match',           val: formatCurrency(c.cashMatch),    c:Math.abs(c.cashMatch)<1?'#10b981':'#ef4444' },
              ...(entry?.last_edit_by ? [{ lbl:`✏️ Last Edit: ${entry.last_edit_by}`, val:entry.last_edit_time||'', c:'#94a3b8', small:true }] : []),
            ].map((row,i) => row===null
              ? <div key={i} style={{ height:1, background:'#f1f5f9', margin:'6px 0' }} />
              : <div key={(row as {lbl:string}).lbl} style={{ display:'flex', justifyContent:'space-between', padding:'5px 0', borderBottom:'1px solid #f8fafc' }}>
                  <span style={{ fontSize:(row as {small?:boolean}).small?11:12, color:'#64748b' }}>{(row as {lbl:string}).lbl}</span>
                  <span style={{ fontSize:(row as {big?:boolean}).big?14:(row as {small?:boolean}).small?11:12, fontWeight:(row as {big?:boolean}).big?800:700, fontFamily:"'Rajdhani',sans-serif", color:(row as {c:string}).c }}>{(row as {val:string}).val}</span>
                </div>
            ) : <p style={{ fontSize:13, color:'#94a3b8', padding:'8px 0' }}>No entry for this date</p>}
          </div>
        </div>

        {/* Expense Breakdown */}
        <div style={cardSty}>
          <div style={{ padding:'14px 18px', borderBottom:'1px solid #f1f5f9', display:'flex', alignItems:'center', gap:8 }}>
            <span style={{ fontSize:18 }}>📋</span>
            <span style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:14, color:'#0f172a', letterSpacing:.5 }}>Expense Breakdown</span>
            <span style={{ marginLeft:'auto', fontSize:13, fontWeight:700, color:'#ef4444' }}>{formatCurrency(c.totalExpenses)}</span>
          </div>
          <div style={{ padding:'14px 18px' }}>
            {Object.entries(expBreak).filter(([,v])=>v>0).length === 0
              ? <p style={{ fontSize:13, color:'#94a3b8', padding:'8px 0' }}>No expenses for this date</p>
              : <>
                  {Object.entries(expBreak).filter(([,v])=>v>0).map(([t,v]) => (
                    <div key={t} style={{ display:'flex', justifyContent:'space-between', padding:'5px 0', borderBottom:'1px solid #f8fafc' }}>
                      <span style={{ fontSize:12, color:'#64748b' }}>{t}</span>
                      <span style={{ fontSize:12, fontWeight:700, fontFamily:"'Rajdhani',sans-serif", color:'#f97316' }}>{formatCurrency(v)}</span>
                    </div>
                  ))}
                  <div style={{ display:'flex', justifyContent:'space-between', padding:'7px 0', borderTop:'2px solid #f97316', marginTop:4 }}>
                    <span style={{ fontSize:12, fontWeight:800, color:'#f97316' }}>TOTAL</span>
                    <span style={{ fontSize:14, fontWeight:800, fontFamily:"'Rajdhani',sans-serif", color:'#f97316' }}>{formatCurrency(c.totalExpenses)}</span>
                  </div>
                </>
            }
          </div>
        </div>
      </div>

      {/* 7-Day Bar Chart */}
      <div style={{ ...cardSty, padding:20 }}>
        <div style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:14, color:'#0f172a', marginBottom:14 }}>📈 Last 7 Days Overview</div>
        <div style={{ width:'100%', minWidth:0, overflow:'hidden', height:200 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} barGap={2}>
              <XAxis dataKey="date" tick={{ fontSize:11, fill:'#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize:11, fill:'#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={v=>`₹${(v/1000).toFixed(0)}k`} />
              <Tooltip contentStyle={{ background:'#ffffff', border:'1px solid #e2e8f0', borderRadius:10, fontSize:12 }}
                formatter={(val:number, name:string) => [formatCurrency(val), name==='sale'?'Sale':'Expense']} />
              <Bar dataKey="sale"    radius={[4,4,0,0]} fill={accent} />
              <Bar dataKey="expense" radius={[4,4,0,0]} fill="#ef4444" opacity={0.7} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div style={{ display:'flex', gap:16, justifyContent:'center', marginTop:8 }}>
          <span style={{ display:'flex', alignItems:'center', gap:6, fontSize:12, color:'#64748b' }}>
            <span style={{ width:12, height:12, borderRadius:3, background:accent, display:'inline-block' }} /> Sales
          </span>
          <span style={{ display:'flex', alignItems:'center', gap:6, fontSize:12, color:'#64748b' }}>
            <span style={{ width:12, height:12, borderRadius:3, background:'rgba(239,68,68,0.6)', display:'inline-block' }} /> Expenses
          </span>
        </div>
      </div>
    </div>
  );
}
