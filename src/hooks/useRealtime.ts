import { useEffect, useRef, useCallback } from 'react';
import supabase from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';

export function useRealtimeSync() {
  const { activeZone } = useAuthStore();
  const { setSyncStatus, setLastSyncedAt } = useUIStore();
  const channelsRef = useRef<ReturnType<typeof supabase.channel>[]>([]);

  const markSynced = useCallback(() => {
    setSyncStatus('live');
    setLastSyncedAt(new Date().toLocaleTimeString());
  }, [setSyncStatus, setLastSyncedAt]);

  useEffect(() => {
    if (!activeZone) return;

    setSyncStatus('live');
    // Channels are set up per-page; this hook just manages global status
    const heartbeat = setInterval(() => {
      setSyncStatus('live');
    }, 30000);

    return () => {
      clearInterval(heartbeat);
    };
  }, [activeZone, setSyncStatus]);

  return { markSynced };
}

export function useTableRealtime(
  table: string,
  zone: string | null,
  onUpdate: () => void
) {
  const { setSyncStatus, setLastSyncedAt } = useUIStore();

  useEffect(() => {
    if (!zone) return;

    const channel = supabase
      .channel(`${table}-${zone}-${Date.now()}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `zone=eq.${zone}` },
        () => {
          setSyncStatus('live');
          setLastSyncedAt(new Date().toLocaleTimeString());
          onUpdate();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [table, zone, onUpdate, setSyncStatus, setLastSyncedAt]);
}
