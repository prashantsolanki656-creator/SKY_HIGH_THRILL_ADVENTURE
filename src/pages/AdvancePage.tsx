import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, CheckCircle, ChevronLeft, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuthStore } from '@/store/authStore';
import {
  getAdvanceProfiles, createAdvanceProfile, getAdvanceRecords,
  addAdvanceRecord, markAdvanceRepaid, deleteAdvanceRecord, addActivityLog,
} from '@/services/db';
import type { AdvanceProfile, AdvanceRecord } from '@/types/types';
import { today, nowDateTime, displayDate } from '@/lib/dateUtils';
import { formatCurrency } from '@/lib/helpers';
import { useTableRealtime } from '@/hooks/useRealtime';
import { exportAdvancePDF } from '@/lib/pdfExport';

const selSty: React.CSSProperties = {
  background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8,
  padding:'8px 12px', fontSize:13, color:'#0f172a', outline:'none',
  fontFamily:"'Exo 2',sans-serif", width:'100%', boxSizing:'border-box' as const,
};
const cardSty: React.CSSProperties = {
  background:'#ffffff', border:'1px solid #e2e8f0', borderRadius:16,
  boxShadow:'0 2px 10px rgba(15,23,42,0.06)',
};

export default function AdvancePage() {
  const { activeZone, user } = useAuthStore();
  const [profiles, setProfiles] = useState<AdvanceProfile[]>([]);
  const [sel, setSel]           = useState<AdvanceProfile | null>(null);
  const [records, setRecords]   = useState<AdvanceRecord[]>([]);
  const [loading, setLoading]   = useState(true);
  const [recLoading, setRecLoading] = useState(false);
  const [showAddProfile, setShowAddProfile] = useState(false);
  const [showAddRecord,  setShowAddRecord]  = useState(false);
  const [newProfile, setNewProfile] = useState({ employee_id:'', name:'', role:'' });
  const [newRecord,  setNewRecord]  = useState({ amount:'', reason:'' });
  const [filter, setFilter] = useState<'ALL'|'PENDING'|'REPAID'>('ALL');

  const fetchProfiles = useCallback(async () => {
    if (!activeZone) return;
    setLoading(true);
    const data = await getAdvanceProfiles(activeZone);
    setProfiles(data);
    setLoading(false);
  }, [activeZone]);

  const fetchRecords = useCallback(async (profileId: string) => {
    setRecLoading(true);
    const data = await getAdvanceRecords(profileId);
    setRecords(data);
    setRecLoading(false);
  }, []);

  useEffect(() => { fetchProfiles(); }, [fetchProfiles]);
  useEffect(() => { if (sel) fetchRecords(sel.id); }, [sel, fetchRecords]);
  useTableRealtime('advance_profiles', activeZone, fetchProfiles);

  const handleAddProfile = async () => {
    if (!activeZone || !newProfile.name || !newProfile.employee_id) {
      toast.error('Fill Employee ID and Name'); return;
    }
    await createAdvanceProfile({ zone:activeZone, employee_id:newProfile.employee_id, name:newProfile.name, role:newProfile.role });
    toast.success('Profile created');
    setShowAddProfile(false);
    setNewProfile({ employee_id:'', name:'', role:'' });
    fetchProfiles();
  };

  const handleAddRecord = async () => {
    if (!activeZone || !user || !sel || !newRecord.amount) {
      toast.error('Fill amount'); return;
    }
    const { date: rdate, time: rtime } = nowDateTime();
    await addAdvanceRecord({ profile_id:sel.id, zone:activeZone, amount:parseFloat(newRecord.amount)||0, reason:newRecord.reason, date:today(), time:rtime, added_by:user.name, is_repaid:false, repaid_at:null });
    const { date, time } = nowDateTime();
    await addActivityLog({ zone:activeZone, user_id:user.employee_id, user_name:user.name, action:'Added advance', field:'amount', value:newRecord.amount, date, time });
    toast.success('Advance record added');
    setShowAddRecord(false);
    setNewRecord({ amount:'', reason:'' });
    fetchRecords(sel.id);
    fetchProfiles();
  };

  const handleRepaid = async (recordId: string) => {
    if (!sel) return;
    await markAdvanceRepaid(recordId, sel.id);
    toast.success('Marked as repaid');
    fetchRecords(sel.id);
    fetchProfiles();
  };

  const handleDeleteRecord = async (recordId: string) => {
    if (!confirm('Delete this record?')) return;
    await deleteAdvanceRecord(recordId, sel?.id ?? '');
    toast.success('Deleted');
    if (sel) fetchRecords(sel.id);
    fetchProfiles();
  };

  const filteredRecords = records.filter(r => filter==='ALL' || (filter==='PENDING' ? !r.is_repaid : r.is_repaid));

  // KPIs across all profiles
  const totalDue  = profiles.reduce((s,p)=>s+(p.total_advance||0),0);
  const totalPaid = 0; // total_repaid not stored at profile level

  // Per-profile totals
  const profilePending = (p: AdvanceProfile) => (p.total_advance||0);

  // Record-level
  const recTotalDue  = records.filter(r=>!r.is_repaid).reduce((s,r)=>s+r.amount,0);
  const recTotalPaid = records.filter(r=>r.is_repaid).reduce((s,r)=>s+r.amount,0);

  return (
    <div style={{ padding:'16px 20px', maxWidth:1100, margin:'0 auto' }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:18, flexWrap:'wrap', gap:10 }}>
        <div>
          <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:26, fontWeight:800, color:'#0f172a', letterSpacing:1 }}>💼 Advance Management</div>
          <div style={{ fontSize:13, color:'#64748b' }}>Track employee salary advances</div>
        </div>
        <button onClick={()=>setShowAddProfile(true)}
          style={{ background:'linear-gradient(135deg,#0891b2,#06b6d4)', border:'none', color:'#ffffff', padding:'9px 18px', borderRadius:9, fontSize:13, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
          <UserPlus className="w-4 h-4" /> Add Employee
        </button>
        <button onClick={()=>exportAdvancePDF(profiles, records, sel, activeZone)}
          style={{ background:'linear-gradient(135deg,#10b981,#34d399)', border:'none', color:'#ffffff', padding:'9px 18px', borderRadius:9, fontSize:13, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
          📥 PDF
        </button>
      </div>

      {/* Global KPIs */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))', gap:14, marginBottom:20 }}>
        {[
          { lbl:'Total Due',      val:totalDue,              bg:'rgba(249,115,22,0.08)',  brd:'rgba(249,115,22,0.25)',  c:'#f97316',  icon:'💰' },
          { lbl:'Total Paid',     val:totalPaid,             bg:'rgba(16,185,129,0.08)',  brd:'rgba(16,185,129,0.25)', c:'#10b981', icon:'✅' },
          { lbl:'Net Remaining',  val:totalDue-totalPaid,    bg:((totalDue-totalPaid)>0?'rgba(239,68,68,0.08)':'rgba(16,185,129,0.08)'),  brd:((totalDue-totalPaid)>0?'rgba(239,68,68,0.25)':'rgba(16,185,129,0.25)'),  c:(totalDue-totalPaid)>0?'#ef4444':'#10b981', icon:'🔍' },
          { lbl:'Employees',      val:profiles.length,       bg:'rgba(8,145,178,0.08)',   brd:'rgba(8,145,178,0.25)',  c:'#0891b2', icon:'👥', isCount:true },
        ].map(s=>(
          <div key={s.lbl} style={{ background:s.bg, border:`1px solid ${s.brd}`, borderRadius:14, padding:'14px 18px' }}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:6 }}>
              <span style={{ fontSize:10, fontWeight:800, color:s.c, textTransform:'uppercase', letterSpacing:1 }}>{s.lbl}</span>
              <span style={{ fontSize:22 }}>{s.icon}</span>
            </div>
            <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:22, fontWeight:800, color:s.c }}>
              {(s as {isCount?:boolean}).isCount ? s.val : formatCurrency(s.val as number)}
            </div>
          </div>
        ))}
      </div>

      {sel ? (
        /* ── DETAIL VIEW ── */
        <div>
          {/* Back + header */}
          <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:16, flexWrap:'wrap' }}>
            <button onClick={()=>{ setSel(null); setRecords([]); }}
              style={{ background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8, padding:'7px 12px', fontSize:13, fontWeight:600, cursor:'pointer', color:'#64748b', display:'flex', alignItems:'center', gap:4 }}>
              <ChevronLeft className="w-4 h-4" /> Back
            </button>
            <div style={{ width:46, height:46, borderRadius:12, background:'linear-gradient(135deg,#0891b2,#fcd34d)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:20, flexShrink:0 }}>
              👤
            </div>
            <div>
              <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:18, fontWeight:800, color:'#0f172a' }}>{sel.name}</div>
              <div style={{ fontSize:12, color:'#64748b' }}>ID: {sel.employee_id} · {sel.role||'Staff'}</div>
            </div>
            <div style={{ marginLeft:'auto', display:'flex', gap:8, flexWrap:'wrap' }}>
              {[
                { lbl:'Total Due', val:recTotalDue, c:'#f97316' },
                { lbl:'Paid', val:recTotalPaid, c:'#10b981' },
                { lbl:'Remaining', val:recTotalDue, c:'#ef4444' },
              ].map(k=>(
                <div key={k.lbl} style={{ background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:10, padding:'8px 14px', textAlign:'center' }}>
                  <div style={{ fontSize:10, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:.5 }}>{k.lbl}</div>
                  <div style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:15, color:k.c }}>{formatCurrency(k.val)}</div>
                </div>
              ))}
              <button onClick={()=>setShowAddRecord(true)}
                style={{ background:'linear-gradient(135deg,#10b981,#34d399)', border:'none', color:'#ffffff', padding:'8px 16px', borderRadius:9, fontSize:13, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
                <Plus className="w-4 h-4" /> Add Record
              </button>
            </div>
          </div>

          {/* Filter tabs */}
          <div style={{ display:'flex', gap:8, marginBottom:12 }}>
            {(['ALL','PENDING','REPAID'] as const).map(f=>(
              <button key={f} onClick={()=>setFilter(f)}
                style={{ padding:'6px 14px', borderRadius:7, fontSize:12, fontWeight:700, cursor:'pointer', border:'none',
                  background:filter===f?(f==='PENDING'?'rgba(249,115,22,0.15)':f==='REPAID'?'rgba(16,185,129,0.15)':'rgba(8,145,178,0.12)'):'#f8fafc',
                  color:filter===f?(f==='PENDING'?'#f97316':f==='REPAID'?'#10b981':'#0891b2'):'#64748b' }}>
                {f==='ALL'?'All':f==='PENDING'?'⏳ Pending':'✅ Repaid'}
              </button>
            ))}
          </div>

          {/* Records table */}
          {recLoading ? (
            <div style={{ ...cardSty, padding:24, textAlign:'center', color:'#94a3b8' }}>Loading…</div>
          ) : (
            <div style={{ ...cardSty, overflow:'hidden' }}>
              <div style={{ overflowX:'auto' }}>
                <table style={{ width:'100%', borderCollapse:'collapse', minWidth:550 }}>
                  <thead>
                    <tr style={{ background:'#f8fafc' }}>
                      {['Date','Amount','Reason','Added By','Status','Actions'].map((h,i)=>
                        <th key={i} style={{ padding:'10px 14px', textAlign:i===1?'right':'left', color:'#64748b', fontWeight:700, fontSize:11, textTransform:'uppercase', letterSpacing:.5, whiteSpace:'nowrap' }}>{h}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecords.map((r,ri)=>(
                      <tr key={r.id} style={{ background:ri%2===0?'rgba(248,250,252,0.6)':'transparent', borderBottom:'1px solid #f1f5f9' }}>
                        <td style={{ padding:'10px 14px', fontWeight:600, color:'#0891b2', fontFamily:"'Rajdhani',sans-serif", whiteSpace:'nowrap' }}>{displayDate(r.date)}</td>
                        <td style={{ padding:'10px 14px', textAlign:'right', fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:15, color:'#f97316' }}>{formatCurrency(r.amount)}</td>
                        <td style={{ padding:'10px 14px', fontSize:13, color:'#64748b' }}>{r.reason||'—'}</td>
                        <td style={{ padding:'10px 14px', fontSize:12, color:'#64748b' }}>{r.added_by||'—'}</td>
                        <td style={{ padding:'10px 14px' }}>
                          <span style={{ background:r.is_repaid?'rgba(16,185,129,0.12)':'rgba(249,115,22,0.12)', color:r.is_repaid?'#10b981':'#f97316', padding:'3px 10px', borderRadius:6, fontSize:12, fontWeight:700 }}>
                            {r.is_repaid?'✅ Repaid':'⏳ Pending'}
                          </span>
                        </td>
                        <td style={{ padding:'10px 14px' }}>
                          <div style={{ display:'flex', gap:6 }}>
                            {!r.is_repaid && (
                              <button onClick={()=>handleRepaid(r.id)}
                                style={{ background:'rgba(16,185,129,0.1)', border:'1px solid rgba(16,185,129,0.3)', color:'#10b981', padding:'4px 10px', borderRadius:6, fontSize:12, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:4 }}>
                                <CheckCircle className="w-3 h-3" /> Repaid
                              </button>
                            )}
                            <button onClick={()=>handleDeleteRecord(r.id)}
                              style={{ background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.3)', color:'#ef4444', padding:'4px 8px', borderRadius:6, cursor:'pointer', display:'flex', alignItems:'center' }}>
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filteredRecords.length===0 && (
                <div style={{ padding:32, textAlign:'center', color:'#94a3b8', fontSize:14 }}>No records found</div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* ── EMPLOYEE GRID CARDS ── */
        <div>
          {loading ? (
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(240px,1fr))', gap:16 }}>
              {[...Array(6)].map((_,i)=><div key={i} style={{ ...cardSty, height:160, animation:'pulse 1.5s infinite' }} />)}
            </div>
          ) : profiles.length === 0 ? (
            <div style={{ ...cardSty, padding:48, textAlign:'center' }}>
              <div style={{ fontSize:40, marginBottom:12 }}>👤</div>
              <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:16, fontWeight:700, color:'#64748b', marginBottom:8 }}>No employees yet</div>
              <button onClick={()=>setShowAddProfile(true)}
                style={{ background:'linear-gradient(135deg,#0891b2,#06b6d4)', border:'none', color:'#ffffff', padding:'9px 18px', borderRadius:9, fontSize:13, fontWeight:700, cursor:'pointer' }}>
                + Add First Employee
              </button>
            </div>
          ) : (
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(240px,1fr))', gap:16 }}>
              {profiles.map(p => {
                const pending = profilePending(p);
                return (
                  <div key={p.id} style={{ ...cardSty, padding:0, overflow:'hidden', cursor:'pointer', transition:'transform .15s', position:'relative' }}
                    onClick={()=>setSel(p)}
                    onMouseEnter={e=>(e.currentTarget.style.transform='translateY(-2px)')}
                    onMouseLeave={e=>(e.currentTarget.style.transform='translateY(0)')}>
                    {/* Top accent */}
                    <div style={{ height:4, background:'linear-gradient(90deg,#0891b2,#fcd34d)' }} />
                    <div style={{ padding:'16px 18px' }}>
                      {/* Avatar + name */}
                      <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:14 }}>
                        <div style={{ width:46, height:46, borderRadius:12, background:'linear-gradient(135deg,#0891b2,#fbbf24)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:20, flexShrink:0 }}>
                          👤
                        </div>
                        <div style={{ minWidth:0 }}>
                          <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:16, fontWeight:800, color:'#0f172a', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{p.name}</div>
                          <div style={{ fontSize:11, color:'#64748b' }}>ID: {p.employee_id} · {p.role||'Staff'}</div>
                        </div>
                      </div>
                      {/* Stats */}
                      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:14 }}>
                        <div style={{ background:'rgba(249,115,22,0.08)', borderRadius:8, padding:'8px 10px' }}>
                          <div style={{ fontSize:10, fontWeight:700, color:'#f97316', textTransform:'uppercase', letterSpacing:.5, marginBottom:3 }}>Total Due</div>
                          <div style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, color:'#f97316', fontSize:16 }}>{formatCurrency(p.total_advance||0)}</div>
                        </div>
                        <div style={{ background:'rgba(16,185,129,0.08)', borderRadius:8, padding:'8px 10px' }}>
                          <div style={{ fontSize:10, fontWeight:700, color:'#10b981', textTransform:'uppercase', letterSpacing:.5, marginBottom:3 }}>Pending</div>
                          <div style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, color:'#10b981', fontSize:16 }}>{formatCurrency(p.total_advance||0)}</div>
                        </div>
                      </div>
                      {/* Remaining badge */}
                      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                        <span style={{ fontSize:12, color:'#64748b' }}>Remaining</span>
                        <span style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:15, color:pending>0?'#ef4444':'#10b981' }}>{formatCurrency(pending)}</span>
                      </div>
                      {/* Progress bar */}
                      {(p.total_advance||0) > 0 && (
                        <div style={{ background:'#f1f5f9', borderRadius:4, height:5, overflow:'hidden', marginTop:10 }}>
                          <div style={{ background:'linear-gradient(90deg,#10b981,#34d399)', height:'100%', width:'100%', borderRadius:4 }} />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add Profile Dialog */}
      <Dialog open={showAddProfile} onOpenChange={setShowAddProfile}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md bg-card border-border">
          <DialogHeader><DialogTitle>👤 Add Employee Profile</DialogTitle></DialogHeader>
          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            {[
              { lbl:'Employee ID *', key:'employee_id', ph:'EMP001' },
              { lbl:'Full Name *',   key:'name',        ph:'Employee Name' },
              { lbl:'Role',          key:'role',        ph:'Staff / Manager…' },
            ].map(f=>(
              <div key={f.key}>
                <div style={{ fontSize:11, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:.5, marginBottom:5 }}>{f.lbl}</div>
                <input value={(newProfile as Record<string,string>)[f.key]} onChange={e=>setNewProfile(p=>({...p,[f.key]:e.target.value}))} placeholder={f.ph} style={selSty} />
              </div>
            ))}
            <div style={{ display:'flex', gap:8, justifyContent:'flex-end', marginTop:4 }}>
              <Button variant="outline" onClick={()=>setShowAddProfile(false)}>Cancel</Button>
              <Button onClick={handleAddProfile} disabled={!newProfile.name||!newProfile.employee_id}>Create Profile</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Record Dialog */}
      <Dialog open={showAddRecord} onOpenChange={setShowAddRecord}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md bg-card border-border">
          <DialogHeader><DialogTitle>💰 Add Advance for {sel?.name}</DialogTitle></DialogHeader>
          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            <div>
              <div style={{ fontSize:11, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:.5, marginBottom:5 }}>Amount (₹) *</div>
              <input type="number" value={newRecord.amount} onChange={e=>setNewRecord(p=>({...p,amount:e.target.value}))} placeholder="₹ 0" style={selSty} />
            </div>
            <div>
              <div style={{ fontSize:11, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:.5, marginBottom:5 }}>Reason</div>
              <input value={newRecord.reason} onChange={e=>setNewRecord(p=>({...p,reason:e.target.value}))} placeholder="Salary advance, emergency…" style={selSty} />
            </div>
            <div style={{ display:'flex', gap:8, justifyContent:'flex-end', marginTop:4 }}>
              <Button variant="outline" onClick={()=>setShowAddRecord(false)}>Cancel</Button>
              <Button onClick={handleAddRecord} disabled={!newRecord.amount}>Add Record</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
