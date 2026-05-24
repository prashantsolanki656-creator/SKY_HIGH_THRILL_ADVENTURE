import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthUser, Zone } from '@/types/types';

interface AuthState {
  user: AuthUser | null;
  activeZone: Zone | null;
  isAuthenticated: boolean;
  setUser: (user: AuthUser) => void;
  setActiveZone: (zone: Zone) => void;
  logout: () => void;
  hasPermission: (perm: string) => boolean;
  isOwner: () => boolean;
  canAccessZone: (zone: Zone) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      activeZone: null,
      isAuthenticated: false,

      setUser: (user) =>
        set({
          user,
          isAuthenticated: true,
          activeZone: user.role === 'OWNER' ? get().activeZone : user.zone,
        }),

      setActiveZone: (zone) => set({ activeZone: zone }),

      logout: () => set({ user: null, activeZone: null, isAuthenticated: false }),

      hasPermission: (perm) => {
        const { user } = get();
        if (!user) return false;
        if (user.role === 'OWNER') return true;
        return user.permissions.includes(perm);
      },

      isOwner: () => get().user?.role === 'OWNER',

      canAccessZone: (zone) => {
        const { user } = get();
        if (!user) return false;
        if (user.role === 'OWNER') return true;
        return user.zone === zone;
      },
    }),
    {
      name: 'skyhigh-auth',
      partialize: (state) => ({
        user: state.user,
        activeZone: state.activeZone,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
