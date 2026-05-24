import { useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import Header from './Header';
import Sidebar from './Sidebar';
import NotificationDrawer from '@/components/features/NotificationDrawer';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import { useRealtimeSync } from '@/hooks/useRealtime';
import { zoneColorClass } from '@/lib/helpers';

export default function AppShell() {
  const navigate = useNavigate();
  const { isAuthenticated, activeZone, user } = useAuthStore();
  const { sidebarOpen, setSidebarOpen } = useUIStore();
  useRealtimeSync();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (user?.role === 'OWNER' && !activeZone) {
      navigate('/zone-select');
    }
  }, [isAuthenticated, activeZone, user, navigate]);

  if (!isAuthenticated) return null;

  const zoneClass = zoneColorClass(activeZone);

  return (
    <div className={`flex min-h-screen w-full bg-background ${zoneClass}`}>
      {/* Desktop Sidebar */}
      <div className="hidden lg:flex flex-col shrink-0">
        <Sidebar />
      </div>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 z-40 lg:hidden"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.div
              initial={{ x: -240 }}
              animate={{ x: 0 }}
              exit={{ x: -240 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="fixed left-0 top-0 bottom-0 w-[240px] z-50 lg:hidden"
            >
              <Sidebar mobile onClose={() => setSidebarOpen(false)} />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex-1 min-w-0 overflow-x-hidden flex flex-col">
        <Header />
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {/* Notification Drawer */}
      <NotificationDrawer />
    </div>
  );
}
