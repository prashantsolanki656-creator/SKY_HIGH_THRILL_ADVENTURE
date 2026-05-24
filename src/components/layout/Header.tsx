import { useNavigate } from 'react-router-dom';
import { Bell, Menu, Loader2, WifiOff, Repeat2, ClipboardList, CreditCard } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import { zoneLabel, zoneAccentColor } from '@/lib/helpers';
import { useEffect, useState } from 'react';
import supabase from '@/lib/supabase';

export default function Header() {
  const navigate = useNavigate();
  const { user, activeZone, isOwner } = useAuthStore();
  const { syncStatus, toggleSidebar, setNotificationDrawerOpen } = useUIStore();
  const [unreadCount, setUnreadCount] = useState(0);
  const [bellShake, setBellShake] = useState(false);
  const accentColor = zoneAccentColor(activeZone);

  useEffect(() => {
    if (!activeZone) return;
    const fetchCount = async () => {
      const { count } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('zone', activeZone)
        .eq('is_read', false);
      const prev = unreadCount;
      const next = count ?? 0;
      setUnreadCount(next);
      if (next > prev) setBellShake(true);
    };
    fetchCount();
    const channel = supabase
      .channel(`notif-count-${activeZone}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `zone=eq.${activeZone}` }, fetchCount)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeZone]);

  useEffect(() => {
    if (bellShake) {
      const t = setTimeout(() => setBellShake(false), 1400);
      return () => clearTimeout(t);
    }
  }, [bellShake]);

  return (
    <header
      className="h-[58px] flex items-center px-3 md:px-5 gap-2.5 shrink-0 sticky top-0 z-40"
      style={{
        background: '#ffffff',
        boxShadow: '0 1px 0 #e2e8f0, 0 2px 8px rgba(15,23,42,0.05)',
      }}
    >
      {/* Mobile menu toggle */}
      <button
        onClick={toggleSidebar}
        className="lg:hidden p-2 rounded-lg transition-colors shrink-0"
        style={{ color: '#64748b' }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(8,145,178,0.08)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Logo — mobile only */}
      <div className="flex items-center gap-2 lg:hidden shrink-0">
        <div
          className="w-7 h-7 rounded-lg flex items-center justify-center text-sm"
          style={{ background: 'linear-gradient(135deg,#0891b2,#06b6d4)' }}
        >
          🏢
        </div>
        <span
          className="font-heading font-black text-sm tracking-[3px] uppercase"
          style={{ color: '#0891b2' }}
        >
          SKY HIGH
        </span>
      </div>

      {/* Zone badge — desktop */}
      {activeZone && (
        <div
          className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] font-body font-bold tracking-wide border"
          style={{ background: `${accentColor}12`, color: accentColor, borderColor: `${accentColor}35` }}
        >
          <div className="w-1.5 h-1.5 rounded-full dot-pulse shrink-0" style={{ background: accentColor }} />
          <span className="uppercase">{zoneLabel(activeZone)}</span>
          {isOwner() && (
            <button onClick={() => navigate('/zone-select')} title="Switch Zone" className="ml-0.5 opacity-60 hover:opacity-100 transition-opacity">
              <Repeat2 className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* Quick-nav shortcuts — desktop */}
      <div className="hidden lg:flex items-center gap-1.5 ml-1">
        <button
          onClick={() => navigate('/entry')}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold font-body uppercase tracking-wide transition-all"
          style={{ color: '#64748b', background: 'transparent', border: '1px solid transparent' }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.color = '#0891b2';
            (e.currentTarget as HTMLElement).style.background = 'rgba(8,145,178,0.08)';
            (e.currentTarget as HTMLElement).style.borderColor = 'rgba(8,145,178,0.2)';
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.color = '#64748b';
            (e.currentTarget as HTMLElement).style.background = 'transparent';
            (e.currentTarget as HTMLElement).style.borderColor = 'transparent';
          }}
        >
          <ClipboardList className="w-3.5 h-3.5" />
          Daily Entry
        </button>
        <button
          onClick={() => navigate('/advance')}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold font-body uppercase tracking-wide transition-all"
          style={{ color: '#64748b', background: 'transparent', border: '1px solid transparent' }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.color = '#7c3aed';
            (e.currentTarget as HTMLElement).style.background = 'rgba(124,58,237,0.08)';
            (e.currentTarget as HTMLElement).style.borderColor = 'rgba(124,58,237,0.2)';
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.color = '#64748b';
            (e.currentTarget as HTMLElement).style.background = 'transparent';
            (e.currentTarget as HTMLElement).style.borderColor = 'transparent';
          }}
        >
          <CreditCard className="w-3.5 h-3.5" />
          Advances
        </button>
      </div>

      <div className="flex-1" />

      {/* Sync badge */}
      <div
        className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold font-body border"
        style={
          syncStatus === 'syncing'
            ? { background: 'rgba(245,158,11,0.1)', border: '1.5px solid #f59e0b', color: '#f59e0b' }
            : syncStatus === 'offline'
            ? { background: 'rgba(239,68,68,0.08)', border: '1.5px solid #ef4444', color: '#ef4444' }
            : { background: 'rgba(16,185,129,0.1)', border: '1.5px solid #10b981', color: '#10b981' }
        }
      >
        {syncStatus === 'syncing' ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : syncStatus === 'offline' ? (
          <WifiOff className="w-3 h-3" />
        ) : (
          <span className="w-1.5 h-1.5 rounded-full dot-pulse" style={{ background: '#10b981' }} />
        )}
        <span>{syncStatus === 'syncing' ? 'SYNCING' : syncStatus === 'offline' ? 'OFFLINE' : 'LIVE'}</span>
      </div>

      {/* Bell */}
      <button
        onClick={() => setNotificationDrawerOpen(true)}
        className="relative rounded-lg flex items-center justify-center transition-all shrink-0"
        style={{
          width: 36, height: 36,
          background: 'rgba(8,145,178,0.08)',
          border: `1.5px solid ${bellShake ? '#f59e0b' : accentColor + '60'}`,
          color: accentColor,
        }}
        onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = 'rgba(8,145,178,0.16)')}
        onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = 'rgba(8,145,178,0.08)')}
      >
        <Bell className={`w-4 h-4 ${bellShake ? 'bell-shake' : ''}`} />
        {unreadCount > 0 && (
          <span
            className="absolute -top-1.5 -right-1.5 w-[17px] h-[17px] rounded-full flex items-center justify-center text-[9px] text-white font-bold"
            style={{ background: '#ef4444', border: '2px solid #fff' }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* User chip */}
      <div className="flex items-center gap-2 pl-2.5 shrink-0" style={{ borderLeft: '1px solid #e2e8f0' }}>
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 font-heading"
          style={{
            background: `linear-gradient(135deg,${accentColor},${accentColor}cc)`,
            color: '#fff',
            boxShadow: `0 2px 6px ${accentColor}40`,
          }}
        >
          {user?.name?.charAt(0) || 'U'}
        </div>
        <div className="hidden sm:block">
          <p className="text-[11px] font-bold text-foreground leading-tight font-body" style={{ color: '#0f172a' }}>
            {user?.name}
          </p>
          <p className="text-[9px] leading-tight font-body" style={{ color: '#94a3b8' }}>
            {user?.role === 'OWNER' ? '👑 Owner' : '👤 Employee'}
          </p>
        </div>
      </div>
    </header>
  );
}
