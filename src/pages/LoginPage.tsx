import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn, AlertCircle, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/authStore';
import supabase from '@/lib/supabase';
import type { User } from '@/types/types';

const MAX_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const LOCKOUT_KEY = 'skyhigh_lockout';

function getLockout(): { count: number; until: number } {
  try {
    const raw = sessionStorage.getItem(LOCKOUT_KEY);
    return raw ? JSON.parse(raw) : { count: 0, until: 0 };
  } catch {
    return { count: 0, until: 0 };
  }
}

function setLockout(count: number, until = 0) {
  sessionStorage.setItem(LOCKOUT_KEY, JSON.stringify({ count, until }));
}

interface FloatCard {
  id: string;
  pos: { top?: string; bottom?: string; left?: string; right?: string };
  anim: string;
  bg: string;
  borderColor: string;
  emoji: string;
  label: string;
  stat: string;
  glow: string;
  glowColor: string;
}

const FLOAT_CARDS: FloatCard[] = [
  {
    id: 'vr',
    pos: { top: '6%', left: '1.5%' },
    anim: 'float-card-1',
    bg: 'linear-gradient(135deg,#1a1a2e,#16213e,#0f3460)',
    borderColor: 'rgba(99,102,241,0.5)',
    emoji: '🥽',
    label: 'VR GAMING',
    stat: '↑ 84 Sessions Today',
    glow: 'rgba(99,102,241,0.9)',
    glowColor: '#6366f1',
  },
  {
    id: 'trampoline',
    pos: { top: '8%', right: '1.5%' },
    anim: 'float-card-2',
    bg: 'linear-gradient(135deg,#064e3b,#065f46,#047857)',
    borderColor: 'rgba(16,185,129,0.5)',
    emoji: '🤸',
    label: 'TRAMPOLINE',
    stat: '⚡ 12 Active Now',
    glow: 'rgba(16,185,129,0.9)',
    glowColor: '#10b981',
  },
  {
    id: 'bowling',
    pos: { bottom: '16%', left: '1.5%' },
    anim: 'float-card-3',
    bg: 'linear-gradient(135deg,#7c2d12,#9a3412,#c2410c)',
    borderColor: 'rgba(251,146,60,0.5)',
    emoji: '🎳',
    label: 'BOWLING ALLEY',
    stat: '🏆 Lane 4 Open',
    glow: 'rgba(251,146,60,0.9)',
    glowColor: '#f97316',
  },
  {
    id: 'arcade',
    pos: { bottom: '18%', right: '1.5%' },
    anim: 'float-card-4',
    bg: 'linear-gradient(135deg,#4c1d95,#5b21b6,#6d28d9)',
    borderColor: 'rgba(167,139,250,0.5)',
    emoji: '🕹️',
    label: 'ARCADE ZONE',
    stat: '🎮 32 Coins Left',
    glow: 'rgba(167,139,250,0.9)',
    glowColor: '#a78bfa',
  },
  {
    id: 'cricket',
    pos: { top: '44%', left: '0.5%' },
    anim: 'float-card-5',
    bg: 'linear-gradient(135deg,#0c4a6e,#075985,#0369a1)',
    borderColor: 'rgba(56,189,248,0.5)',
    emoji: '🏏',
    label: 'CRICKET NET',
    stat: '✅ Booking Open',
    glow: 'rgba(56,189,248,0.9)',
    glowColor: '#38bdf8',
  },
  {
    id: 'dining',
    pos: { top: '42%', right: '0.5%' },
    anim: 'float-card-6',
    bg: 'linear-gradient(135deg,#701a75,#86198f,#a21caf)',
    borderColor: 'rgba(232,121,249,0.5)',
    emoji: '🍽️',
    label: 'RESTAURANT',
    stat: '🍴 Serving Now',
    glow: 'rgba(232,121,249,0.9)',
    glowColor: '#e879f9',
  },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const { setUser, setActiveZone } = useAuthStore();

  const [tab, setTab] = useState<'employee' | 'owner'>('employee');
  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lockoutTimer, setLockoutTimer] = useState(0);

  const startLockoutCountdown = useCallback((until: number) => {
    const tick = () => {
      const remaining = Math.ceil((until - Date.now()) / 1000);
      if (remaining <= 0) {
        setLockoutTimer(0);
        setLockout(0);
        setError('');
        return;
      }
      setLockoutTimer(remaining);
      setTimeout(tick, 1000);
    };
    tick();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const lockout = getLockout();
    if (lockout.until > Date.now()) {
      const remaining = Math.ceil((lockout.until - Date.now()) / 1000);
      setLockoutTimer(remaining);
      startLockoutCountdown(lockout.until);
      setError(`Account locked. Try again in ${Math.ceil(remaining / 60)} min.`);
      return;
    }

    if (!employeeId.trim() || !password.trim()) {
      setError('Please enter both Employee ID and password.');
      return;
    }

    setLoading(true);
    try {
      const { data: rows, error: rpcErr } = await supabase.rpc('authenticate_user', {
        p_employee_id: employeeId.trim(),
        p_password: password,
      });

      if (rpcErr || !rows || rows.length === 0) {
        handleFailedAttempt(lockout.count);
        return;
      }

      const user = rows[0] as User;

      if (tab === 'owner' && user.role !== 'OWNER') {
        handleFailedAttempt(lockout.count);
        return;
      }
      if (tab === 'employee' && user.role !== 'EMPLOYEE') {
        setError('Use the Owner tab to login as owner.');
        setLoading(false);
        return;
      }

      setLockout(0);
      setUser({
        id: user.id,
        employee_id: user.employee_id,
        name: user.name,
        role: user.role,
        zone: user.zone,
        permissions: user.permissions,
        is_active: user.is_active,
      });

      toast.success(`Welcome back, ${user.name}!`);

      if (user.role === 'OWNER') {
        navigate('/zone-select');
      } else {
        setActiveZone(user.zone!);
        navigate('/dashboard');
      }
    } catch {
      setError('Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleFailedAttempt = (currentCount: number) => {
    const newCount = currentCount + 1;
    if (newCount >= MAX_ATTEMPTS) {
      const until = Date.now() + LOCKOUT_MINUTES * 60 * 1000;
      setLockout(newCount, until);
      setError(`Too many failed attempts. Locked for ${LOCKOUT_MINUTES} minutes.`);
      startLockoutCountdown(until);
    } else {
      setLockout(newCount);
      setError(`Invalid credentials. ${MAX_ATTEMPTS - newCount} attempt(s) remaining.`);
    }
    setLoading(false);
  };

  const isLocked = lockoutTimer > 0;
  const formatCountdown = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
      style={{ background: 'linear-gradient(135deg,#0c1b33 0%,#0a2744 30%,#0d3b5e 60%,#0a2744 100%)' }}
    >
      {/* Scan line */}
      <div className="scan-line absolute left-0 right-0 top-0 h-0.5" />

      {/* Corner decorations */}
      <div className="login-corner tl" />
      <div className="login-corner tr" />
      <div className="login-corner bl" />
      <div className="login-corner br" />

      {/* Floating activity cards — visible md+ */}
      {FLOAT_CARDS.map((card) => (
        <div
          key={card.id}
          className={`absolute pointer-events-none z-0 md:flex hidden flex-col items-center justify-center gap-1 rounded-2xl overflow-hidden ${card.anim}`}
          style={{
            width: 164,
            minHeight: 128,
            top: card.pos.top,
            bottom: card.pos.bottom,
            left: card.pos.left,
            right: card.pos.right,
            background: card.bg,
            boxShadow: `0 8px 32px rgba(0,0,0,0.55), 0 0 24px ${card.glowColor}30, inset 0 1px 0 rgba(255,255,255,0.12)`,
            border: `1.5px solid ${card.borderColor}`,
            padding: '16px 12px',
          }}
        >
          {/* Glow ring */}
          <div style={{
            position: 'absolute', inset: 0,
            background: `radial-gradient(ellipse at 50% 0%, ${card.glowColor}25 0%, transparent 70%)`,
            pointerEvents: 'none',
          }} />
          {/* Top shimmer line */}
          <div style={{
            position: 'absolute', top: 0, left: 0, right: 0, height: 2,
            background: `linear-gradient(90deg, transparent, ${card.glowColor}cc, transparent)`,
          }} />
          <div style={{ fontSize: 36, filter: `drop-shadow(0 0 14px ${card.glow}) drop-shadow(0 0 4px ${card.glow})`, position: 'relative', zIndex: 1 }}>
            {card.emoji}
          </div>
          <div className="font-heading text-white font-black tracking-[2.5px] uppercase text-center" style={{ fontSize: 10, position: 'relative', zIndex: 1 }}>
            {card.label}
          </div>
          <div style={{
            fontSize: 9, color: card.glowColor, fontWeight: 700, fontFamily: "'Exo 2',sans-serif",
            letterSpacing: '0.5px', textAlign: 'center', position: 'relative', zIndex: 1,
            background: `${card.glowColor}20`, border: `1px solid ${card.glowColor}40`,
            padding: '2px 8px', borderRadius: 20, marginTop: 2, whiteSpace: 'nowrap',
          }}>
            {card.stat}
          </div>
        </div>
      ))}

      {/* Orbital rings — behind card */}
      <div className="absolute pointer-events-none z-0 hidden md:block" style={{ top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }}>
        <div className="login-orbit-1" style={{ width: 500, height: 500, borderRadius: '50%', border: '1px solid rgba(8,145,178,0.12)', position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }} />
        <div className="login-orbit-2" style={{ width: 720, height: 720, borderRadius: '50%', border: '1px solid rgba(8,145,178,0.07)', position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }} />
        <div className="login-orbit-3" style={{ width: 920, height: 920, borderRadius: '50%', border: '1px dashed rgba(8,145,178,0.05)', position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }} />
      </div>

      {/* Star particles */}
      {[
        { size: 3, top: '14%', left: '22%', dur: '3.5s', delay: '0s' },
        { size: 2, top: '28%', left: '8%',  dur: '4.2s', delay: '0.8s' },
        { size: 4, top: '65%', left: '18%', dur: '3.0s', delay: '1.5s' },
        { size: 2, top: '78%', left: '30%', dur: '5.0s', delay: '0.3s' },
        { size: 3, top: '20%', left: '78%', dur: '3.8s', delay: '1.2s' },
        { size: 2, top: '55%', left: '88%', dur: '4.5s', delay: '0.6s' },
        { size: 4, top: '80%', left: '75%', dur: '3.2s', delay: '2.0s' },
        { size: 2, top: '40%', left: '92%', dur: '4.0s', delay: '0.9s' },
        { size: 3, top: '10%', left: '55%', dur: '3.6s', delay: '0.4s' },
        { size: 2, top: '92%', left: '48%', dur: '4.8s', delay: '1.7s' },
        { size: 3, top: '35%', left: '5%',  dur: '3.3s', delay: '2.3s' },
        { size: 2, top: '70%', left: '95%', dur: '5.2s', delay: '0.1s' },
      ].map((s, i) => (
        <div
          key={i}
          className="login-star pointer-events-none"
          style={{ width: s.size, height: s.size, top: s.top, left: s.left, animationDuration: s.dur, animationDelay: s.delay, position: 'absolute', zIndex: 0 }}
        />
      ))}

      {/* Animated bubbles */}
      {[
        { w: 90,  left: '12%', dur: '14s', delay: '0s' },
        { w: 55,  left: '72%', dur: '10s', delay: '3s' },
        { w: 110, left: '38%', dur: '17s', delay: '6s' },
        { w: 45,  left: '83%', dur: '11s', delay: '1s' },
        { w: 70,  left: '55%', dur: '13s', delay: '4.5s' },
        { w: 35,  left: '25%', dur: '9s',  delay: '7s' },
      ].map((b, i) => (
        <div
          key={i}
          className="login-bubble"
          style={{ width: b.w, height: b.w, left: b.left, animationDuration: b.dur, animationDelay: b.delay }}
        />
      ))}

      {/* Login Card */}
      <div className="relative z-10 w-full max-w-[400px] mx-4 card-entrance">
        <div
          className="rounded-3xl overflow-hidden"
          style={{
            background: '#ffffff',
            border: '1px solid rgba(8,145,178,0.15)',
            boxShadow: '0 20px 60px rgba(0,0,0,0.4), 0 0 0 1px rgba(8,145,178,0.1)',
          }}
        >
          {/* Logo area */}
          <div className="text-center px-7 pt-8 pb-5">
            <div className="text-5xl mb-2 select-none">🏢</div>
            <h1 className="font-heading text-2xl font-bold tracking-widest" style={{ color: '#0891b2' }}>
              SKY HIGH
            </h1>
            <p className="text-xs mt-1 tracking-[3px] uppercase" style={{ color: '#64748b' }}>
              Thrill Adventure — Business Hub
            </p>
          </div>

          {/* Tab switcher */}
          <div className="px-7 pb-2">
            <div
              className="flex gap-2 rounded-xl p-1"
              style={{ background: '#f1f5f9' }}
            >
              {(['employee', 'owner'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => { setTab(t); setError(''); }}
                  className="flex-1 py-2.5 rounded-lg text-xs font-bold font-body uppercase tracking-wide transition-all"
                  style={
                    tab === t
                      ? t === 'owner'
                        ? { background: 'linear-gradient(135deg,#7c3aed,#a78bfa)', color: '#fff', boxShadow: '0 2px 10px rgba(124,58,237,0.4)' }
                        : { background: 'linear-gradient(135deg,#0891b2,#06b6d4)', color: '#fff', boxShadow: '0 2px 10px rgba(8,145,178,0.4)' }
                      : { color: '#64748b', background: 'transparent' }
                  }
                >
                  {t === 'employee' ? '👤 Employee' : '👑 Owner'}
                </button>
              ))}
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="px-7 pt-4 pb-7 space-y-4">
            {tab === 'owner' && (
              <div
                className="rounded-lg px-4 py-2 text-xs font-body font-semibold"
                style={{ background: 'rgba(8,145,178,0.06)', border: '1px solid rgba(8,145,178,0.2)', color: '#0891b2' }}
              >
                🔐 Owner access grants full zone management
              </div>
            )}

            {/* Employee ID */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-widest mb-1.5" style={{ color: '#64748b' }}>
                Employee ID
              </label>
              <input
                type="text"
                placeholder={tab === 'owner' ? 'OWNER' : 'e.g. EMP001'}
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value.toUpperCase())}
                disabled={isLocked || loading}
                autoComplete="username"
                className="w-full rounded-lg px-4 py-3 text-sm font-semibold font-body uppercase transition-all outline-none"
                style={{
                  background: '#f8fafc',
                  border: '1.5px solid #e2e8f0',
                  color: '#0f172a',
                }}
                onFocus={(e) => { e.target.style.borderColor = '#0891b2'; e.target.style.boxShadow = '0 0 0 3px rgba(8,145,178,0.15)'; }}
                onBlur={(e) => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-widest mb-1.5" style={{ color: '#64748b' }}>
                Password
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLocked || loading}
                  autoComplete="current-password"
                  className="w-full rounded-lg px-4 py-3 pr-11 text-sm font-semibold font-body transition-all outline-none"
                  style={{
                    background: '#f8fafc',
                    border: '1.5px solid #e2e8f0',
                    color: '#0f172a',
                  }}
                  onFocus={(e) => { e.target.style.borderColor = '#0891b2'; e.target.style.boxShadow = '0 0 0 3px rgba(8,145,178,0.15)'; }}
                  onBlur={(e) => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
                  style={{ color: '#94a3b8' }}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div
                className="flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm"
                style={{
                  background: 'rgba(239,68,68,0.1)',
                  border: '1px solid rgba(239,68,68,0.3)',
                  color: '#ef4444',
                }}
              >
                {isLocked ? <Clock className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />}
                <span>
                  {error}
                  {isLocked && <span className="ml-1 font-mono font-bold">{formatCountdown(lockoutTimer)}</span>}
                </span>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={isLocked || loading}
              className="w-full py-3.5 rounded-xl text-sm font-bold font-body uppercase tracking-widest text-white transition-all flex items-center justify-center gap-2 disabled:opacity-60"
              style={
                tab === 'owner'
                  ? { background: 'linear-gradient(135deg,#7c3aed,#a78bfa)' }
                  : { background: 'linear-gradient(135deg,#0891b2,#06b6d4)' }
              }
              onMouseEnter={(e) => { if (!isLocked && !loading) (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px)'; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.transform = ''; }}
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          {/* Hint */}
          <div className="px-7 pb-6 text-center text-xs font-body" style={{ color: '#64748b' }}>
            Default owner:{' '}
            <span className="font-mono font-bold" style={{ color: '#0891b2' }}>OWNER</span>
            {' '}/ password:{' '}
            <span className="font-mono font-bold" style={{ color: '#0891b2' }}>skyhigh123</span>
          </div>
        </div>
      </div>

      {/* Activity badges strip */}
      <div className="absolute bottom-0 left-0 right-0 flex items-center justify-center gap-2 pb-3 pt-2 px-4 z-10 pointer-events-none flex-wrap"
        style={{ background: 'linear-gradient(to top, rgba(10,39,68,0.95), transparent)' }}>
        {[
          { icon: '🎮', label: 'VR GAMING',   color: '#6366f1' },
          { icon: '🏏', label: 'CRICKET',      color: '#38bdf8' },
          { icon: '🎳', label: 'BOWLING',      color: '#f97316' },
          { icon: '🥽', label: 'VR ZONE',      color: '#a78bfa' },
          { icon: '🤸', label: 'TRAMPOLINE',   color: '#10b981' },
          { icon: '🍽️', label: 'RESTAURANT',   color: '#e879f9' },
        ].map((b, i) => (
          <div
            key={i}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black font-body tracking-[1.5px] uppercase badge-pop-in"
            style={{
              background: `${b.color}18`,
              border: `1px solid ${b.color}40`,
              color: b.color,
              animationDelay: `${0.6 + i * 0.12}s`,
              boxShadow: `0 0 12px ${b.color}20`,
            }}
          >
            <span>{b.icon}</span>
            <span>{b.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
