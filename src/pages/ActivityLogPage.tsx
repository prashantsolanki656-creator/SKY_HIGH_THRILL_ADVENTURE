import { useState, useEffect, useCallback } from 'react';
import { Trash2, Search, Filter } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/store/authStore';
import { getActivityLogs, clearActivityLogs } from '@/services/db';
import type { ActivityLog } from '@/types/types';
import { useTableRealtime } from '@/hooks/useRealtime';

export default function ActivityLogPage() {
  const { activeZone, user, isOwner } = useAuthStore();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterUser, setFilterUser] = useState('');

  const fetchLogs = useCallback(async () => {
    if (!activeZone) return;
    setLoading(true);
    const data = await getActivityLogs(activeZone);
    setLogs(data);
    setLoading(false);
  }, [activeZone]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);
  useTableRealtime('activity_logs', activeZone, fetchLogs);

  const handleClearLogs = async () => {
    if (!activeZone) return;
    await clearActivityLogs(activeZone);
    setLogs([]);
    toast.success('Activity log cleared');
  };

  const uniqueUsers = Array.from(new Set(logs.map((l) => l.user_name)));

  const filtered = logs.filter((l) => {
    const matchSearch = !search || l.action.toLowerCase().includes(search.toLowerCase()) || l.value?.toLowerCase().includes(search.toLowerCase()) || l.field?.toLowerCase().includes(search.toLowerCase());
    const matchUser = !filterUser || l.user_name === filterUser;
    return matchSearch && matchUser;
  });

  const actionColor = (action: string) => {
    if (action.toLowerCase().includes('add') || action.toLowerCase().includes('creat') || action.toLowerCase().includes('saved')) return 'text-emerald-600';
    if (action.toLowerCase().includes('delet') || action.toLowerCase().includes('clear') || action.toLowerCase().includes('reject')) return 'text-destructive';
    if (action.toLowerCase().includes('approv')) return 'text-emerald-600';
    if (action.toLowerCase().includes('login')) return 'text-primary';
    return 'text-muted-foreground';
  };

  return (
    <div className="p-4 md:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-black" style={{ color: '#0f172a' }}>Activity Log</h1>
          <p className="text-sm text-muted-foreground font-body">{filtered.length} records</p>
        </div>
        {isOwner() && logs.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleClearLogs}
            className="gap-1.5 text-destructive border-destructive/40 hover:bg-destructive/10"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear All
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search actions…"
            className="pl-9 pr-3 py-2 w-full rounded-lg bg-card border border-border text-sm text-foreground font-body focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
        <select
          value={filterUser}
          onChange={(e) => setFilterUser(e.target.value)}
          className="px-3 py-2 rounded-lg bg-card border border-border text-sm text-foreground font-body focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">All Users</option>
          {uniqueUsers.map((u) => <option key={u} value={u}>{u}</option>)}
        </select>
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-x-auto">
        <table className="w-full text-sm font-body whitespace-nowrap">
          <thead>
            <tr className="border-b border-border">
              {['Time', 'User', 'Action', 'Field', 'Value'].map((h) => (
                <th key={h} className="text-left px-3 py-3 text-xs font-bold uppercase tracking-widest font-body" style={{ color: '#64748b', background: '#f8fafc' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [...Array(8)].map((_, i) => (
                <tr key={i} className="border-b border-border/30">
                  {[...Array(5)].map((__, j) => <td key={j} className="px-3 py-2"><div className="h-3 bg-muted rounded animate-pulse w-20" /></td>)}
                </tr>
              ))
            ) : filtered.length === 0 ? (
              <tr><td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">No activity recorded</td></tr>
            ) : filtered.map((log) => (
              <tr key={log.id} className="border-b border-border/30 hover:bg-[#f8fafc] transition-colors">
                <td className="px-3 py-2 text-muted-foreground text-xs">{log.date} {log.time}</td>
                <td className="px-3 py-2 font-medium">{log.user_name}</td>
                <td className={`px-3 py-2 font-medium ${actionColor(log.action)}`}>{log.action}</td>
                <td className="px-3 py-2 text-muted-foreground">{log.field || '—'}</td>
                <td className="px-3 py-2 max-w-[200px] truncate">{log.value || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
