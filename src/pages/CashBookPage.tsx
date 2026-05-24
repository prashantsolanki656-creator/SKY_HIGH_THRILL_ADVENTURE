import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuthStore } from '@/store/authStore';
import {
  getCashbookEntries, addCashbookEntry, deleteCashbookEntry,
  getCashbookCategories, addCashbookCategory, addActivityLog,
} from '@/services/db';
import type { CashbookEntry, CashbookCategory } from '@/types/types';
import { today, nowDateTime, displayDate } from '@/lib/dateUtils';
import { formatCurrency } from '@/lib/helpers';
import { useTableRealtime } from '@/hooks/useRealtime';
import { exportCashBookPDF } from '@/lib/pdfExport';

const selSty: React.CSSProperties = {
  background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8,
  padding:'8px 12px', fontSize:13, color:'#0f172a', outline:'none',
  fontFamily:"'Exo 2',sans-serif",
};
const cardSty: React.CSSProperties = {
  background:'#ffffff', border:'1px solid #e2e8f0', borderRadius:16,
  boxShadow:'0 2px 10px rgba(15,23,42,0.06)',
};

export default function CashBookPage() {
  const { activeZone, user } = useAuthStore();
  const [entries, setEntries] = useState<CashbookEntry[]>([]);
  const [cats, setCats]       = useState<CashbookCategory[]>([]);
  const [loading, setLoading]   = useState(true);
  const [tab, setTab]           = useState<'IN' | 'OUT' | 'ALL'>('ALL');
  const [search, setSearch]     = useState('');
  const [showAdd, setShowAdd]   = useState(false);
  const [showCats, setShowCats] = useState(false);
  const [newCat, setNewCat]     = useState('');
  const [form, setForm] = useState({
    type: 'IN' as 'IN' | 'OUT',
    amount: '', category: '', payer: '', note: '', date: today(),
  });

  const fetchData = useCallback(async () => {
    if (!activeZone) return;
    setLoading(true);
    const [e, c] = await Promise.all([
      getCashbookEntries(activeZone),
      getCashbookCategories(activeZone),
    ]);
    setEntries(e); setCats(c);
    setLoading(false);
  }, [activeZone]);

  useEffect(() => { fetchData(); }, [fetchData]);
  useTableRealtime('cashbook_entries', activeZone, fetchData);

  const handleAdd = async () => {
    if (!activeZone || !user || !form.amount || !form.category) {
      toast.error('Fill amount and category'); return;
    }
    try {
      const { date: entryDate, time: entryTime } = nowDateTime();
      await addCashbookEntry({
        zone: activeZone, type: form.type, amount: parseFloat(form.amount) || 0,
        category: form.category, payer: form.payer, note: form.note, date: form.date,
        time: entryTime, added_by: user.name,
      });
      await addActivityLog({ zone:activeZone, user_id:user.employee_id, user_name:user.name,
        action:`Added cashbook ${form.type}`, field:'amount', value:form.amount, date: entryDate, time: entryTime });
      toast.success(`✅ Cash ${form.type} entry added`);
      setShowAdd(false);
      setForm({ type:'IN', amount:'', category:'', payer:'', note:'', date:today() });
      fetchData();
    } catch { toast.error('Failed to add entry'); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this entry?')) return;
    await deleteCashbookEntry(id);
    toast.success('Deleted');
    fetchData();
  };

  const handleAddCat = async () => {
    if (!activeZone || !newCat.trim()) return;
    await addCashbookCategory(activeZone, newCat.trim());
    setNewCat('');
    fetchData();
  };

  const filtered = entries.filter(e => {
    if (tab !== 'ALL' && e.type !== tab) return false;
    if (search) {
      const s = search.toLowerCase();
      if (!(e.category||'').toLowerCase().includes(s) &&
          !(e.payer||'').toLowerCase().includes(s) &&
          !(e.note||'').toLowerCase().includes(s) &&
          !(e.date||'').includes(s)) return false;
    }
    return true;
  });

  const totalIn  = entries.filter(e=>e.type==='IN').reduce((s,e)=>s+e.amount,0);
  const totalOut = entries.filter(e=>e.type==='OUT').reduce((s,e)=>s+e.amount,0);
  const balance  = totalIn - totalOut;

  return (
    <div style={{ padding:'16px 20px', maxWidth:1000, margin:'0 auto' }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:18, flexWrap:'wrap', gap:10 }}>
        <div>
          <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:26, fontWeight:800, color:'#0f172a', letterSpacing:1 }}>📒 Cash Book</div>
          <div style={{ fontSize:13, color:'#64748b' }}>Track all cash in/out transactions</div>
        </div>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          <button onClick={()=>setShowCats(true)}
            style={{ background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:9, padding:'8px 14px', fontSize:13, fontWeight:600, cursor:'pointer', color:'#64748b' }}>
            ⚙️ Categories
          </button>
          <button onClick={()=>exportCashBookPDF(filtered, activeZone, tab)}
            style={{ background:'linear-gradient(135deg,#0891b2,#06b6d4)', border:'none', color:'#ffffff', padding:'8px 16px', borderRadius:9, fontSize:13, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
            📥 PDF
          </button>
          <button onClick={()=>setShowAdd(true)}
            style={{ background:'linear-gradient(135deg,#0891b2,#06b6d4)', border:'none', color:'#ffffff', padding:'8px 18px', borderRadius:9, fontSize:13, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
            <Plus className="w-4 h-4" /> Add Entry
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))', gap:14, marginBottom:18 }}>
        {[
          { lbl:'Total Cash In',  val:totalIn,  icon:'📈', bg:'rgba(16,185,129,0.08)',  brd:'rgba(16,185,129,0.25)', c:'#10b981' },
          { lbl:'Total Cash Out', val:totalOut, icon:'📉', bg:'rgba(249,115,22,0.08)',  brd:'rgba(249,115,22,0.25)', c:'#f97316' },
          { lbl:'Net Balance',    val:balance,  icon:'💰', bg:balance>=0?'rgba(8,145,178,0.08)':'rgba(239,68,68,0.08)', brd:balance>=0?'rgba(8,145,178,0.25)':'rgba(239,68,68,0.25)', c:balance>=0?'#0891b2':'#ef4444' },
        ].map(s=>(
          <div key={s.lbl} style={{ background:s.bg, border:`1px solid ${s.brd}`, borderRadius:14, padding:'14px 18px' }}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:6 }}>
              <span style={{ fontSize:10, fontWeight:800, color:s.c, textTransform:'uppercase', letterSpacing:1 }}>{s.lbl}</span>
              <span style={{ fontSize:22 }}>{s.icon}</span>
            </div>
            <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:22, fontWeight:800, color:s.c }}>{formatCurrency(s.val)}</div>
          </div>
        ))}
      </div>

      {/* Tabs + Search */}
      <div style={{ ...cardSty, padding:'12px 18px', marginBottom:14, display:'flex', flexWrap:'wrap', gap:10, alignItems:'center' }}>
        {(['ALL','IN','OUT'] as const).map(t=>(
          <button key={t} onClick={()=>setTab(t)}
            style={{ padding:'6px 16px', borderRadius:8, fontSize:13, fontWeight:700, cursor:'pointer', border:'none',
              background:tab===t ? (t==='IN'?'rgba(16,185,129,0.15)':t==='OUT'?'rgba(249,115,22,0.15)':'rgba(8,145,178,0.12)') : '#f8fafc',
              color:tab===t ? (t==='IN'?'#10b981':t==='OUT'?'#f97316':'#0891b2') : '#64748b' }}>
            {t==='ALL'?'All Entries':t==='IN'?'📈 Cash In':'📉 Cash Out'}
          </button>
        ))}
        <div style={{ position:'relative', flex:1, minWidth:180 }}>
          <Search style={{ position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', width:14, height:14, color:'#94a3b8' }} />
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search category, payer, note…"
            style={{ width:'100%', background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8, padding:'7px 10px 7px 32px', fontSize:13, color:'#0f172a', outline:'none', boxSizing:'border-box' }} />
        </div>
      </div>

      {/* Entries Table */}
      {loading ? (
        <div style={{ ...cardSty, padding:24, textAlign:'center', color:'#94a3b8' }}>Loading…</div>
      ) : (
        <div style={{ ...cardSty, overflow:'hidden' }}>
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse', minWidth:600 }}>
              <thead>
                <tr style={{ background:'#f8fafc' }}>
                  {['Date','Type','Category','Payer/Note','Amount',''].map((h,i)=>
                    <th key={i} style={{ padding:'10px 14px', textAlign:i===4?'right':i===5?'center':'left', color:'#64748b', fontWeight:700, fontSize:11, textTransform:'uppercase', letterSpacing:.5, whiteSpace:'nowrap' }}>{h}</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filtered.map((e, ri)=>(
                  <tr key={e.id} style={{ background:ri%2===0?'rgba(248,250,252,0.6)':'transparent', borderBottom:'1px solid #f1f5f9' }}>
                    <td style={{ padding:'10px 14px', fontWeight:600, color:'#0891b2', fontFamily:"'Rajdhani',sans-serif", whiteSpace:'nowrap' }}>{e.date}</td>
                    <td style={{ padding:'10px 14px' }}>
                      <span style={{ background:e.type==='IN'?'rgba(16,185,129,0.12)':'rgba(249,115,22,0.12)', color:e.type==='IN'?'#10b981':'#f97316', padding:'3px 10px', borderRadius:6, fontSize:12, fontWeight:700 }}>
                        {e.type==='IN'?'📈 IN':'📉 OUT'}
                      </span>
                    </td>
                    <td style={{ padding:'10px 14px', fontSize:13, color:'#0f172a' }}>{e.category||'—'}</td>
                    <td style={{ padding:'10px 14px', fontSize:12, color:'#64748b', maxWidth:200, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                      {e.payer ? <><b>{e.payer}</b>{e.note?` · ${e.note}`:''}</> : (e.note||'—')}
                    </td>
                    <td style={{ padding:'10px 14px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:15, color:e.type==='IN'?'#10b981':'#f97316' }}>
                      {e.type==='IN'?'+':'-'}{formatCurrency(e.amount)}
                    </td>
                    <td style={{ padding:'10px 14px', textAlign:'center' }}>
                      <button onClick={()=>handleDelete(e.id)}
                        style={{ background:'rgba(239,68,68,0.1)', border:'none', borderRadius:6, padding:'4px 8px', cursor:'pointer', color:'#ef4444' }}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div style={{ padding:32, textAlign:'center', color:'#94a3b8', fontSize:14 }}>No entries found</div>
          )}
        </div>
      )}

      {/* Add Entry Dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg bg-card border-border">
          <DialogHeader>
            <DialogTitle>➕ Add Cash Book Entry</DialogTitle>
          </DialogHeader>
          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
              {(['IN','OUT'] as const).map(t=>(
                <button key={t} onClick={()=>setForm(f=>({...f,type:t}))}
                  style={{ padding:'10px', borderRadius:9, fontWeight:700, fontSize:14, cursor:'pointer', border:'2px solid',
                    borderColor:form.type===t?(t==='IN'?'#10b981':'#f97316'):'#e2e8f0',
                    background:form.type===t?(t==='IN'?'rgba(16,185,129,0.12)':'rgba(249,115,22,0.12)'):'#f8fafc',
                    color:form.type===t?(t==='IN'?'#10b981':'#f97316'):'#64748b' }}>
                  {t==='IN'?'📈 Cash IN':'📉 Cash OUT'}
                </button>
              ))}
            </div>
            {[
              { lbl:'Amount (₹) *', type:'number', val:form.amount, set:(v:string)=>setForm(f=>({...f,amount:v})), ph:'0' },
              { lbl:'Payer / Recipient', type:'text', val:form.payer, set:(v:string)=>setForm(f=>({...f,payer:v})), ph:'Name…' },
              { lbl:'Note', type:'text', val:form.note, set:(v:string)=>setForm(f=>({...f,note:v})), ph:'Optional note…' },
            ].map(f=>(
              <div key={f.lbl}>
                <div style={{ fontSize:11, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:.5, marginBottom:5 }}>{f.lbl}</div>
                <input type={f.type} value={f.val} onChange={e=>f.set(e.target.value)} placeholder={f.ph}
                  style={{ ...selSty, width:'100%', boxSizing:'border-box' }} />
              </div>
            ))}
            <div>
              <div style={{ fontSize:11, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:.5, marginBottom:5 }}>Category *</div>
              <select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))} style={{ ...selSty, width:'100%', boxSizing:'border-box' }}>
                <option value="">Select category…</option>
                {cats.map(c=><option key={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <div style={{ fontSize:11, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:.5, marginBottom:5 }}>Date</div>
              <input type="date" value={(() => { const [dd,mm,yy]=form.date.split('-'); return `${yy}-${mm}-${dd}`; })()}
                onChange={e=>{ if(!e.target.value) return; const [yr,mo,dy]=e.target.value.split('-'); setForm(f=>({...f,date:`${dy}-${mo}-${yr}`})); }}
                style={{ ...selSty, width:'100%', boxSizing:'border-box' }} />
            </div>
            <div style={{ display:'flex', gap:8, justifyContent:'flex-end', marginTop:4 }}>
              <Button variant="outline" onClick={()=>setShowAdd(false)}>Cancel</Button>
              <Button onClick={handleAdd} disabled={!form.amount||!form.category}>Add Entry</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Categories Dialog */}
      <Dialog open={showCats} onOpenChange={setShowCats}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle>⚙️ Manage Categories</DialogTitle>
          </DialogHeader>
          <div style={{ display:'flex', gap:8, marginBottom:12 }}>
            <input value={newCat} onChange={e=>setNewCat(e.target.value)} placeholder="New category name…"
              style={{ ...selSty, flex:1 }} onKeyDown={e=>e.key==='Enter'&&handleAddCat()} />
            <Button onClick={handleAddCat} disabled={!newCat.trim()}>Add</Button>
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:6, maxHeight:300, overflowY:'auto' }}>
            {cats.map(c=>(
              <div key={c.id} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8, padding:'8px 12px' }}>
                <span style={{ fontSize:13, color:'#0f172a' }}>{c.name}</span>
              </div>
            ))}
            {cats.length===0 && <p style={{ fontSize:13, color:'#94a3b8', textAlign:'center' }}>No categories yet</p>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
