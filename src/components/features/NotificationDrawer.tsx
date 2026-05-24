import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Bell, CheckCheck, Trash2, CheckCircle, XCircle, Clock } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import { getNotifications, markAllNotificationsRead, markNotificationRead, clearAllNotifications, resolveChangeRequest, getChangeRequests } from '@/services/db';
import { addActivityLog } from '@/services/db';
import type { Notification, ChangeRequest } from '@/types/types';
import { nowDateTime } from '@/lib/dateUtils';
import { toast } from 'sonner';
import supabase from '@/lib/supabase';

export default function NotificationDrawer() {
  const { notificationDrawerOpen, setNotificationDrawerOpen } = useUIStore();
  const { activeZone, user, isOwner } = useAuthStore();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [changeRequests, setChangeRequests] = useState<ChangeRequest[]>([]);
  const [tab, setTab] = useState<'notifs' | 'requests'>('notifs');

  const fetchData = useCallback(async () => {
    if (!activeZone) return;
    const [notifs, reqs] = await Promise.all([
      getNotifications(activeZone),
      isOwner() ? getChangeRequests(activeZone) : Promise.resolve([]),
    ]);
    setNotifications(notifs);
    setChangeRequests(reqs);
  }, [activeZone, isOwner]);

  useEffect(() => {
    if (notificationDrawerOpen) fetchData();
  }, [notificationDrawerOpen, fetchData]);

  // Realtime
  useEffect(() => {
    if (!activeZone) return;
    const ch = supabase.channel(`notif-drawer-${activeZone}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `zone=eq.${activeZone}` }, fetchData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'change_requests', filter: `zone=eq.${activeZone}` }, fetchData)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [activeZone, fetchData]);

  const handleMarkAllRead = async () => {
    if (!activeZone) return;
    await markAllNotificationsRead(activeZone);
    fetchData();
  };

  const handleClearAll = async () => {
    if (!activeZone) return;
    await clearAllNotifications(activeZone);
    setNotifications([]);
  };

  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id);
    fetchData();
  };

  const handleResolveRequest = async (req: ChangeRequest, status: 'APPROVED' | 'REJECTED') => {
    if (!activeZone || !user) return;
    try {
      await resolveChangeRequest(req.id, status, activeZone, req.requested_by, req.date, user?.name);
      const { date, time } = nowDateTime();
      await addActivityLog({
        zone: activeZone,
        user_id: user.employee_id,
        user_name: user.name,
        action: status === 'APPROVED' ? 'Approved change request' : 'Rejected change request',
        field: 'date',
        value: req.date,
        date,
        time,
      });
      toast.success(`Request ${status === 'APPROVED' ? 'approved' : 'rejected'}`);
      fetchData();
    } catch {
      toast.error('Failed to resolve request');
    }
  };

  const pendingRequests = changeRequests.filter((r) => r.status === 'PENDING');
  const unread = notifications.filter((n) => !n.is_read).length;

  return (
    <AnimatePresence>
      {notificationDrawerOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50"
            onClick={() => setNotificationDrawerOpen(false)}
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="fixed right-0 top-0 bottom-0 w-full max-w-sm bg-card border-l border-border z-50 flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-4 border-b border-border">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-primary" />
                <h2 className="font-heading text-lg font-bold">Notifications</h2>
                {unread > 0 && (
                  <span className="bg-destructive text-white text-xs font-bold px-1.5 py-0.5 rounded-full">{unread}</span>
                )}
              </div>
              <button
                onClick={() => setNotificationDrawerOpen(false)}
                className="p-1.5 rounded-lg hover:bg-muted transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tabs */}
            {isOwner() && (
              <div className="flex border-b border-border">
                {(['notifs', 'requests'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={`flex-1 py-2.5 text-sm font-medium font-body transition-colors relative ${
                      tab === t ? 'text-primary' : 'text-muted-foreground'
                    }`}
                  >
                    {t === 'notifs' ? 'Alerts' : `Requests${pendingRequests.length > 0 ? ` (${pendingRequests.length})` : ''}`}
                    {tab === t && <motion.div layoutId="drawer-tab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
                  </button>
                ))}
              </div>
            )}

            {/* Content */}
            <div className="flex-1 overflow-y-auto">
              {tab === 'notifs' ? (
                <>
                  {notifications.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                      <Bell className="w-8 h-8 mb-2 opacity-30" />
                      <p className="text-sm">No notifications</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-border">
                      {notifications.map((n) => (
                        <motion.div
                          key={n.id}
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          className={`px-4 py-3 ${!n.is_read ? 'bg-primary/5' : ''} cursor-pointer hover:bg-muted/30 transition-colors`}
                          onClick={() => handleMarkRead(n.id)}
                        >
                          <div className="flex items-start gap-2">
                            {!n.is_read && <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-foreground font-body">{n.value}</p>
                              <p className="text-xs text-muted-foreground mt-1">{n.by_name} · {n.date} {n.time}</p>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="divide-y divide-border">
                  {changeRequests.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                      <Clock className="w-8 h-8 mb-2 opacity-30" />
                      <p className="text-sm">No change requests</p>
                    </div>
                  ) : changeRequests.map((req) => (
                    <div key={req.id} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <p className="text-sm font-medium text-foreground font-body">{req.requested_by_name}</p>
                          <p className="text-xs text-muted-foreground">Date: {req.date}</p>
                          <p className="text-xs text-muted-foreground mt-1">{req.reason}</p>
                        </div>
                        <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${
                          req.status === 'PENDING' ? 'bg-yellow-500/20 text-amber-600' :
                          req.status === 'APPROVED' ? 'bg-emerald-500/20 text-emerald-600' :
                          'bg-destructive/20 text-destructive'
                        }`}>
                          {req.status}
                        </span>
                      </div>
                      {req.status === 'PENDING' && (
                        <div className="flex gap-2 mt-2">
                          <button
                            onClick={() => handleResolveRequest(req, 'APPROVED')}
                            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-600 text-xs font-medium hover:bg-emerald-500/30 transition-colors"
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => handleResolveRequest(req, 'REJECTED')}
                            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-destructive/20 text-destructive text-xs font-medium hover:bg-destructive/30 transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer actions */}
            {tab === 'notifs' && notifications.length > 0 && (
              <div className="flex gap-2 px-4 py-3 border-t border-border">
                <button
                  onClick={handleMarkAllRead}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-primary/10 text-primary text-xs font-medium hover:bg-primary/20 transition-colors"
                >
                  <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                </button>
                {isOwner() && (
                  <button
                    onClick={handleClearAll}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-destructive/10 text-destructive text-xs font-medium hover:bg-destructive/20 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear all
                  </button>
                )}
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
