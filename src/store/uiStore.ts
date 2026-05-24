import { create } from 'zustand';

interface UIState {
  sidebarOpen: boolean;
  notificationDrawerOpen: boolean;
  syncStatus: 'live' | 'syncing' | 'offline';
  lastSyncedAt: string | null;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setNotificationDrawerOpen: (open: boolean) => void;
  setSyncStatus: (status: 'live' | 'syncing' | 'offline') => void;
  setLastSyncedAt: (time: string) => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarOpen: false,
  notificationDrawerOpen: false,
  syncStatus: 'offline',
  lastSyncedAt: null,

  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setNotificationDrawerOpen: (open) => set({ notificationDrawerOpen: open }),
  setSyncStatus: (status) => set({ syncStatus: status }),
  setLastSyncedAt: (time) => set({ lastSyncedAt: time }),
}));
