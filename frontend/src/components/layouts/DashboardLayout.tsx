import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { Badge } from '../ui/Badge';
import { Dropdown } from '../ui/Dropdown';
import { GlobalSearchBar } from '../search/GlobalSearchBar';
import {
  Menu,
  X,
  LogOut,
  User as UserIcon,
  ChevronDown,
  Activity,
  ShieldCheck,
  Bell,
} from 'lucide-react';
import { cn } from '../../utils/cn';

export interface DashboardNavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  badge?: string;
}

export interface DashboardNavGroup {
  title: string;
  items: DashboardNavItem[];
}

export interface DashboardLayoutProps {
  roleLabel: string;
  badgeVariant?: 'default' | 'success' | 'warning' | 'danger' | 'info';
  navItems: DashboardNavItem[];
  navGroups?: DashboardNavGroup[];
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  roleLabel,
  badgeVariant = 'info',
  navItems,
  navGroups,
}) => {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (!sidebarOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebarOpen]);

  useEffect(() => {
    let isMounted = true;
    const fetchUnread = async () => {
      try {
        const res = await api.get<{ unreadCount?: number }>('/api/v1/notifications');
        if (isMounted && typeof res?.unreadCount === 'number') {
          setUnreadCount(res.unreadCount);
        }
      } catch {
        // non-fatal
      }
    };
    fetchUnread();
    const interval = window.setInterval(() => {
      void fetchUnread();
    }, 30000);
    const handleSync = () => {
      void fetchUnread();
    };
    window.addEventListener('tgl:notifications-updated', handleSync);
    return () => {
      isMounted = false;
      window.clearInterval(interval);
      window.removeEventListener('tgl:notifications-updated', handleSync);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row overflow-x-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-sky-700 focus:text-white focus:rounded-lg focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 md:hidden backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-white flex flex-col justify-between transition-transform duration-200 ease-in-out md:translate-x-0 md:static md:z-auto',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        aria-label="Sidebar Navigation"
      >
        {/* Sidebar Brand Header */}
        <div>
          <div className="h-16 px-6 flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-sky-500 flex items-center justify-center text-white font-extrabold text-lg shadow-sm">
                TGL
              </div>
              <div>
                <span className="text-sm font-bold text-white tracking-tight block leading-tight">
                  Thakral Learning
                </span>
                <span className="text-[10px] text-sky-400 font-semibold block tracking-wider uppercase">
                  Employability LMS
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="md:hidden text-slate-400 hover:text-white p-1"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* User Role Tag */}
          <div className="px-5 py-4 bg-slate-800/40 border-b border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                Portal Mode
              </span>
              <Badge variant={badgeVariant} size="sm" className="whitespace-nowrap shrink-0">
                {roleLabel}
              </Badge>
            </div>
            <p className="text-xs font-semibold text-slate-100 mt-2.5 truncate" title={user?.name || ''}>
              {user?.name || 'Authorized User'}
            </p>
            <p className="text-[11px] text-slate-400 truncate" title={user?.email || ''}>
              {user?.email}
            </p>
          </div>

          {/* Navigation Links */}
          <nav className="px-3 py-4 space-y-4 overflow-y-auto" aria-label="Portal Navigation">
            {(navGroups && navGroups.length > 0 ? navGroups : [{ title: '', items: navItems }]).map(
              (group, groupIdx) => (
                <div key={group.title || `group-${groupIdx}`} className="space-y-1">
                  {group.title && (
                    <p className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {group.title}
                    </p>
                  )}
                  {group.items.map((item) => {
                    const dynamicBadge =
                      item.badge ??
                      (item.path.endsWith('/notifications') && unreadCount > 0
                        ? unreadCount > 99
                          ? '99+'
                          : String(unreadCount)
                        : undefined);
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        end
                        onClick={() => setSidebarOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors duration-150',
                            isActive
                              ? 'bg-sky-600 text-white shadow-sm'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          )
                        }
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="shrink-0">{item.icon}</span>
                          <span className="truncate">{item.label}</span>
                        </div>
                        {dynamicBadge && (
                          <span
                            className={cn(
                              'px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums shrink-0',
                              item.path.endsWith('/notifications')
                                ? 'bg-rose-500 text-white'
                                : 'bg-sky-500/30 text-sky-200'
                            )}
                          >
                            {dynamicBadge}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              )
            )}

            {/* Diagnostics shortcut for testing & verification */}
            <div className="pt-4 mt-4 border-t border-slate-800">
              <NavLink
                to="/diagnostics"
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors',
                    isActive
                      ? 'bg-slate-800 text-sky-400 font-semibold'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  )
                }
              >
                <Activity className="w-4 h-4 text-sky-400" />
                <span>Diagnostics & Health</span>
              </NavLink>
            </div>
          </nav>
        </div>

        {/* Sidebar Footer Logout */}
        <div className="p-4 border-t border-slate-800">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-rose-300 hover:bg-rose-950/40 hover:text-rose-200 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out Session</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-semibold text-slate-500 hidden sm:inline whitespace-nowrap">
                TGL Employability LMS
              </span>
              <span className="text-slate-300 hidden sm:inline">•</span>
              <span className="text-xs font-bold text-slate-800 truncate">{roleLabel}</span>
            </div>
          </div>

          {/* Global AI-Powered Search Bar across Student, Trainer, and Admin Portals */}
          <GlobalSearchBar />

          {/* Right Header User Controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-medium border border-emerald-200 whitespace-nowrap">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Session Authenticated</span>
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => navigate(`/${user?.role?.toLowerCase() || 'student'}/notifications`)}
              className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
              aria-label="View notifications"
              title="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white shadow-sm tabular-nums">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            {/* Profile Dropdown */}
            <Dropdown
              align="right"
              trigger={({ isOpen, toggle }) => (
                <button
                  type="button"
                  onClick={toggle}
                  className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 transition-colors text-slate-700"
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                >
                  {user?.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name || 'User avatar'}
                      className="w-8 h-8 rounded-full object-cover border border-sky-200 shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center font-bold text-xs border border-sky-200 shrink-0">
                      {user?.name ? user.name.charAt(0).toUpperCase() : <UserIcon className="w-4 h-4" />}
                    </div>
                  )}
                  <div className="hidden md:block text-left">
                    <p
                      className="text-xs font-bold text-slate-900 leading-tight truncate max-w-[180px] lg:max-w-[230px]"
                      title={user?.name}
                    >
                      {user?.name}
                    </p>
                    <p className="text-[10px] text-slate-500 leading-tight capitalize">
                      {user?.role.toLowerCase()}
                    </p>
                  </div>
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              )}
            >
              {(close) => (
                <>
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="font-bold text-slate-900">{user?.name}</p>
                    <p className="text-slate-500 truncate">{user?.email}</p>
                    <Badge variant={badgeVariant} size="sm" className="mt-1.5">
                      {user?.role}
                    </Badge>
                  </div>
                  <div className="py-1 border-b border-slate-100">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        close();
                        navigate(`/${user?.role?.toLowerCase() || 'student'}/profile`);
                      }}
                      className="w-full text-left px-4 py-2 text-slate-700 hover:bg-slate-50 font-medium flex items-center gap-2"
                    >
                      <UserIcon className="w-4 h-4 text-slate-400" />
                      Profile & Security
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        close();
                        navigate(`/${user?.role?.toLowerCase() || 'student'}/notifications`);
                      }}
                      className="w-full text-left px-4 py-2 text-slate-700 hover:bg-slate-50 font-medium flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-slate-400" />
                        Notifications
                      </div>
                      {unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 tabular-nums">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      close();
                      void handleLogout();
                    }}
                    className="w-full text-left px-4 py-2 text-rose-600 hover:bg-rose-50 font-medium flex items-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </>
              )}
            </Dropdown>
          </div>
        </header>

        {/* Content Outlet */}
        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
