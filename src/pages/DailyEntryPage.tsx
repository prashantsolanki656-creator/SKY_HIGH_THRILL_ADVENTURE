import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Trash2, Lock, Send, Zap, CreditCard, ChevronRight, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuthStore } from '@/store/authStore';
import {
  getDailyEntry, upsertDailyEntry, upsertExpenses, upsertCashNotes,
  upsertCashHandover, createChangeRequest, isDateGranted, createNotification, addActivityLog,
  getAdvanceProfiles, addAdvanceRecord,
} from '@/services/db';
import { today, displayDate, nowDateTime } from '@/lib/dateUtils';
import { canEmployeeEditDate, formatCurrency, num } from '@/lib/helpers';
import { exportDailyEntryPDF } from '@/lib/pdfExport';
import type { DailyEntry, AdvanceProfile } from '@/types/types';
import { DENOMINATIONS, EXP_TYPES } from '@/types/types';
import { useTableRealtime } from '@/hooks/useRealtime';
import supabase from '@/lib/supabase';

interface ExpRow { id: string; type: string; amount: string; remark: string }
function gid() { return Math.random().toString(36).slice(2); }

const inpSty: React.CSSProperties = {
  background:'transparent', border:'none', outline:'none',
  color:'#0f172a', fontSize:22, fontWeight:800,
  fontFamily:"'Rajdhani',sans-serif", width:'100%', padding:0,
};
const cardSty: React.CSSProperties = {
  background:'#ffffff', border:'1px solid #e2e8f0', borderRadius:16,
  boxShadow:'0 2px 10px rgba(15,23,42,0.06)',
};

export default function DailyEntryPage() {
  const navigate = useNavigate();
  const { activeZone, user, isOwner } = useAuthStore();
  const [selDate, setSelDate] = useState(today());
  const [entry, setEntry] = useState<DailyEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [showReq, setShowReq] = useState(false);
  const [reqReason, setReqReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Quick Advance shortcut state
  const [advProfiles, setAdvProfiles] = useState<AdvanceProfile[]>([]);
  const [quickAdvEmp, setQuickAdvEmp] = useState('');
  const [quickAdvAmt, setQuickAdvAmt] = useState('');
  const [quickAdvRsn, setQuickAdvRsn] = useState('');
  const [savingAdv, setSavingAdv] = useState(false);
  const hasPendingReqRef = useRef(false);

  const [storeSale, setStoreSale] = useState('');
  const [schoolTrip, setSchoolTrip] = useState('');
  const [otherSale, setOtherSale] = useState('');
  const [upiPay, setUpiPay] = useState('');
  const [razorpay, setRazorpay] = useState('');
  const [remark, setRemark] = useState('');
  const [openingCash, setOpeningCash] = useState('');
  const [exps, setExps] = useState<ExpRow[]>([{ id: gid(), type: EXP_TYPES[0], amount: '', remark: '' }]);
  const [notes, setNotes] = useState<Record<number,string>>(Object.fromEntries(DENOMINATIONS.map(d=>[d,''])));
  const [handover, setHandover] = useState<Record<number,string>>(Object.fromEntries(DENOMINATIONS.map(d=>[d,''])));

  const populate = useCallback((e: DailyEntry | null) => {
    if (!e) {
      setStoreSale(''); setSchoolTrip(''); setOtherSale('');
      setUpiPay(''); setRazorpay(''); setRemark(''); setOpeningCash('');
      setExps([{ id: gid(), type: EXP_TYPES[0], amount: '', remark: '' }]);
      setNotes(Object.fromEntries(DENOMINATIONS.map(d=>[d,''])));
      setHandover(Object.fromEntries(DENOMINATIONS.map(d=>[d,''])));
      return;
    }
    setStoreSale(e.store_sale ? String(e.store_sale) : '');
    setSchoolTrip(e.school_trip ? String(e.school_trip) : '');
    setOtherSale(e.other_sale ? String(e.other_sale) : '');
    setUpiPay(e.upi_payment ? String(e.upi_payment) : '');
    setRazorpay(e.razorpay ? String(e.razorpay) : '');
    setRemark(e.remark || '');
    setExps(e.expenses?.length
      ? e.expenses.map(ex=>({ id: gid(), type: ex.type, amount: String(ex.amount), remark:'' }))
      : [{ id: gid(), type: EXP_TYPES[0], amount: '', remark: '' }]);
    const cn: Record<number,string> = Object.fromEntries(DENOMINATIONS.map(d=>[d,'']));
    (e.cash_notes||[]).forEach(n=>{ cn[n.denomination]=String(n.count); });
    setNotes(cn);
    const ho: Record<number,string> = Object.fromEntries(DENOMINATIONS.map(d=>[d,'']));
    (e.cash_handover||[]).forEach(n=>{ ho[n.denomination]=String(n.count); });
    setHandover(ho);
  }, []);

  const fetchEntry = useCallback(async () => {
    if (!activeZone || !user) return;
    setLoading(true);
    const e = await getDailyEntry(activeZone, selDate);
    setEntry(e); populate(e);
    if (!isOwner()) {
      const base = canEmployeeEditDate(selDate, false);
      if (!base) { const g = await isDateGranted(activeZone, user.employee_id, selDate); setLocked(!g); }
      else setLocked(false);
    } else setLocked(false);
    setLoading(false);
  }, [activeZone, selDate, user, isOwner, populate]);

  useEffect(() => { fetchEntry(); }, [fetchEntry]);
  useTableRealtime('daily_entries', activeZone, fetchEntry);

  // Real-time: unlock immediately when owner grants the date
  useEffect(() => {
    if (!activeZone || !user || isOwner()) return;
    const ch = supabase
      .channel(`granted-dates-${activeZone}-${user.employee_id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'granted_dates',
        filter: `zone=eq.${activeZone}`,
      }, (payload) => {
        const rec = payload.new as { user_id: string; date: string };
        if (rec.user_id === user.employee_id && rec.date === selDate) {
          setLocked(false);
          toast.success('🔓 Owner approved! You can now edit this entry.');
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [activeZone, user, isOwner, selDate]);

  // Load advance profiles for quick-advance shortcut
  useEffect(() => {
    if (!activeZone) return;
    getAdvanceProfiles(activeZone).then(setAdvProfiles);
  }, [activeZone]);

  const handleSave = async () => {
    if (!activeZone || !user || locked) return;
    setSaving(true);
    try {
      const ed = await upsertDailyEntry(activeZone, selDate, {
        store_sale: num(storeSale), school_trip: num(schoolTrip), other_sale: num(otherSale),
        upi_payment: num(upiPay), razorpay: num(razorpay), remark: remark || null,
      }, user.name);
      await Promise.all([
        upsertExpenses(ed.id, exps.filter(e=>e.type&&e.amount).map(e=>({ type:e.type, amount:num(e.amount) }))),
        upsertCashNotes(ed.id, DENOMINATIONS.map(d=>({ denomination:d, count:parseInt(notes[d]||'0')||0 }))),
        upsertCashHandover(ed.id, DENOMINATIONS.map(d=>({ denomination:d, count:parseInt(handover[d]||'0')||0 }))),
      ]);
      const { date, time } = nowDateTime();
      await addActivityLog({ zone:activeZone, user_id:user.employee_id, user_name:user.name, action:'Saved daily entry', field:'date', value:selDate, date, time });
      await createNotification({ zone:activeZone, field:'Daily Entry', value:`${user.name} saved entry for ${selDate}`, date, time, by_name:user.name, by_user_id:user.employee_id, type:'entry' });
      toast.success('✅ Entry saved & synced!');
      fetchEntry();
    } catch { toast.error('Failed to save entry'); }
    finally { setSaving(false); }
  };

  const handleRequest = async () => {
    if (!activeZone || !user || !reqReason.trim()) return;
    setSubmitting(true);
    try {
      await createChangeRequest({ zone:activeZone, requested_by:user.employee_id, requested_by_name:user.name, date:selDate, reason:reqReason });
      const { date, time } = nowDateTime();
      await createNotification({ zone:activeZone, field:'Change Request', value:`${user.name} requested to edit ${selDate}: ${reqReason}`, date, time, by_name:user.name, by_user_id:user.employee_id, type:'change_request' });
      toast.success('Change request submitted!');
      setShowReq(false); setReqReason('');
    } catch { toast.error('Failed to submit request'); }
    finally { setSubmitting(false); }
  };

  const handleQuickAdvance = async () => {
    if (!activeZone || !user || !quickAdvEmp || !quickAdvAmt) {
      toast.error('Select employee and enter amount'); return;
    }
    setSavingAdv(true);
    try {
      const { date: rdate, time: rtime } = nowDateTime();
      await addAdvanceRecord({
        profile_id: quickAdvEmp, zone: activeZone,
        amount: parseFloat(quickAdvAmt) || 0,
        reason: quickAdvRsn || 'Quick advance from Daily Entry',
        date: selDate, time: rtime,
        added_by: user.name, is_repaid: false, repaid_at: null,
      });
      await addActivityLog({ zone: activeZone, user_id: user.employee_id, user_name: user.name,
        action: 'Quick advance added', field: 'amount', value: quickAdvAmt, date: rdate, time: rtime });
      toast.success(`✅ Advance ₹${quickAdvAmt} saved for employee`);
      setQuickAdvAmt(''); setQuickAdvRsn('');
    } catch { toast.error('Failed to save advance'); }
    finally { setSavingAdv(false); }
  };

  const addExp = () => setExps(p=>[...p,{ id:gid(), type:EXP_TYPES[0], amount:'', remark:'' }]);
  const rmExp = (id:string) => setExps(p=>p.filter(e=>e.id!==id));
  const upExp = (id:string, f:keyof ExpRow, v:string) => setExps(p=>p.map(e=>e.id===id?{...e,[f]:v}:e));

  const [d,m,y] = selDate.split('-');
  const dtVal = `${y}-${m}-${d}`;
  const onDate = (e:React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.value) return;
    const [yr,mo,dy] = e.target.value.split('-');
    setSelDate(`${dy}-${mo}-${yr}`);
  };

  // Calculations — exact match to reference computeDay()
  const sN=num(storeSale), scN=num(schoolTrip), oN=num(otherSale);
  const uN=num(upiPay), rN=num(razorpay);
  const totalSale = sN+scN+oN;
  const totalCashIn = totalSale-uN-rN;
  const totalExp = exps.reduce((s,e)=>s+num(e.amount),0);
  const netCash = totalCashIn-totalExp;
  const noteTotal = DENOMINATIONS.reduce((s,dn)=>s+dn*(parseInt(notes[dn]||'0')||0),0);
  const handTotal = DENOMINATIONS.reduce((s,dn)=>s+dn*(parseInt(handover[dn]||'0')||0),0);
  const remaining = noteTotal-handTotal;
  const cashMatch = remaining-netCash;

  const fldBox = (col:string,bord:string,topGrad:string) => ({
    background:`rgba(${col},0.06)`, border:`1px solid rgba(${bord},0.2)`,
    borderRadius:12, padding:'14px 16px', position:'relative' as const, overflow:'hidden' as const,
    '--top-grad': topGrad,
  });

  return (
    <div style={{ padding:'16px', maxWidth:980, margin:'0 auto' }}>
      {/* Date Bar */}
      <div style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap', background:'#ffffff', border:'1px solid #e2e8f0', borderRadius:10, padding:'10px 16px', marginBottom:14 }}>
        <span style={{ fontSize:11, fontWeight:800, color:'#0891b2', letterSpacing:1 }}>📅 DATE</span>
        <input type="date" value={dtVal} onChange={onDate}
          style={{ background:'transparent', border:'none', outline:'none', color:'#0f172a', fontSize:14, fontFamily:"'Exo 2',sans-serif", cursor:'pointer' }} />
        <button onClick={()=>setSelDate(today())}
          style={{ background:'rgba(8,145,178,0.1)', border:'1px solid rgba(8,145,178,0.3)', color:'#0891b2', padding:'4px 12px', borderRadius:6, fontSize:12, fontWeight:700, cursor:'pointer' }}>TODAY</button>
        <span style={{ background:'rgba(8,145,178,0.12)', border:'1px solid rgba(8,145,178,0.3)', color:'#f59e0b', padding:'4px 12px', borderRadius:4, fontSize:11, fontWeight:800, letterSpacing:1 }}>DAILY RECORD</span>
        <span style={{ marginLeft:'auto', fontSize:13, fontWeight:700, color:'#f59e0b' }}>{displayDate(selDate)}</span>
      </div>

      {/* Lock Banner */}
      <AnimatePresence>
        {locked && (
          <motion.div initial={{opacity:0,y:-10}} animate={{opacity:1,y:0}} exit={{opacity:0}}
            style={{ background:'rgba(239,68,68,0.08)', border:'1px solid rgba(239,68,68,0.35)', borderRadius:10, padding:'10px 16px', display:'flex', alignItems:'center', gap:10, flexWrap:'wrap', marginBottom:14 }}>
            <Lock className="w-4 h-4" style={{ color:'#ef4444' }} />
            <span style={{ color:'#ef4444', fontSize:13, fontWeight:700 }}>🔒 This date is locked — more than 2 days ago.</span>
            <button onClick={()=>setShowReq(true)}
              style={{ background:'linear-gradient(135deg,#0891b2,#fcd34d)', border:'none', color:'#0d0b00', padding:'6px 16px', borderRadius:7, fontSize:12, fontWeight:700, cursor:'pointer' }}>
              📩 Request Change to Owner
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          {[1,2,3].map(i=><div key={i} style={{ ...cardSty, height:120, animation:'pulse 1.5s infinite' }} />)}
        </div>
      ) : (<>
        {/* ══ SALES ENTRY CARD ══ */}
        <div style={{ ...cardSty, border:'1px solid rgba(251,191,36,0.25)', padding:0, overflow:'hidden', marginBottom:14 }}>
          <div style={{ background:'linear-gradient(135deg,#fffbeb,#fef9e7)', padding:'16px 22px', borderBottom:'1px solid rgba(251,191,36,0.2)', display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
            <div style={{ display:'flex', alignItems:'center', gap:12 }}>
              <div style={{ width:38, height:38, borderRadius:10, background:'linear-gradient(135deg,#f59e0b,#fcd34d)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:18 }}>💰</div>
              <div>
                <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:17, fontWeight:800, color:'#b45309', letterSpacing:2 }}>SALES ENTRY</div>
                <div style={{ fontSize:10, color:'#64748b', letterSpacing:1.5 }}>DAILY REVENUE RECORD</div>
              </div>
            </div>
          </div>
          <div style={{ padding:'20px 22px' }}>
            {/* Fields */}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))', gap:14, marginBottom:14 }}>
              {[
                { lbl:'🏪 Store Total Sale', col:'16,185,129', bord:'16,185,129', grad:'#10b981,#34d399', val:storeSale, set:setStoreSale, accent:'#10b981' },
                { lbl:'🎫 School Trip',       col:'251,191,36', bord:'251,191,36', grad:'#f59e0b,#fcd34d', val:schoolTrip, set:setSchoolTrip, accent:'#f59e0b' },
                { lbl:'📦 Other Sale',        col:'6,182,212',  bord:'251,191,36', grad:'#fbbf24,#f59e0b', val:otherSale,  set:setOtherSale,  accent:'#64748b' },
                { lbl:'💳 UPI Payment',       col:'139,92,246', bord:'251,191,36', grad:'#a78bfa,#fbbf24', val:upiPay,     set:setUpiPay,     accent:'#7c3aed' },
                { lbl:'📱 Razorpay',          col:'99,102,241', bord:'251,191,36', grad:'#6366f1,#a78bfa', val:razorpay,   set:setRazorpay,   accent:'#4f46e5' },
              ].map(f=>(
                <div key={f.lbl} style={{ background:`rgba(${f.col},0.06)`, border:`1px solid rgba(${f.bord},0.2)`, borderRadius:12, padding:'14px 16px', position:'relative', overflow:'hidden' }}>
                  <div style={{ position:'absolute', top:0, left:0, right:0, height:3, background:`linear-gradient(90deg,${f.grad})` }} />
                  <div style={{ fontSize:10, color:f.accent, fontWeight:700, letterSpacing:1.5, textTransform:'uppercase', marginBottom:8 }}>{f.lbl}</div>
                  <input style={inpSty} type="number" placeholder="0" disabled={locked} value={f.val} onChange={e=>f.set(e.target.value)} />
                  <div style={{ fontSize:11, color:'rgba(100,116,139,0.6)', marginTop:4 }}>₹ Rupees</div>
                </div>
              ))}
              {/* Remark */}
              <div style={{ background:'rgba(251,191,36,0.06)', border:'1px solid rgba(251,191,36,0.2)', borderRadius:12, padding:'14px 16px', position:'relative', overflow:'hidden' }}>
                <div style={{ position:'absolute', top:0, left:0, right:0, height:3, background:'linear-gradient(90deg,#78600a,#fbbf24)' }} />
                <div style={{ fontSize:10, color:'#64748b', fontWeight:700, letterSpacing:1.5, textTransform:'uppercase', marginBottom:8 }}>💬 Remark</div>
                <input style={{ ...inpSty, fontSize:15, fontFamily:"'Exo 2',sans-serif" }} type="text" placeholder="Notes…" disabled={locked} value={remark} onChange={e=>setRemark(e.target.value)} />
              </div>
            </div>

            {/* Summary Strip */}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))', gap:10, marginBottom:18 }}>
              {[
                { lbl:'Total Sales',     val:totalSale,   c:'#10b981', bg:'rgba(16,185,129,0.12)',  brd:'rgba(16,185,129,0.3)' },
                { lbl:'Total Expenses',  val:totalExp,    c:'#f97316', bg:'rgba(249,115,22,0.10)', brd:'rgba(249,115,22,0.3)' },
                { lbl:'UPI + Razorpay',  val:uN+rN,       c:'#818cf8', bg:'rgba(99,102,241,0.10)',  brd:'rgba(99,102,241,0.25)' },
                { lbl:'💰 Net Cash',     val:netCash,     c:netCash<0?'#ef4444':'#f59e0b', bg:'rgba(251,191,36,0.15)', brd:'rgba(251,191,36,0.4)', big:true },
              ].map(s=>(
                <div key={s.lbl} style={{ background:s.bg, border:`1px solid ${s.brd}`, borderRadius:10, padding:'12px 14px', textAlign:'center' }}>
                  <div style={{ fontSize:10, color:s.c, letterSpacing:1, textTransform:'uppercase', fontWeight:700, marginBottom:4 }}>{s.lbl}</div>
                  <div style={{ fontSize:s.big?22:18, fontWeight:800, color:s.c, fontFamily:"'Rajdhani',sans-serif" }}>{formatCurrency(s.val)}</div>
                </div>
              ))}
            </div>

            {/* Save Row */}
            <div style={{ display:'flex', gap:10, alignItems:'center', flexWrap:'wrap' }}>
              {!locked && (
                <button onClick={handleSave} disabled={saving}
                  style={{ background:'linear-gradient(135deg,#10b981,#34d399)', border:'none', color:'#ffffff', padding:'13px 28px', borderRadius:12, fontSize:14, fontWeight:800, cursor:'pointer', fontFamily:"'Exo 2',sans-serif", letterSpacing:1, textTransform:'uppercase', display:'flex', alignItems:'center', gap:8, opacity:saving?0.7:1 }}>
                  {saving ? '⏳ Saving…' : '💾 SAVE & SYNC'}
                </button>
              )}
              <button
                onClick={() => exportDailyEntryPDF(entry, selDate, activeZone, storeSale, schoolTrip, otherSale, upiPay, razorpay, exps, notes, handover)}
                style={{ background:'linear-gradient(135deg,#0891b2,#06b6d4)', border:'none', color:'#ffffff', padding:'13px 20px', borderRadius:12, fontSize:13, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:7, letterSpacing:.5 }}>
                📥 Download PDF
              </button>
              {entry?.last_edit_by && <span style={{ fontSize:11, color:'#64748b' }}>✏️ Last: {entry.last_edit_by} @ {entry.last_edit_time}</span>}
              <span style={{ fontSize:11, color:'#64748b' }}>☁️ Saves to cloud on every save</span>
            </div>
          </div>
        </div>

        {/* ══ 3 NOTE TABLES ══ */}
        <div style={{ marginBottom:14 }}>
          <div style={{ display:'flex', alignItems:'center', gap:12, margin:'0 0 10px' }}>
            <div style={{ width:4, height:28, borderRadius:3, background:'linear-gradient(180deg,#10b981,#34d399)' }} />
            <div>
              <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:16, fontWeight:800, color:'#0f172a', letterSpacing:1 }}>CASH COUNTER</div>
              <div style={{ fontSize:11, color:'#64748b', fontWeight:600 }}>Count notes · Handover · Remaining balance per denomination</div>
            </div>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))', gap:12 }}>
            {/* Count Notes */}
            <div style={{ ...cardSty, overflow:'hidden' }}>
              <div style={{ background:'linear-gradient(135deg,#0891b2,#06b6d4)', padding:'10px 16px', display:'flex', alignItems:'center', gap:8 }}>
                <span style={{ fontSize:16 }}>💵</span>
                <span style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, color:'#ffffff', fontSize:13, letterSpacing:1 }}>Count Notes / Cash</span>
              </div>
              <div style={{ overflowX:'auto' }}>
                <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
                  <thead><tr style={{ background:'#f8fafc' }}>
                    {['Note','No. of Notes','Total (₹)'].map(h=><th key={h} style={{ padding:'7px 10px', textAlign:h==='Note'?'left':'right', color:'#64748b', fontWeight:700, fontSize:10, textTransform:'uppercase', letterSpacing:.5, whiteSpace:'nowrap' }}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {DENOMINATIONS.map(dn=>{
                      const cnt=parseInt(notes[dn]||'0')||0;
                      return <tr key={dn} style={{ borderBottom:'1px solid #f1f5f9' }}>
                        <td style={{ padding:'6px 10px', fontWeight:700, color:'#0891b2', fontFamily:"'Rajdhani',sans-serif" }}>₹{dn}</td>
                        <td style={{ padding:'6px 10px', textAlign:'right' }}>
                          <input type="number" min="0" value={notes[dn]} onChange={e=>setNotes(p=>({...p,[dn]:e.target.value}))} disabled={locked}
                            style={{ width:70, textAlign:'right', background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:6, padding:'3px 6px', fontSize:13, fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#0f172a', outline:'none' }} />
                        </td>
                        <td style={{ padding:'6px 10px', textAlign:'right', fontWeight:700, color:cnt>0?'#0f172a':'#94a3b8', fontFamily:"'Rajdhani',sans-serif" }}>{cnt>0?formatCurrency(dn*cnt):'₹0'}</td>
                      </tr>;
                    })}
                  </tbody>
                  <tfoot><tr style={{ borderTop:'2px solid #0891b2', background:'#f0f9ff' }}>
                    <td colSpan={2} style={{ padding:'8px 10px', fontWeight:800, color:'#0891b2', fontSize:12 }}>Total Notes →</td>
                    <td style={{ padding:'8px 10px', textAlign:'right', fontWeight:800, color:'#0891b2', fontFamily:"'Rajdhani',sans-serif", fontSize:14 }}>{formatCurrency(noteTotal)}</td>
                  </tr></tfoot>
                </table>
              </div>
            </div>

            {/* Cash Handover */}
            <div style={{ ...cardSty, overflow:'hidden' }}>
              <div style={{ background:'linear-gradient(135deg,#f97316,#fb923c)', padding:'10px 16px', display:'flex', alignItems:'center', gap:8 }}>
                <span style={{ fontSize:16 }}>🤝</span>
                <span style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, color:'#ffffff', fontSize:13, letterSpacing:1 }}>Cash Handover</span>
              </div>
              <div style={{ overflowX:'auto' }}>
                <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
                  <thead><tr style={{ background:'#f8fafc' }}>
                    {['Note','No. Handed Over','Amount (₹)'].map(h=><th key={h} style={{ padding:'7px 10px', textAlign:h==='Note'?'left':'right', color:'#64748b', fontWeight:700, fontSize:10, textTransform:'uppercase', letterSpacing:.5, whiteSpace:'nowrap' }}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {DENOMINATIONS.map(dn=>{
                      const cnt=parseInt(handover[dn]||'0')||0;
                      return <tr key={dn} style={{ borderBottom:'1px solid #f1f5f9' }}>
                        <td style={{ padding:'6px 10px', fontWeight:700, color:'#f97316', fontFamily:"'Rajdhani',sans-serif" }}>₹{dn}</td>
                        <td style={{ padding:'6px 10px', textAlign:'right' }}>
                          <input type="number" min="0" value={handover[dn]} onChange={e=>setHandover(p=>({...p,[dn]:e.target.value}))} disabled={locked}
                            style={{ width:70, textAlign:'right', background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:6, padding:'3px 6px', fontSize:13, fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#0f172a', outline:'none' }} />
                        </td>
                        <td style={{ padding:'6px 10px', textAlign:'right', fontWeight:700, color:cnt>0?'#f97316':'#94a3b8', fontFamily:"'Rajdhani',sans-serif" }}>{cnt>0?formatCurrency(dn*cnt):'₹0'}</td>
                      </tr>;
                    })}
                  </tbody>
                  <tfoot><tr style={{ borderTop:'2px solid #f97316', background:'#fff7ed' }}>
                    <td colSpan={2} style={{ padding:'8px 10px', fontWeight:800, color:'#f97316', fontSize:12 }}>Total Handover →</td>
                    <td style={{ padding:'8px 10px', textAlign:'right', fontWeight:800, color:'#f97316', fontFamily:"'Rajdhani',sans-serif", fontSize:14 }}>{formatCurrency(handTotal)}</td>
                  </tr></tfoot>
                </table>
              </div>
            </div>

            {/* Remaining in Counter */}
            <div style={{ ...cardSty, overflow:'hidden' }}>
              <div style={{ background:'linear-gradient(135deg,#10b981,#34d399)', padding:'10px 16px', display:'flex', alignItems:'center', gap:8 }}>
                <span style={{ fontSize:16 }}>🏦</span>
                <span style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, color:'#ffffff', fontSize:13, letterSpacing:1 }}>Remaining in Counter</span>
              </div>
              <div style={{ overflowX:'auto' }}>
                <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
                  <thead><tr style={{ background:'#f8fafc' }}>
                    {['Note','Remaining','Value (₹)'].map(h=><th key={h} style={{ padding:'7px 10px', textAlign:h==='Note'?'left':'right', color:'#64748b', fontWeight:700, fontSize:10, textTransform:'uppercase', letterSpacing:.5, whiteSpace:'nowrap' }}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {DENOMINATIONS.map(dn=>{
                      const nc=parseInt(notes[dn]||'0')||0;
                      const hc=parseInt(handover[dn]||'0')||0;
                      const rc=nc-hc; const rv=rc*dn;
                      return <tr key={dn} style={{ borderBottom:'1px solid #f1f5f9' }}>
                        <td style={{ padding:'6px 10px', fontWeight:700, color:'#10b981', fontFamily:"'Rajdhani',sans-serif" }}>₹{dn}</td>
                        <td style={{ padding:'6px 10px', textAlign:'right', fontWeight:700, color:rc<0?'#ef4444':rc===0?'#94a3b8':'#15803d', fontFamily:"'Rajdhani',sans-serif" }}>{rc}</td>
                        <td style={{ padding:'6px 10px', textAlign:'right', fontWeight:700, color:rv<0?'#ef4444':rv>0?'#15803d':'#94a3b8', fontFamily:"'Rajdhani',sans-serif" }}>{rv!==0?formatCurrency(rv):'₹0'}</td>
                      </tr>;
                    })}
                  </tbody>
                  <tfoot><tr style={{ borderTop:'2px solid #10b981', background:'#f0fdf4' }}>
                    <td colSpan={2} style={{ padding:'8px 10px', fontWeight:800, color:'#10b981', fontSize:12 }}>Total Remaining →</td>
                    <td style={{ padding:'8px 10px', textAlign:'right', fontWeight:800, color:remaining<0?'#ef4444':'#15803d', fontFamily:"'Rajdhani',sans-serif", fontSize:14 }}>{formatCurrency(remaining)}</td>
                  </tr></tfoot>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* ══ CASH IN STORE SUMMARY ══ */}
        <div style={{ ...cardSty, padding:20, marginBottom:14 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
            <div style={{ width:34, height:34, borderRadius:9, background:'rgba(16,185,129,0.15)', display:'flex', alignItems:'center', justifyContent:'center' }}>🏦</div>
            <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:15, fontWeight:800, color:'#10b981', letterSpacing:1 }}>Cash In Store Summary</div>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20 }}>
            <div>
              <div style={{ marginBottom:12 }}>
                <div style={{ fontSize:11, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:1, marginBottom:6 }}>Opening Cash (₹)</div>
                <input type="number" placeholder="₹ 0" value={openingCash} onChange={e=>setOpeningCash(e.target.value)}
                  style={{ width:'100%', background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8, padding:'9px 12px', fontSize:14, color:'#0f172a', fontFamily:"'Exo 2',sans-serif", outline:'none', boxSizing:'border-box' }} />
              </div>
              {[
                { lbl:'Total Notes Counted', val:formatCurrency(noteTotal), c:'#0f172a' },
                { lbl:'Cash Handed Over',    val:formatCurrency(handTotal),   c:'#f97316' },
                'sep',
                { lbl:'✅ Remaining in Counter', val:formatCurrency(remaining),  c:remaining<0?'#ef4444':'#10b981', big:true },
                { lbl:'🔍 Cash Match',           val:formatCurrency(cashMatch),   c:Math.abs(cashMatch)<1?'#10b981':'#ef4444' },
              ].map((row,i)=> row==='sep'
                ? <div key={i} style={{ height:1, background:'linear-gradient(90deg,transparent,#10b981,transparent)', margin:'6px 0' }} />
                : <div key={(row as {lbl:string}).lbl} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'5px 0', borderBottom:'1px solid #f1f5f9' }}>
                    <span style={{ fontSize:12, color:'#64748b' }}>{(row as {lbl:string}).lbl}</span>
                    <span style={{ fontWeight:(row as {big?:boolean}).big?800:700, fontFamily:"'Rajdhani',sans-serif", fontSize:(row as {big?:boolean}).big?15:13, color:(row as {c:string}).c }}>{(row as {val:string}).val}</span>
                  </div>
              )}
            </div>
            <div>
              {[
                { lbl:'Store Sale + Other', val:formatCurrency(sN+oN),         c:'#0f172a' },
                { lbl:'School Trip',        val:formatCurrency(scN),            c:'#0f172a' },
                { lbl:'UPI + Razorpay',     val:formatCurrency(uN+rN),          c:'#f97316' },
                { lbl:'Total Expenses',     val:formatCurrency(totalExp),        c:'#ef4444' },
                'sep',
                { lbl:'💵 Net Cash',        val:formatCurrency(netCash),         c:netCash>=0?'#10b981':'#ef4444', big:true },
              ].map((row,i)=> row==='sep'
                ? <div key={i} style={{ height:1, background:'linear-gradient(90deg,transparent,#10b981,transparent)', margin:'6px 0' }} />
                : <div key={(row as {lbl:string}).lbl} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'5px 0', borderBottom:'1px solid #f1f5f9' }}>
                    <span style={{ fontSize:12, color:'#64748b' }}>{(row as {lbl:string}).lbl}</span>
                    <span style={{ fontWeight:(row as {big?:boolean}).big?800:700, fontFamily:"'Rajdhani',sans-serif", fontSize:(row as {big?:boolean}).big?15:13, color:(row as {c:string}).c }}>{(row as {val:string}).val}</span>
                  </div>
              )}
            </div>
          </div>
        </div>

        {/* ══ EXPENSES ══ */}
        <div style={{ ...cardSty, padding:20, marginBottom:14 }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16, flexWrap:'wrap', gap:8 }}>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <div style={{ width:34, height:34, borderRadius:9, background:'rgba(249,115,22,0.15)', display:'flex', alignItems:'center', justifyContent:'center' }}>📋</div>
              <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:15, fontWeight:800, color:'#f97316', letterSpacing:1 }}>Expenses</div>
            </div>
            {!locked && (
              <button onClick={addExp}
                style={{ background:'rgba(249,115,22,0.12)', border:'1px solid rgba(249,115,22,0.4)', color:'#f97316', padding:'7px 14px', borderRadius:8, fontSize:13, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
                <Plus className="w-3.5 h-3.5" /> Add Expense
              </button>
            )}
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {exps.map(exp=>(
              <div key={exp.id} style={{ background:'rgba(249,115,22,0.04)', border:'1px solid rgba(249,115,22,0.15)', borderRadius:10, padding:'8px 10px' }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:6 }}>
                  <select value={exp.type} onChange={e=>upExp(exp.id,'type',e.target.value)} disabled={locked}
                    style={{ flex:1, background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:7, padding:'7px 10px', fontSize:13, color:'#0f172a', fontFamily:"'Exo 2',sans-serif", outline:'none', cursor:'pointer' }}>
                    {EXP_TYPES.map(t=><option key={t}>{t}</option>)}
                  </select>
                  <input type="number" min="0" placeholder="₹ Amount" value={exp.amount} onChange={e=>upExp(exp.id,'amount',e.target.value)} disabled={locked}
                    style={{ width:110, background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:7, padding:'7px 10px', fontSize:14, fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#0f172a', outline:'none' }} />
                  {!locked && (
                    <button onClick={()=>rmExp(exp.id)}
                      style={{ background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.3)', color:'#ef4444', width:30, height:30, borderRadius:7, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <span style={{ fontSize:11, fontWeight:700, color:'#64748b', letterSpacing:.5, whiteSpace:'nowrap', textTransform:'uppercase' }}>📝 Remark</span>
                  <input type="text" placeholder="Add remark for this expense…" value={exp.remark} onChange={e=>upExp(exp.id,'remark',e.target.value)} disabled={locked}
                    style={{ flex:1, background:'#f8fafc', border:'1px solid rgba(251,191,36,0.3)', borderRadius:7, padding:'6px 10px', fontSize:13, color:'#0f172a', fontFamily:"'Exo 2',sans-serif", outline:'none' }} />
                </div>
              </div>
            ))}
          </div>
          <div style={{ borderTop:'2px solid #f97316', marginTop:10, paddingTop:10, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            <span style={{ fontWeight:800, color:'#f97316', fontSize:13, letterSpacing:1, textTransform:'uppercase' }}>Total Expenses →</span>
            <span style={{ fontWeight:800, color:'#f97316', fontSize:18, fontFamily:"'Rajdhani',sans-serif" }}>{formatCurrency(totalExp)}</span>
          </div>
        </div>
      </>)}

      {/* ══ QUICK ADVANCE SHORTCUT ══ */}
      {(isOwner() || advProfiles.length > 0) && (
        <div style={{ ...cardSty, padding:0, overflow:'hidden', marginTop:14 }}>
          <div style={{ background:'linear-gradient(135deg,#7c3aed,#a78bfa)', padding:'12px 20px', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <Zap style={{ color:'#ffffff', width:16, height:16 }} />
              <span style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, color:'#ffffff', fontSize:14, letterSpacing:1.5 }}>QUICK ADVANCE ENTRY</span>
              <span style={{ background:'rgba(255,255,255,0.2)', color:'#fff', fontSize:9, fontWeight:700, padding:'2px 8px', borderRadius:20, letterSpacing:1 }}>SHORTCUT</span>
            </div>
            <button
              onClick={() => navigate('/advance')}
              style={{ background:'rgba(255,255,255,0.15)', border:'1px solid rgba(255,255,255,0.3)', color:'#fff', padding:'4px 12px', borderRadius:6, fontSize:11, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:4 }}>
              <CreditCard style={{ width:12, height:12 }} /> Full Advances Page <ChevronRight style={{ width:11, height:11 }} />
            </button>
          </div>
          <div style={{ padding:'16px 20px' }}>
            {advProfiles.length === 0 ? (
              <div style={{ textAlign:'center', padding:'12px', color:'#94a3b8', fontSize:13 }}>
                No employee profiles yet.{' '}
                <button onClick={() => navigate('/advance')} style={{ color:'#7c3aed', fontWeight:700, background:'none', border:'none', cursor:'pointer' }}>
                  Add employees in Advance page →
                </button>
              </div>
            ) : (
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))', gap:12, alignItems:'end' }}>
                <div>
                  <div style={{ fontSize:10, fontWeight:700, color:'#7c3aed', letterSpacing:1.5, textTransform:'uppercase', marginBottom:6 }}>👤 Employee</div>
                  <select value={quickAdvEmp} onChange={e=>setQuickAdvEmp(e.target.value)}
                    style={{ width:'100%', background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8, padding:'9px 12px', fontSize:13, color:'#0f172a', outline:'none', fontFamily:"'Exo 2',sans-serif" }}>
                    <option value="">— Select Employee —</option>
                    {advProfiles.map(p=>(
                      <option key={p.id} value={p.id}>{p.name} ({p.employee_id})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <div style={{ fontSize:10, fontWeight:700, color:'#7c3aed', letterSpacing:1.5, textTransform:'uppercase', marginBottom:6 }}>💰 Amount (₹)</div>
                  <input type="number" min="1" placeholder="₹ 0" value={quickAdvAmt} onChange={e=>setQuickAdvAmt(e.target.value)}
                    style={{ width:'100%', background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8, padding:'9px 12px', fontSize:14, fontFamily:"'Rajdhani',sans-serif", fontWeight:700, color:'#0f172a', outline:'none', boxSizing:'border-box' as const }} />
                </div>
                <div>
                  <div style={{ fontSize:10, fontWeight:700, color:'#7c3aed', letterSpacing:1.5, textTransform:'uppercase', marginBottom:6 }}>📝 Reason</div>
                  <input type="text" placeholder="Reason (optional)" value={quickAdvRsn} onChange={e=>setQuickAdvRsn(e.target.value)}
                    style={{ width:'100%', background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8, padding:'9px 12px', fontSize:13, color:'#0f172a', outline:'none', fontFamily:"'Exo 2',sans-serif", boxSizing:'border-box' as const }} />
                </div>
                <div>
                  <button onClick={handleQuickAdvance} disabled={savingAdv || !quickAdvEmp || !quickAdvAmt}
                    style={{ width:'100%', background: savingAdv ? '#9ca3af' : 'linear-gradient(135deg,#7c3aed,#a78bfa)', border:'none', color:'#ffffff', padding:'10px 16px', borderRadius:8, fontSize:13, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:6, opacity: (!quickAdvEmp || !quickAdvAmt) ? 0.6 : 1 }}>
                    {savingAdv ? '⏳ Saving…' : <><CheckCircle2 style={{ width:14, height:14 }} /> Save Advance</>}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Change Request Modal */}
      <Dialog open={showReq} onOpenChange={setShowReq}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg bg-card border-border">
          <DialogHeader>
            <DialogTitle>📩 Request Change to Owner</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Request permission to edit entry for <strong>{displayDate(selDate)}</strong>
            </p>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Reason *</label>
              <textarea className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm resize-none focus:outline-none focus:ring-1 focus:ring-primary"
                rows={3} placeholder="Explain why you need to edit this entry…"
                value={reqReason} onChange={e=>setReqReason(e.target.value)} />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={()=>setShowReq(false)}>Cancel</Button>
              <Button onClick={handleRequest} disabled={submitting||!reqReason.trim()}>
                <Send className="w-3.5 h-3.5 mr-1.5" />
                {submitting ? 'Submitting…' : 'Send Request'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
