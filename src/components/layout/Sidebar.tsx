import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, ClipboardList, BarChart3, BookOpen, History,
  CreditCard, Bell, Activity, Package, Users, LogOut, X, Repeat2,
  ChevronRight,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import { zoneLabel, zoneAccentColor } from '@/lib/helpers';
import type { Zone } from '@/types/types';

interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  perm: string;
  zoneOnly?: Zone;
  badge?: string;
}

const NAV_GROUPS: { group: string; items: NavItem[] }[] = [
  {
    group: 'MAIN',
    items: [
      { path: '/dashboard',  label: 'Dashboard',       icon: <LayoutDashboard className="w-4 h-4" />, perm: 'dashboard' },
      { path: '/entry',      label: 'Daily Entry',      icon: <ClipboardList className="w-4 h-4" />,   perm: 'entry' },
      { path: '/advance',    label: 'Emp Advances',     icon: <CreditCard className="w-4 h-4" />,      perm: 'advance' },
    ],
  },
  {
    group: 'REPORTS',
    items: [
      { path: '/summary',    label: 'Monthly Summary',  icon: <BarChart3 className="w-4 h-4" />,       perm: 'summary' },
      { path: '/cashbook',   label: 'Cash Book',        icon: <BookOpen className="w-4 h-4" />,        perm: 'cashbook' },
      { path: '/history',    label: 'History',          icon: <History className="w-4 h-4" />,         perm: 'history' },
      { path: '/inventory',  label: 'Inventory',        icon: <Package className="w-4 h-4" />,         perm: 'inventory', zoneOnly: 'RESTAURANT', badge: 'REST' },
    ],
  },
  {
    group: 'SYSTEM',
    items: [
      { path: '/notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" />,            perm: 'notifications' },
      { path: '/actlog',     label: 'Activity Log',     icon: <Activity className="w-4 h-4" />,        perm: 'actlog' },
      { path: '/settings/users', label: 'Manage Users', icon: <Users className="w-4 h-4" />,           perm: 'users' },
    ],
  },
];

interface SidebarProps { mobile?: boolean; onClose?: () => void; }

export default function Sidebar({ mobile = false, onClose }: SidebarProps) {
  const navigate = useNavigate();
  const { user, activeZone, logout, hasPermission, isOwner } = useAuthStore();
  const { setSidebarOpen } = useUIStore();
  const accentColor = zoneAccentColor(activeZone);

  const handleLogout = () => { logout(); navigate('/login'); };
  const handleNavClick = () => { if (mobile && onClose) onClose(); setSidebarOpen(false); };

  const isVisible = (item: NavItem) => {
    if (!hasPermission(item.perm)) return false;
    if (item.zoneOnly && activeZone !== item.zoneOnly) return false;
    return true;
  };

  return (
    <aside
      className={`${mobile ? 'w-full' : 'w-[230px] shrink-0'} flex flex-col h-full`}
      style={{ background: 'linear-gradient(180deg,#ffffff 0%,#f8fafc 100%)', borderRight: '1.5px solid #e2e8f0' }}
    >
      {/* Logo header */}
      <div
        className="flex items-center justify-between px-4 py-3.5"
        style={{ borderBottom: '1.5px solid #e2e8f0', background: 'linear-gradient(135deg,rgba(8,145,178,0.04),rgba(8,145,178,0.02))' }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0"
            style={{ background: 'linear-gradient(135deg,#0891b2,#06b6d4)', boxShadow: '0 2px 8px rgba(8,145,178,0.35)' }}
          >
            🏢
          </div>
          <div>
            <h2 className="font-heading text-sm font-black leading-tight tracking-[3px] uppercase" style={{ color: '#0891b2' }}>
              SKY HIGH
            </h2>
            <p className="text-[9px] leading-tight tracking-[2px] uppercase font-body font-semibold" style={{ color: '#94a3b8' }}>
              Business Hub
            </p>
          </div>
        </div>
        {mobile && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg transition-colors"
            style={{ color: '#64748b' }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = '#f1f5f9')}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = 'transparent')}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Zone badge */}
      {activeZone && (
        <div className="px-3 py-2.5" style={{ borderBottom: '1px solid #f1f5f9' }}>
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold font-body tracking-wide"
            style={{
              background: `linear-gradient(135deg,${accentColor}18,${accentColor}08)`,
              color: accentColor,
              border: `1.5px solid ${accentColor}30`,
            }}
          >
            <div className="w-2 h-2 rounded-full dot-pulse shrink-0" style={{ background: accentColor, boxShadow: `0 0 6px ${accentColor}` }} />
            <span className="uppercase flex-1 tracking-[1.5px]">{zoneLabel(activeZone)}</span>
            {isOwner() && (
              <button
                onClick={() => { navigate('/zone-select'); handleNavClick(); }}
                title="Switch zone"
                className="shrink-0 flex items-center gap-0.5 transition-opacity hover:opacity-100 opacity-60"
              >
                <Repeat2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Nav groups */}
      <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-3">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter(isVisible);
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.group}>
              <div className="px-3 pb-1.5">
                <span className="text-[8.5px] font-black uppercase tracking-[2.5px] font-body" style={{ color: '#cbd5e1' }}>
                  {group.group}
                </span>
              </div>
              <div className="space-y-0.5">
                {visibleItems.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={handleNavClick}
                    className="block"
                  >
                    {({ isActive }) => {
                      const itemAccent = item.badge === 'REST' ? '#f97316' : accentColor;
                      return (
                        <div
                          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[11px] font-bold font-body uppercase tracking-wide transition-all duration-150 relative"
                          style={
                            isActive
                              ? {
                                  color: itemAccent,
                                  background: `${itemAccent}14`,
                                  border: `1px solid ${itemAccent}25`,
                                }
                              : {
                                  color: '#64748b',
                                  background: 'transparent',
                                  border: '1px solid transparent',
                                }
                          }
                          onMouseEnter={(e) => {
                            if (!isActive) {
                              (e.currentTarget as HTMLElement).style.color = itemAccent;
                              (e.currentTarget as HTMLElement).style.background = `${itemAccent}09`;
                              (e.currentTarget as HTMLElement).style.borderColor = `${itemAccent}18`;
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!isActive) {
                              (e.currentTarget as HTMLElement).style.color = '#64748b';
                              (e.currentTarget as HTMLElement).style.background = 'transparent';
                              (e.currentTarget as HTMLElement).style.borderColor = 'transparent';
                            }
                          }}
                        >
                          {/* Active indicator bar */}
                          {isActive && (
                            <div
                              className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full"
                              style={{ background: itemAccent }}
                            />
                          )}
                          <span
                            className="shrink-0"
                            style={{ color: isActive ? itemAccent : '#94a3b8' }}
                          >
                            {item.icon}
                          </span>
                          <span className="flex-1 min-w-0 truncate">{item.label}</span>
                          {item.badge && (
                            <span
                              className="text-[8px] font-black px-1.5 py-0.5 rounded-full shrink-0"
                              style={{
                                background: isActive ? `${itemAccent}20` : 'rgba(148,163,184,0.15)',
                                color: isActive ? itemAccent : '#94a3b8',
                                border: `1px solid ${isActive ? itemAccent + '30' : 'transparent'}`,
                              }}
                            >
                              {item.badge}
                            </span>
                          )}
                          {isActive && !item.badge && (
                            <ChevronRight className="w-3 h-3 shrink-0 opacity-40" style={{ color: itemAccent }} />
                          )}
                        </div>
                      );
                    }}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      {/* User footer */}
      <div className="px-3 py-3" style={{ borderTop: '1.5px solid #e2e8f0' }}>
        <div
          className="flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl"
          style={{ background: `${accentColor}08`, border: `1px solid ${accentColor}15` }}
        >
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-black shrink-0 font-heading"
            style={{
              background: `linear-gradient(135deg,${accentColor},${accentColor}cc)`,
              color: '#fff',
              boxShadow: `0 2px 8px ${accentColor}40`,
            }}
          >
            {user?.name?.charAt(0) || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold truncate font-body leading-tight" style={{ color: '#0f172a' }}>
              {user?.name || 'User'}
            </p>
            <p className="text-[10px] truncate font-body leading-tight mt-0.5" style={{ color: '#64748b' }}>
              {user?.role === 'OWNER' ? '👑 Owner' : `👤 ${user?.employee_id || 'Employee'}`}
            </p>
          </div>
          <button
            onClick={handleLogout}
            title="Logout"
            className="p-1.5 rounded-lg transition-all shrink-0"
            style={{ color: '#94a3b8', background: 'transparent' }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.background = 'rgba(239,68,68,0.12)';
              (e.currentTarget as HTMLElement).style.color = '#ef4444';
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.background = 'transparent';
              (e.currentTarget as HTMLElement).style.color = '#94a3b8';
            }}
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
