import { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import { Bell, CheckCheck, Trash2, Clock, CheckCircle, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/store/authStore';
import { getNotifications, getChangeRequests, markAllNotificationsRead, markNotificationRead, clearAllNotifications, resolveChangeRequest, addActivityLog } from '@/services/db';
import type { Notification, ChangeRequest } from '@/types/types';
import { nowDateTime } from '@/lib/dateUtils';
import { useTableRealtime } from '@/hooks/useRealtime';

export default function NotificationCenterPage() {
  const { activeZone, user, isOwner } = useAuthStore();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [changeRequests, setChangeRequests] = useState<ChangeRequest[]>([]);
  const [tab, setTab] = useState<'notifs' | 'requests'>('notifs');
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    if (!activeZone) return;
    setLoading(true);
    const [notifs, reqs] = await Promise.all([
      getNotifications(activeZone),
      isOwner() ? getChangeRequests(activeZone) : Promise.resolve([]),
    ]);
    setNotifications(notifs);
    setChangeRequests(reqs);
    setLoading(false);
  }, [activeZone, isOwner]);

  useEffect(() => { fetchData(); }, [fetchData]);
  useTableRealtime('notifications', activeZone, fetchData);
  useTableRealtime('change_requests', activeZone, fetchData);

  const handleMarkAllRead = async () => {
    if (!activeZone) return;
    await markAllNotificationsRead(activeZone);
    fetchData();
    toast.success('All marked as read');
  };

  const handleClearAll = async () => {
    if (!activeZone) return;
    await clearAllNotifications(activeZone);
    setNotifications([]);
    toast.success('Cleared');
  };

  const handleResolveRequest = async (req: ChangeRequest, status: 'APPROVED' | 'REJECTED') => {
    if (!activeZone || !user) return;
    await resolveChangeRequest(req.id, status, activeZone, req.requested_by, req.date, user?.name);
    const { date, time } = nowDateTime();
    await addActivityLog({ zone: activeZone, user_id: user.employee_id, user_name: user.name, action: `${status === 'APPROVED' ? 'Approved' : 'Rejected'} change request`, field: 'date', value: req.date, date, time });
    toast.success(`Request ${status === 'APPROVED' ? 'approved' : 'rejected'}`);
    fetchData();
  };

  const unread = notifications.filter((n) => !n.is_read).length;
  const pending = changeRequests.filter((r) => r.status === 'PENDING').length;

  const TABS = [
    { key: 'notifs' as const, label: `Notifications${unread > 0 ? ` (${unread})` : ''}`, icon: <Bell className="w-4 h-4" /> },
    ...(isOwner() ? [{ key: 'requests' as const, label: `Change Requests${pending > 0 ? ` (${pending})` : ''}`, icon: <Clock className="w-4 h-4" /> }] : []),
  ];

  return (
    <div className="p-4 md:p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-black" style={{ color: '#0f172a' }}>Notification Center</h1>
          <p className="text-sm text-muted-foreground font-body">{unread} unread</p>
        </div>
        <div className="flex items-center gap-2">
          {tab === 'notifs' && notifications.length > 0 && (
            <>
              <Button variant="outline" size="sm" onClick={handleMarkAllRead} className="gap-1.5 text-xs">
                <CheckCheck className="w-3.5 h-3.5" /> Read All
              </Button>
              {isOwner() && (
                <Button variant="outline" size="sm" onClick={handleClearAll} className="gap-1.5 text-xs text-destructive border-destructive/40 hover:bg-destructive/10">
                  <Trash2 className="w-3.5 h-3.5" /> Clear
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium font-body transition-colors relative ${tab === t.key ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {t.icon}{t.label}
            {tab === t.key && <motion.div layoutId="nc-tab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
          </button>
        ))}
      </div>

      {tab === 'notifs' ? (
        <div className="space-y-2">
          {loading ? (
            [...Array(5)].map((_, i) => <div key={i} className="bg-card border border-border rounded-2xl h-14 animate-pulse" />)
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Bell className="w-10 h-10 mb-3 opacity-20" />
              <p className="text-sm">No notifications</p>
            </div>
          ) : notifications.map((n) => (
            <motion.div
              key={n.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`bg-card border rounded-2xl px-4 py-3 transition-colors cursor-pointer hover:bg-[#f8fafc] ${!n.is_read ? 'border-primary/30 bg-primary/5' : 'border-border'}`}
              onClick={() => { markNotificationRead(n.id); fetchData(); }}
            >
              <div className="flex items-start gap-3">
                {!n.is_read && <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />}
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground font-body">{n.value}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{n.by_name} · {n.date} {n.time}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {changeRequests.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Clock className="w-10 h-10 mb-3 opacity-20" />
              <p className="text-sm">No change requests</p>
            </div>
          ) : changeRequests.map((req) => (
            <motion.div
              key={req.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card border border-border rounded-2xl px-4 py-4"
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <p className="font-medium text-sm text-foreground font-body">{req.requested_by_name}</p>
                  <p className="text-xs text-muted-foreground">Entry date: <span className="text-foreground">{req.date}</span></p>
                  <p className="text-xs text-muted-foreground mt-1">Reason: <span className="text-foreground">{req.reason}</span></p>
                  <p className="text-xs text-muted-foreground mt-0.5">Submitted: {req.created_at?.slice(0, 10)}</p>
                </div>
                <span className={`text-xs px-2.5 py-1 rounded-full shrink-0 font-medium ${
                  req.status === 'PENDING' ? 'bg-yellow-500/20 text-amber-600' :
                  req.status === 'APPROVED' ? 'bg-emerald-500/20 text-emerald-600' :
                  'bg-destructive/20 text-destructive'
                }`}>
                  {req.status}
                </span>
              </div>
              {req.status === 'PENDING' && (
                <div className="flex gap-2">
                  <button
                    onClick={() => handleResolveRequest(req, 'APPROVED')}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-2xl bg-emerald-500/20 text-emerald-600 text-sm font-medium hover:bg-emerald-500/30 transition-colors"
                  >
                    <CheckCircle className="w-4 h-4" /> Approve
                  </button>
                  <button
                    onClick={() => handleResolveRequest(req, 'REJECTED')}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-destructive/20 text-destructive text-sm font-medium hover:bg-destructive/30 transition-colors"
                  >
                    <XCircle className="w-4 h-4" /> Reject
                  </button>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
