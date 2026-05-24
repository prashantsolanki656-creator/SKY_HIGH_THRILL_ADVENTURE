import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, Package, AlertTriangle, CheckCircle, TrendingDown, History } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuthStore } from '@/store/authStore';
import {
  getInventoryItems, createInventoryItem, deleteInventoryItem,
  restockInventoryItem, useInventoryItem, getInventoryLogs,
} from '@/services/db';
import type { InventoryItem, InventoryLog } from '@/types/types';
import { today } from '@/lib/dateUtils';
import { formatCurrency } from '@/lib/helpers';
import { useTableRealtime } from '@/hooks/useRealtime';
import { exportInventoryPDF } from '@/lib/pdfExport';

const selSty: React.CSSProperties = {
  background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8,
  padding:'8px 12px', fontSize:13, color:'#0f172a', outline:'none',
  fontFamily:"'Exo 2',sans-serif", width:'100%', boxSizing:'border-box' as const,
};
const cardSty: React.CSSProperties = {
  background:'#ffffff', border:'1px solid #e2e8f0', borderRadius:16,
  boxShadow:'0 2px 10px rgba(15,23,42,0.06)',
};

type StatusFilter = 'ALL' | 'LOW' | 'OUT' | 'OK';

export default function InventoryPage() {
  const { activeZone, user } = useAuthStore();
  const [items, setItems]           = useState<InventoryItem[]>([]);
  const [logs, setLogs]             = useState<InventoryLog[]>([]);
  const [loading, setLoading]       = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch]         = useState('');
  const [showAdd, setShowAdd]       = useState(false);
  const [showUse, setShowUse]       = useState<InventoryItem | null>(null);
  const [showRestock, setShowRestock] = useState<InventoryItem | null>(null);
  const [showLogs, setShowLogs]     = useState<InventoryItem | null>(null);
  const [logsLoading, setLogsLoading] = useState(false);
  const [newItem, setNewItem]       = useState({ name:'', qty:'', unit:'', min_qty:'', cost_price:'', category:'' });
  const [useForm, setUseForm]       = useState({ qty:'', type:'Used', note:'' });
  const [restockQty, setRestockQty] = useState('');

  const fetchItems = useCallback(async () => {
    if (!activeZone) return;
    setLoading(true);
    const data = await getInventoryItems();
    setItems(data);
    setLoading(false);
  }, [activeZone]);

  useEffect(() => { fetchItems(); }, [fetchItems]);
  useTableRealtime('inventory_items', activeZone, fetchItems);

  const openLogs = async (item: InventoryItem) => {
    setShowLogs(item);
    setLogsLoading(true);
    const data = await getInventoryLogs(item.id);
    setLogs(data);
    setLogsLoading(false);
  };

  const handleAdd = async () => {
    if (!user || !newItem.name || !newItem.unit) { toast.error('Fill name and unit'); return; }
    await createInventoryItem({
      name:newItem.name, qty:parseFloat(newItem.qty)||0, unit:newItem.unit,
      min_qty:parseFloat(newItem.min_qty)||5, cost_per_unit:parseFloat(newItem.cost_price)||0,
      category:newItem.category||'General', zone:'RESTAURANT',
      updated_at: new Date().toISOString(), updated_by: user?.name || '',
    });
    toast.success('Item added');
    setShowAdd(false);
    setNewItem({ name:'', qty:'', unit:'', min_qty:'', cost_price:'', category:'' });
    fetchItems();
  };

  const handleUse = async () => {
    if (!showUse || !user || !useForm.qty) { toast.error('Enter quantity'); return; }
    try {
      await useInventoryItem(showUse.id, parseFloat(useForm.qty)||0, useForm.type, useForm.note, user.name);
      toast.success('Stock updated');
      setShowUse(null);
      setUseForm({ qty:'', type:'Used', note:'' });
      fetchItems();
    } catch (e: unknown) { toast.error((e instanceof Error ? e.message : 'Error') || 'Error'); }
  };

  const handleRestock = async () => {
    if (!showRestock || !user || !restockQty) { toast.error('Enter quantity'); return; }
    await restockInventoryItem(showRestock.id, parseFloat(restockQty)||0, user.name);
    toast.success('Restocked');
    setShowRestock(null);
    setRestockQty('');
    fetchItems();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this item?')) return;
    await deleteInventoryItem(id);
    toast.success('Deleted');
    fetchItems();
  };

  const getStatus = (item: InventoryItem): 'OUT' | 'LOW' | 'OK' => {
    if (item.qty <= 0) return 'OUT';
    if (item.qty <= (item.min_qty || 5)) return 'LOW';
    return 'OK';
  };

  const filtered = items.filter(item => {
    if (statusFilter !== 'ALL' && getStatus(item) !== statusFilter) return false;
    if (search && !item.name.toLowerCase().includes(search.toLowerCase()) &&
        !item.category?.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const totalItems  = items.length;
  const outItems    = items.filter(i=>getStatus(i)==='OUT').length;
  const lowItems    = items.filter(i=>getStatus(i)==='LOW').length;
  const okItems     = items.filter(i=>getStatus(i)==='OK').length;
  const totalValue  = items.reduce((s,i)=>s+i.qty*(i.cost_per_unit||0),0);

  const statusBadge = (status: 'OUT'|'LOW'|'OK') => {
    if (status==='OUT') return { bg:'rgba(239,68,68,0.12)', c:'#ef4444', label:'OUT OF STOCK' };
    if (status==='LOW') return { bg:'rgba(249,115,22,0.12)', c:'#f97316', label:'LOW STOCK' };
    return { bg:'rgba(16,185,129,0.12)', c:'#10b981', label:'OK' };
  };

  return (
    <div style={{ padding:'16px 20px', maxWidth:1100, margin:'0 auto' }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:18, flexWrap:'wrap', gap:10 }}>
        <div>
          <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:26, fontWeight:800, color:'#0f172a', letterSpacing:1 }}>🍽️ Inventory</div>
          <div style={{ fontSize:13, color:'#64748b' }}>Restaurant stock management — {activeZone}</div>
        </div>
        <button onClick={()=>exportInventoryPDF(filtered, activeZone, statusFilter)}
          style={{ background:'linear-gradient(135deg,#10b981,#34d399)', border:'none', color:'#ffffff', padding:'9px 16px', borderRadius:9, fontSize:13, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
          📥 PDF
        </button>
        <button onClick={()=>setShowAdd(true)}
          style={{ background:'linear-gradient(135deg,#0891b2,#06b6d4)', border:'none', color:'#ffffff', padding:'9px 18px', borderRadius:9, fontSize:13, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
          <Plus className="w-4 h-4" /> Add Item
        </button>
      </div>

      {/* KPI Cards */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(180px,1fr))', gap:14, marginBottom:18 }}>
        {[
          { lbl:'Total Items', val:totalItems, icon:'📦', bg:'rgba(8,145,178,0.08)',   brd:'rgba(8,145,178,0.25)',  c:'#0891b2', isCount:true },
          { lbl:'Low Stock',   val:lowItems,   icon:'⚠️',  bg:'rgba(249,115,22,0.08)', brd:'rgba(249,115,22,0.25)', c:'#f97316', isCount:true },
          { lbl:'Out of Stock',val:outItems,   icon:'❌',  bg:'rgba(239,68,68,0.08)',  brd:'rgba(239,68,68,0.25)',  c:'#ef4444', isCount:true },
          { lbl:'OK Items',    val:okItems,    icon:'✅',  bg:'rgba(16,185,129,0.08)', brd:'rgba(16,185,129,0.25)',c:'#10b981', isCount:true },
          { lbl:'Total Value', val:totalValue, icon:'💰',  bg:'rgba(251,191,36,0.08)', brd:'rgba(251,191,36,0.25)',c:'#f59e0b', isCount:false },
        ].map(s=>(
          <div key={s.lbl} style={{ background:s.bg, border:`1px solid ${s.brd}`, borderRadius:14, padding:'14px 18px' }}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:6 }}>
              <span style={{ fontSize:10, fontWeight:800, color:s.c, textTransform:'uppercase', letterSpacing:1 }}>{s.lbl}</span>
              <span style={{ fontSize:20 }}>{s.icon}</span>
            </div>
            <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:22, fontWeight:800, color:s.c }}>
              {s.isCount ? s.val : formatCurrency(s.val as number)}
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ ...cardSty, padding:'12px 16px', marginBottom:14, display:'flex', flexWrap:'wrap', gap:10, alignItems:'center' }}>
        {(['ALL','LOW','OUT','OK'] as StatusFilter[]).map(sf=>(
          <button key={sf} onClick={()=>setStatusFilter(sf)}
            style={{ padding:'6px 14px', borderRadius:7, fontSize:12, fontWeight:700, cursor:'pointer', border:'none',
              background:statusFilter===sf?(sf==='LOW'?'rgba(249,115,22,0.15)':sf==='OUT'?'rgba(239,68,68,0.15)':sf==='OK'?'rgba(16,185,129,0.15)':'rgba(8,145,178,0.12)'):'#f8fafc',
              color:statusFilter===sf?(sf==='LOW'?'#f97316':sf==='OUT'?'#ef4444':sf==='OK'?'#10b981':'#0891b2'):'#64748b' }}>
            {sf==='ALL'?'All Items':sf==='LOW'?'⚠️ Low Stock':sf==='OUT'?'❌ Out of Stock':'✅ OK'}
          </button>
        ))}
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search item or category…"
          style={{ ...selSty, flex:1, minWidth:180 }} />
      </div>

      {/* Items Grid */}
      {loading ? (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))', gap:14 }}>
          {[...Array(6)].map((_,i)=><div key={i} style={{ ...cardSty, height:180, animation:'pulse 1.5s infinite' }} />)}
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ ...cardSty, padding:48, textAlign:'center' }}>
          <div style={{ fontSize:40, marginBottom:12 }}>📦</div>
          <div style={{ fontFamily:"'Rajdhani',sans-serif", fontSize:16, fontWeight:700, color:'#64748b' }}>No items found</div>
        </div>
      ) : (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))', gap:14 }}>
          {filtered.map(item => {
            const status = getStatus(item);
            const badge  = statusBadge(status);
            const pct    = item.min_qty && item.min_qty > 0
              ? Math.min(100, (item.qty / (item.min_qty*3))*100)
              : item.qty > 0 ? 100 : 0;
            return (
              <div key={item.id} style={{ ...cardSty, padding:0, overflow:'hidden' }}>
                {/* Status top bar */}
                <div style={{ height:4, background:status==='OUT'?'#ef4444':status==='LOW'?'#f97316':'#10b981' }} />
                <div style={{ padding:'14px 16px' }}>
                  <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:10 }}>
                    <div>
                      <div style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:15, color:'#0f172a' }}>{item.name}</div>
                      <div style={{ fontSize:11, color:'#64748b', marginTop:2 }}>{item.category||'General'}</div>
                    </div>
                    <span style={{ background:badge.bg, color:badge.c, padding:'3px 8px', borderRadius:6, fontSize:10, fontWeight:700, whiteSpace:'nowrap' }}>
                      {badge.label}
                    </span>
                  </div>

                  {/* Qty display */}
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:8, marginBottom:10 }}>
                    <div style={{ textAlign:'center', background:'#f8fafc', borderRadius:8, padding:'7px 4px' }}>
                      <div style={{ fontSize:10, color:'#64748b', fontWeight:600, textTransform:'uppercase', letterSpacing:.4 }}>Current</div>
                      <div style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:18, color:status==='OUT'?'#ef4444':status==='LOW'?'#f97316':'#10b981' }}>{item.qty}</div>
                      <div style={{ fontSize:10, color:'#94a3b8' }}>{item.unit}</div>
                    </div>
                    <div style={{ textAlign:'center', background:'#f8fafc', borderRadius:8, padding:'7px 4px' }}>
                      <div style={{ fontSize:10, color:'#64748b', fontWeight:600, textTransform:'uppercase', letterSpacing:.4 }}>Min</div>
                      <div style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:700, fontSize:16, color:'#64748b' }}>{item.min_qty||5}</div>
                      <div style={{ fontSize:10, color:'#94a3b8' }}>{item.unit}</div>
                    </div>
                    <div style={{ textAlign:'center', background:'#f8fafc', borderRadius:8, padding:'7px 4px' }}>
                      <div style={{ fontSize:10, color:'#64748b', fontWeight:600, textTransform:'uppercase', letterSpacing:.4 }}>Value</div>
                      <div style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:700, fontSize:14, color:'#f59e0b' }}>{formatCurrency(item.qty*(item.cost_per_unit||0))}</div>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div style={{ background:'#f1f5f9', borderRadius:4, height:6, overflow:'hidden', marginBottom:12 }}>
                    <div style={{ background:status==='OUT'?'#ef4444':status==='LOW'?'#f97316':'#10b981', height:'100%', width:`${pct}%`, borderRadius:4, transition:'width .3s' }} />
                  </div>

                  {/* Action buttons */}
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr 36px', gap:6 }}>
                    <button onClick={e=>{e.stopPropagation();setShowUse(item);}}
                      style={{ background:'rgba(249,115,22,0.1)', border:'1px solid rgba(249,115,22,0.3)', color:'#f97316', padding:'6px', borderRadius:7, fontSize:11, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:4 }}>
                      <TrendingDown className="w-3 h-3" /> Use
                    </button>
                    <button onClick={e=>{e.stopPropagation();setShowRestock(item);}}
                      style={{ background:'rgba(16,185,129,0.1)', border:'1px solid rgba(16,185,129,0.3)', color:'#10b981', padding:'6px', borderRadius:7, fontSize:11, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:4 }}>
                      <Package className="w-3 h-3" /> Restock
                    </button>
                    <button onClick={e=>{e.stopPropagation();openLogs(item);}}
                      style={{ background:'rgba(8,145,178,0.1)', border:'1px solid rgba(8,145,178,0.3)', color:'#0891b2', padding:'6px', borderRadius:7, fontSize:11, fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:4 }}>
                      <History className="w-3 h-3" /> Log
                    </button>
                    <button onClick={e=>{e.stopPropagation();handleDelete(item.id);}}
                      style={{ background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.3)', color:'#ef4444', padding:'6px', borderRadius:7, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Item Dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg bg-card border-border">
          <DialogHeader><DialogTitle>📦 Add Inventory Item</DialogTitle></DialogHeader>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            {[
              { lbl:'Item Name *', key:'name', ph:'Rice, Oil…',  full:true },
              { lbl:'Current Qty *', key:'qty', ph:'0' },
              { lbl:'Unit *', key:'unit', ph:'kg / L / pcs' },
              { lbl:'Min Qty (alert)', key:'min_qty', ph:'5' },
              { lbl:'Cost Price (₹)', key:'cost_price', ph:'0' },
              { lbl:'Category', key:'category', ph:'Vegetables, Spices…' },
            ].map(f=>(
              <div key={f.key} style={{ gridColumn:(f as {full?:boolean}).full?'span 2':'span 1' }}>
                <div style={{ fontSize:11, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:.5, marginBottom:5 }}>{f.lbl}</div>
                <input value={(newItem as Record<string,string>)[f.key]} onChange={e=>setNewItem(p=>({...p,[f.key]:e.target.value}))} placeholder={f.ph}
                  type={['qty','min_qty','cost_price'].includes(f.key)?'number':'text'} style={selSty} />
              </div>
            ))}
          </div>
          <div style={{ display:'flex', gap:8, justifyContent:'flex-end', marginTop:8 }}>
            <Button variant="outline" onClick={()=>setShowAdd(false)}>Cancel</Button>
            <Button onClick={handleAdd} disabled={!newItem.name||!newItem.unit}>Add Item</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Use Stock Dialog */}
      <Dialog open={!!showUse} onOpenChange={v=>!v&&setShowUse(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md bg-card border-border">
          <DialogHeader><DialogTitle>📉 Use Stock — {showUse?.name}</DialogTitle></DialogHeader>
          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            <div style={{ background:'rgba(8,145,178,0.08)', border:'1px solid rgba(8,145,178,0.2)', borderRadius:10, padding:'10px 14px', fontSize:13 }}>
              Current: <strong>{showUse?.qty} {showUse?.unit}</strong>
            </div>
            {[
              { lbl:'Qty Used *', key:'qty',  ph:'0' },
              { lbl:'Note',       key:'note', ph:'Usage notes…' },
            ].map(f=>(
              <div key={f.key}>
                <div style={{ fontSize:11, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:.5, marginBottom:5 }}>{f.lbl}</div>
                <input type={f.key==='qty'?'number':'text'} value={(useForm as Record<string,string>)[f.key]} onChange={e=>setUseForm(p=>({...p,[f.key]:e.target.value}))} placeholder={f.ph} style={selSty} />
              </div>
            ))}
            <div>
              <div style={{ fontSize:11, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:.5, marginBottom:5 }}>Usage Type</div>
              <select value={useForm.type} onChange={e=>setUseForm(p=>({...p,type:e.target.value}))} style={selSty}>
                {['Used','Damaged','Expired','Transferred'].map(t=><option key={t}>{t}</option>)}
              </select>
            </div>
            <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}>
              <Button variant="outline" onClick={()=>setShowUse(null)}>Cancel</Button>
              <Button onClick={handleUse} disabled={!useForm.qty}>Update Stock</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Restock Dialog */}
      <Dialog open={!!showRestock} onOpenChange={v=>!v&&setShowRestock(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm bg-card border-border">
          <DialogHeader><DialogTitle>📦 Restock — {showRestock?.name}</DialogTitle></DialogHeader>
          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            <div style={{ background:'rgba(16,185,129,0.08)', border:'1px solid rgba(16,185,129,0.2)', borderRadius:10, padding:'10px 14px', fontSize:13 }}>
              Current: <strong>{showRestock?.qty} {showRestock?.unit}</strong>
            </div>
            <div>
              <div style={{ fontSize:11, fontWeight:700, color:'#64748b', textTransform:'uppercase', letterSpacing:.5, marginBottom:5 }}>Qty to Add *</div>
              <input type="number" value={restockQty} onChange={e=>setRestockQty(e.target.value)} placeholder="0" style={selSty} />
            </div>
            <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}>
              <Button variant="outline" onClick={()=>setShowRestock(null)}>Cancel</Button>
              <Button onClick={handleRestock} disabled={!restockQty}>Restock</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Logs Dialog */}
      <Dialog open={!!showLogs} onOpenChange={v=>!v&&setShowLogs(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg bg-card border-border">
          <DialogHeader><DialogTitle>📋 Usage Log — {showLogs?.name}</DialogTitle></DialogHeader>
          {logsLoading ? (
            <div style={{ textAlign:'center', padding:24, color:'#94a3b8' }}>Loading…</div>
          ) : logs.length === 0 ? (
            <div style={{ textAlign:'center', padding:24, color:'#94a3b8', fontSize:13 }}>No usage records</div>
          ) : (
            <div style={{ maxHeight:360, overflowY:'auto', display:'flex', flexDirection:'column', gap:8 }}>
              {logs.map(log=>(
                <div key={log.id} style={{ background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8, padding:'10px 14px', display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:8 }}>
                  <div>
                    <div style={{ fontSize:13, fontWeight:700, color:'#0f172a' }}>{log.type} — {log.qty_used} {log.unit}</div>
                    <div style={{ fontSize:11, color:'#64748b', marginTop:2 }}>{log.date} · by {log.used_by}</div>
                    {log.note && <div style={{ fontSize:11, color:'#94a3b8', marginTop:2 }}>{log.note}</div>}
                  </div>
                  <span style={{ fontFamily:"'Rajdhani',sans-serif", fontWeight:800, fontSize:15, color:log.type==='restock'?'#10b981':'#f97316' }}>
                    {log.type==='restock'?`+${log.qty_used}`:`-${log.qty_used}`} {log.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
