import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import ToastNotifications from '../common/ToastNotifications';

/**
 * Shared responsive shell providing fixed dark navy sidebar, sticky top navbar,
 * main workspace container, and global toast portal.
 */
export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  const isCompactGap = pathname === '/ai-assistant';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row campus-grid-bg text-light-on-background font-body antialiased">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <Navbar
          onOpenSidebar={() => setSidebarOpen((prev) => !prev)}
        />

        <main
          className={`flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto flex flex-col ${
            isCompactGap ? 'gap-5' : 'gap-section'
          }`}
        >
          <Outlet />
        </main>
      </div>

      <ToastNotifications />
    </div>
  );
}
