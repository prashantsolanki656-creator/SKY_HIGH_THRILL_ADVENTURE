import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import type { Zone } from '@/types/types';

export default function ZoneSelectorPage() {
  const navigate = useNavigate();
  const { user, setActiveZone, isOwner, logout } = useAuthStore();
  const [hovered, setHovered] = useState<Zone | null>(null);

  if (!isOwner()) { navigate('/dashboard'); return null; }

  const selectZone = (zone: Zone) => { setActiveZone(zone); navigate('/dashboard'); };
  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <div
      className="fixed inset-0 flex flex-col items-center justify-center overflow-hidden px-4"
      style={{ background: 'linear-gradient(135deg,#0c1b33,#0a2744,#0d3b5e)' }}
    >
      {/* Corner decorations */}
      <div className="login-corner tl" />
      <div className="login-corner tr" />
      <div className="login-corner bl" />
      <div className="login-corner br" />

      {/* Header */}
      <div className="text-center mb-10 z-10">
        <div className="text-5xl mb-3 select-none">🏢</div>
        <h1 className="font-heading text-3xl font-black tracking-[3px] text-white">SKY HIGH</h1>
        <p className="text-[12px] text-white/50 tracking-[3px] uppercase mt-1 font-body">
          Unified Business Hub — Select Zone
        </p>
        {user?.name && (
          <p className="mt-3 text-sm font-body text-white/60">
            Welcome back, <span className="text-white font-bold">{user.name}</span>
          </p>
        )}
      </div>

      {/* Zone cards */}
      <div className="flex gap-8 flex-wrap justify-center z-10">
        {/* Restaurant */}
        <button
          onClick={() => selectZone('RESTAURANT')}
          onMouseEnter={() => setHovered('RESTAURANT')}
          onMouseLeave={() => setHovered(null)}
          className="rounded-3xl p-9 text-center cursor-pointer transition-all duration-300 w-60"
          style={{
            background: hovered === 'RESTAURANT' ? 'rgba(249,115,22,0.22)' : 'rgba(249,115,22,0.12)',
            border: '2px solid rgba(249,115,22,0.4)',
            transform: hovered === 'RESTAURANT' ? 'translateY(-8px) scale(1.03)' : 'none',
            boxShadow: hovered === 'RESTAURANT' ? '0 20px 60px rgba(249,115,22,0.25)' : 'none',
          }}
        >
          <div className="text-6xl mb-4 select-none">🍽️</div>
          <div className="font-heading text-2xl font-black text-white tracking-[2px] mb-2">RESTAURANT</div>
          <div className="text-xs text-white/55 tracking-wide mb-4 font-body">Food &amp; Beverage Operations</div>
          <span
            className="inline-block px-4 py-1.5 rounded-full text-[11px] font-black tracking-wide font-body"
            style={{ background: 'rgba(249,115,22,0.25)', color: '#fb923c', border: '1px solid rgba(249,115,22,0.4)' }}
          >
            RESTAURANT ZONE
          </span>
        </button>

        {/* Game Zone */}
        <button
          onClick={() => selectZone('GAMEZONE')}
          onMouseEnter={() => setHovered('GAMEZONE')}
          onMouseLeave={() => setHovered(null)}
          className="rounded-3xl p-9 text-center cursor-pointer transition-all duration-300 w-60"
          style={{
            background: hovered === 'GAMEZONE' ? 'rgba(8,145,178,0.22)' : 'rgba(8,145,178,0.12)',
            border: '2px solid rgba(8,145,178,0.4)',
            transform: hovered === 'GAMEZONE' ? 'translateY(-8px) scale(1.03)' : 'none',
            boxShadow: hovered === 'GAMEZONE' ? '0 20px 60px rgba(8,145,178,0.25)' : 'none',
          }}
        >
          <div className="text-6xl mb-4 select-none">🎮</div>
          <div className="font-heading text-2xl font-black text-white tracking-[2px] mb-2">GAME ZONE</div>
          <div className="text-xs text-white/55 tracking-wide mb-4 font-body">Thrill &amp; Adventure Operations</div>
          <span
            className="inline-block px-4 py-1.5 rounded-full text-[11px] font-black tracking-wide font-body"
            style={{ background: 'rgba(8,145,178,0.25)', color: '#38bdf8', border: '1px solid rgba(8,145,178,0.4)' }}
          >
            GAME ZONE
          </span>
        </button>
      </div>

      {/* Logout */}
      <button
        onClick={handleLogout}
        className="mt-10 flex items-center gap-2 px-7 py-2.5 rounded-xl text-sm font-bold font-body uppercase tracking-wide transition-all z-10"
        style={{ background: 'rgba(239,68,68,0.15)', border: '1.5px solid rgba(239,68,68,0.4)', color: '#f87171' }}
        onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = 'rgba(239,68,68,0.25)')}
        onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = 'rgba(239,68,68,0.15)')}
      >
        <LogOut className="w-4 h-4" />
        Logout
      </button>
    </div>
  );
}
