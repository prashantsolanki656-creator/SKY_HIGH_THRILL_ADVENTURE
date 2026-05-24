import { useState, useEffect, useCallback } from 'react';
import { Search, ChevronDown, ChevronUp } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { getEntriesRange } from '@/services/db';
import { computeDay, formatCurrency } from '@/lib/helpers';
import { displayDate } from '@/lib/dateUtils';
import type { DailyEntry } from '@/types/types';
import { exportHistoryPDF } from '@/lib/pdfExport';

const PAGE_SIZE = 25;

export default function HistoryPage() {
  const { activeZone } = useAuthStore();
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);

  const fetchEntries = useCallback(async () => {
    if (!activeZone) return;
    setLoading(true);
    const data = await getEntriesRange(activeZone, '', '');
    setEntries(data);
    setLoading(false);
  }, [activeZone]);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  const filtered = entries.filter(e => {
    if (search) {
      const s = search.toLowerCase();
      if (!e.date.includes(s) && !(e.remark||'').toLowerCase().includes(s) && !(e.last_edit_by||'').toLowerCase().includes(s)) return false;
    }
    if (fromDate || toDate) {
      const [dd,mm,yyyy] = e.date.split('-');
      const dt = `${yyyy}-${mm}-${dd}`;
      if (fromDate && dt < fromDate) return false;
      if (toDate   && dt > toDate)   return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);

  // Grand totals
  let gtSale=0, gtSchool=0, gtUpi=0, gtRzp=0, gtExp=0, gtNet=0;
  filtered.forEach(e => {
    const c = computeDay(e);
    gtSale   += c.storeSale + c.otherSale;
    gtSchool += c.schoolTrip;
    gtUpi    += c.upiPayment;
    gtRzp    += c.razorpay;
    gtExp    += c.totalExpenses;
    gtNet    += c.netCash;
  });

  const cardSty: React.CSSProperties = { background:'#ffffff', border:'1px solid #e2e8f0', borderRadius:16, boxShadow:'0 2px 10px rgba(15,23,42,0.06)' };
  const selSty: React.CSSProperties = { background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8, padding:'7px 10px', fontSize:12, color:'#0f172a', outline:'none' };

  return (
    <div style={{ padding:'16px 20px', maxWidth:1200, margin:'0 auto' }}>
      {/* Header */}
      <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:26, fontWeight:800, color:'#0f172a', letterSpacing:1, marginBottom:6 }}>📋 History</div>
      <div style={{ fontSize:13, color:'#64748b', marginBottom:18 }}>Date-wise entry log — {filtered.length} records</div>

      {/* Filters */}
      <div style={{ ...cardSty, padding:'12px 18px', marginBottom:16, display:'flex', flexWrap:'wrap', gap:10, alignItems:'center' }}>
        <div style={{ position:'relative', flex:1, minWidth:180 }}>
          <Search style={{ position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', width:14, height:14, color:'#94a3b8' }} />
          <input value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}
            placeholder="Search date, remark, editor…"
            style={{ width:'100%', background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8, padding:'7px 10px 7px 32px', fontSize:13, color:'#0f172a', outline:'none', boxSizing:'border-box' }} />
        </div>
        <span style={{ fontSize:11, fontWeight:700, color:'#64748b' }}>📆 FROM</span>
        <input type="date" value={fromDate} onChange={e=>{setFromDate(e.target.value);setPage(1);}} style={selSty} />
        <span style={{ fontSize:11, fontWeight:700, color:'#64748b' }}>TO</span>
        <input type="date" value={toDate}   onChange={e=>{setToDate(e.target.value);setPage(1);}}   style={selSty} />
        {(fromDate||toDate) && (
          <button onClick={()=>{setFromDate('');setToDate('');setPage(1);}}
            style={{ background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.3)', color:'#ef4444', padding:'6px 12px', borderRadius:7, fontSize:12, fontWeight:700, cursor:'pointer' }}>
            ✕ Clear
          </button>
        )}
        <button onClick={()=>exportHistoryPDF(filtered, activeZone, fromDate, toDate)}
          style={{ background:'linear-gradient(135deg,#0891b2,#06b6d4)', border:'none', color:'#ffffff', padding:'6px 16px', borderRadius:8, fontSize:12, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:6, marginLeft:'auto' }}>
          📥 Download PDF
        </button>
      </div>

      {/* Table */}
      {loading ? (
        <div style={{ ...cardSty, padding:24, textAlign:'center', color:'#94a3b8', fontSize:14 }}>Loading…</div>
      ) : (
        <div style={{ ...cardSty, overflow:'hidden' }}>
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse', minWidth:800 }}>
              <thead>
                <tr style={{ background:'#f8fafc' }}>
                  {['Date','By','Store Sale','School Trip','UPI','Razorpay','Expenses','Net Cash','Remark',''].map((h,i)=>
                    <th key={i} style={{ padding:'10px 14px', textAlign:i===0||i===1||i===8||i===9?'left':'right', color:'#64748b', fontWeight:700, fontSize:11, textTransform:'uppercase', letterSpacing:.5, whiteSpace:'nowrap' }}>{h}</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {paged.map((e, ri) => {
                  const c = computeDay(e);
                  const isOpen = expanded === e.id;
                  const expBreak: Record<string,number> = {};
                  (e.expenses||[]).forEach(ex=>{ expBreak[ex.type]=(expBreak[ex.type]||0)+ex.amount; });
                  return (<>
                    <tr key={e.id} style={{ background:ri%2===0?'rgba(248,250,252,0.6)':'transparent', borderBottom:'1px solid #f1f5f9', cursor:'pointer' }}
                        onClick={()=>setExpanded(isOpen?null:e.id)}>
                      <td style={{ padding:'10px 14px', fontWeight:700, color:'#0891b2', fontFamily:"'Rajdhani',sans-serif", whiteSpace:'nowrap' }}>{e.date}</td>
                      <td style={{ padding:'10px 14px', fontSize:12, color:'#64748b', whiteSpace:'nowrap' }}>{e.last_edit_by||'—'}</td>
                      <td style={{ padding:'10px 14px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#0f172a' }}>{formatCurrency(c.storeSale+c.otherSale)}</td>
                      <td style={{ padding:'10px 14px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#f59e0b' }}>{formatCurrency(c.schoolTrip)}</td>
                      <td style={{ padding:'10px 14px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", color:'#7c3aed' }}>{formatCurrency(c.upiPayment)}</td>
                      <td style={{ padding:'10px 14px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", color:'#4f46e5' }}>{formatCurrency(c.razorpay)}</td>
                      <td style={{ padding:'10px 14px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#ef4444' }}>{formatCurrency(c.totalExpenses)}</td>
                      <td style={{ padding:'10px 14px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:c.netCash<0?'#ef4444':'#10b981', fontSize:14 }}>{formatCurrency(c.netCash)}</td>
                      <td style={{ padding:'10px 14px', maxWidth:160, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', fontSize:12, color:'#64748b' }}>{e.remark||'—'}</td>
                      <td style={{ padding:'10px 14px' }}>
                        {isOpen ? <ChevronUp className="w-4 h-4" style={{ color:'#94a3b8' }} /> : <ChevronDown className="w-4 h-4" style={{ color:'#94a3b8' }} />}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr key={`${e.id}-exp`} style={{ background:'rgba(248,250,252,0.9)' }}>
                        <td colSpan={10} style={{ padding:'12px 24px' }}>
                          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))', gap:16 }}>
                            {/* Expenses detail */}
                            {(e.expenses||[]).length > 0 && (
                              <div>
                                <div style={{ fontSize:11, fontWeight:800, color:'#f97316', letterSpacing:1, textTransform:'uppercase', marginBottom:8 }}>📋 Expenses</div>
                                {(e.expenses||[]).map((ex,xi)=>(
                                  <div key={xi} style={{ display:'flex', justifyContent:'space-between', padding:'3px 0', borderBottom:'1px solid #f1f5f9', fontSize:12 }}>
                                    <span style={{ color:'#64748b' }}>{ex.type}</span>
                                    <span style={{ fontWeight:700, color:'#f97316', fontFamily:"'Rajdhani',sans-serif" }}>{formatCurrency(ex.amount)}</span>
                                  </div>
                                ))}
                                <div style={{ display:'flex', justifyContent:'space-between', padding:'5px 0', fontWeight:800, fontSize:12, color:'#f97316' }}>
                                  <span>Total →</span><span style={{ fontFamily:"'Rajdhani',sans-serif" }}>{formatCurrency(c.totalExpenses)}</span>
                                </div>
                              </div>
                            )}
                            {/* Cash Notes detail */}
                            {(e.cash_notes||[]).filter(n=>n.count>0).length > 0 && (
                              <div>
                                <div style={{ fontSize:11, fontWeight:800, color:'#0891b2', letterSpacing:1, textTransform:'uppercase', marginBottom:8 }}>💵 Cash Notes</div>
                                {(e.cash_notes||[]).filter(n=>n.count>0).map((n,ni)=>(
                                  <div key={ni} style={{ display:'flex', justifyContent:'space-between', padding:'3px 0', fontSize:12 }}>
                                    <span style={{ color:'#64748b' }}>₹{n.denomination} × {n.count}</span>
                                    <span style={{ fontWeight:700, fontFamily:"'Rajdhani',sans-serif" }}>{formatCurrency(n.denomination*n.count)}</span>
                                  </div>
                                ))}
                                <div style={{ display:'flex', justifyContent:'space-between', padding:'5px 0', fontWeight:800, fontSize:12, color:'#0891b2' }}>
                                  <span>Notes Total →</span>
                                  <span style={{ fontFamily:"'Rajdhani',sans-serif" }}>{formatCurrency(c.noteTotal)}</span>
                                </div>
                              </div>
                            )}
                            {/* Summary */}
                            <div>
                              <div style={{ fontSize:11, fontWeight:800, color:'#10b981', letterSpacing:1, textTransform:'uppercase', marginBottom:8 }}>📊 Summary</div>
                              {[
                                { lbl:'Total Sale', val:formatCurrency(c.totalSale), c:'#10b981' },
                                { lbl:'Cash In', val:formatCurrency(c.totalCashIn), c:'#0891b2' },
                                { lbl:'Net Cash', val:formatCurrency(c.netCash), c:c.netCash<0?'#ef4444':'#10b981' },
                                { lbl:'Handover', val:formatCurrency(c.handoverTotal), c:'#f97316' },
                                { lbl:'Remaining', val:formatCurrency(c.remainingCounter), c:'#15803d' },
                              ].map(r=>(
                                <div key={r.lbl} style={{ display:'flex', justifyContent:'space-between', padding:'3px 0', fontSize:12 }}>
                                  <span style={{ color:'#64748b' }}>{r.lbl}</span>
                                  <span style={{ fontWeight:700, color:r.c, fontFamily:"'Rajdhani',sans-serif" }}>{r.val}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>);
                })}
              </tbody>
              {/* Grand Totals row */}
              <tfoot>
                <tr style={{ background:'#f0f4f8', borderTop:'2px solid #e2e8f0' }}>
                  <td style={{ padding:'10px 14px', fontWeight:800, fontFamily:"'Rajdhani',sans-serif", fontSize:13 }} colSpan={2}>GRAND TOTAL ({filtered.length} days)</td>
                  <td style={{ padding:'10px 14px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:800, color:'#0f172a' }}>{formatCurrency(gtSale)}</td>
                  <td style={{ padding:'10px 14px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:800, color:'#f59e0b' }}>{formatCurrency(gtSchool)}</td>
                  <td style={{ padding:'10px 14px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#7c3aed' }}>{formatCurrency(gtUpi)}</td>
                  <td style={{ padding:'10px 14px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#4f46e5' }}>{formatCurrency(gtRzp)}</td>
                  <td style={{ padding:'10px 14px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:800, color:'#ef4444' }}>{formatCurrency(gtExp)}</td>
                  <td style={{ padding:'10px 14px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:14, color:gtNet<0?'#ef4444':'#10b981' }}>{formatCurrency(gtNet)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>

          {filtered.length === 0 && (
            <div style={{ padding:32, textAlign:'center', color:'#94a3b8', fontSize:14 }}>No entries found</div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div style={{ padding:'12px 18px', borderTop:'1px solid #f1f5f9', display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:8 }}>
              <span style={{ fontSize:12, color:'#64748b' }}>Page {page} of {totalPages} · {filtered.length} records</span>
              <div style={{ display:'flex', gap:6 }}>
                <button onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page===1}
                  style={{ background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:7, padding:'5px 12px', fontSize:12, cursor:'pointer', color:page===1?'#94a3b8':'#0f172a' }}>← Prev</button>
                <button onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={page===totalPages}
                  style={{ background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:7, padding:'5px 12px', fontSize:12, cursor:'pointer', color:page===totalPages?'#94a3b8':'#0f172a' }}>Next →</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
