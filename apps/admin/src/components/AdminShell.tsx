'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Bell,
  Briefcase,
  ChevronRight,
  ClipboardList,
  Droplets,
  FileText,
  Fingerprint,
  FlaskConical,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Shield,
  ShoppingCart,
  Stethoscope,
  Sun,
  Tag,
  Tractor,
  TrendingUp,
  X,
} from 'lucide-react';
import { MODULES, ModuleCode } from '@holstein/constants';
import { hasPermission } from '@holstein/shared-utils';
import { useAdminAuthStore } from '@/store/adminAuthStore';
import { HolsteinAdminLogo } from '@/components/HolsteinAdminLogo';
import { adminApiClient } from '@/lib/api';
import { formatLabel } from '@/lib/formatLabel';

interface NavItem {
  href: string;
  label: string;
  module?: ModuleCode;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Dashboard', module: MODULES.DASHBOARD, icon: LayoutDashboard },
  { href: '/farms', label: 'Farm Management', module: MODULES.FARMS, icon: Tractor },
  { href: '/animals', label: 'Animal Registry', module: MODULES.ANIMALS, icon: Activity },
  { href: '/veterinary', label: 'Veterinary', module: MODULES.VETERINARY, icon: Stethoscope },
  { href: '/milk-collection', label: 'Milk Collection', module: MODULES.MILK_COLLECTION, icon: Droplets },
  { href: '/milk-quality', label: 'Quality Management', module: MODULES.MILK_QUALITY, icon: FlaskConical },
  { href: '/products', label: 'Products & Inventory', module: MODULES.PRODUCTS, icon: Package },
  { href: '/orders', label: 'Orders & Payments', module: MODULES.ORDERS, icon: ShoppingCart },
  { href: '/crm', label: 'CRM & Leads', module: MODULES.LEADS, icon: ClipboardList },
  { href: '/sales', label: 'Sales Management', module: MODULES.SALES_VISITS, icon: TrendingUp },
  { href: '/hrm', label: 'HRM & Attendance', module: MODULES.ATTENDANCE, icon: Briefcase },
  { href: '/offers', label: 'Offers & Popups', module: MODULES.PROMOTIONS, icon: Tag },
  { href: '/cms', label: 'CMS', module: MODULES.CMS, icon: FileText },
  { href: '/users', label: 'Users & Permissions', module: MODULES.USERS, icon: Shield },
  { href: '/audit-logs', label: 'Deleted Items & Logs', module: MODULES.AUDIT_LOGS, icon: History },
];

const THEME_STORAGE_KEY = 'holstein_admin_theme';
const SIDEBAR_STORAGE_KEY = 'holstein_admin_sidebar_collapsed';

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, isHydrated, logout } = useAdminAuthStore();
  const [collapsed, setCollapsed] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') {
      setTheme('dark');
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    if (window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true') {
      setCollapsed(true);
    }
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleFsChange = () => {
      if (!document.fullscreenElement) {
        // Keep workspace state in sync if user presses browser ESC to leave native fullscreen
        setIsFullScreen((prev) => prev);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullScreen) {
        setIsFullScreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isFullScreen]);

  const toggleFullScreen = () => {
    setIsFullScreen((prev) => {
      const next = !prev;
      if (typeof document !== 'undefined') {
        if (next && !document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => undefined);
        } else if (!next && document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => undefined);
        }
      }
      return next;
    });
  };

  const toggleSidebar = () => {
    setCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? 'true' : 'false');
      }
      return next;
    });
  };

  const toggleTheme = (next: 'light' | 'dark') => {
    setTheme(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
      document.documentElement.classList.toggle('dark', next === 'dark');
    }
  };

  const { data: notifications } = useQuery({
    queryKey: ['admin-notifications', user?._id],
    queryFn: async () => (await adminApiClient.erp.getNotifications()).data,
    enabled: Boolean(user),
  });

  const canUseAttendance = user ? hasPermission(user, MODULES.ATTENDANCE, 'VIEW') : false;

  const { data: hrmQuick } = useQuery({
    queryKey: ['admin-hrm-quick', user?._id],
    queryFn: async () => (await adminApiClient.hrm.getDashboard()).data,
    enabled: Boolean(user && canUseAttendance),
  });

  const quickPunchMutation = useMutation({
    mutationFn: async (isPunchedIn: boolean) =>
      isPunchedIn
        ? adminApiClient.hrm.checkOut({ source: 'Admin Portal' })
        : adminApiClient.hrm.checkIn({ source: 'Admin Portal' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-quick'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-hrm-attendance'] });
    },
  });

  useEffect(() => {
    if (isHydrated && !user && pathname !== '/login') {
      router.replace('/login');
    }
  }, [isHydrated, user, pathname, router]);

  useEffect(() => {
    setMobileOpen(false);
    setSearchQuery('');
  }, [pathname]);

  const visibleNav = useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) => !item.module || (user ? hasPermission(user, item.module, 'VIEW') : false),
      ),
    [user],
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return visibleNav.filter((item) => item.label.toLowerCase().includes(q)).slice(0, 6);
  }, [searchQuery, visibleNav]);

  if (pathname === '/login') {
    return <>{children}</>;
  }

  if (!isHydrated || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF6EC] text-sm text-gray-700 dark:bg-[#0B0F13] dark:text-slate-300">
        Loading Holstein Enterprise Workspace...
      </div>
    );
  }

  const unreadCount = (notifications || []).filter((n) => !n.isRead).length;
  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const renderSidebarInner = (isCollapsedView: boolean) => (
    <>
      <div className="flex items-center justify-center border-b border-[#EAE0CA] px-4 py-4 dark:border-[#1E262F]">
        <HolsteinAdminLogo variant="sidebar" collapsed={isCollapsedView} />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              className={`group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition ${
                active
                  ? 'bg-gradient-to-r from-[#C89F4E] to-[#AC8134] font-semibold text-white shadow-sm'
                  : 'text-[#3B3A36] hover:bg-[#F1E7D1] dark:text-slate-300 dark:hover:bg-white/5'
              }`}
            >
              <span className="flex items-center gap-3 truncate">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active
                      ? 'text-white'
                      : 'text-[#8B7141] group-hover:text-[#A57C36] dark:text-slate-400 dark:group-hover:text-[#E5BD6B]'
                  }`}
                />
                {!isCollapsedView && <span className="truncate">{item.label}</span>}
              </span>
              {!isCollapsedView && item.badge ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    active
                      ? 'bg-white/25 text-white'
                      : 'bg-[#EDE1C7] text-[#7D5E29] dark:bg-white/10 dark:text-[#DFB664]'
                  }`}
                >
                  {item.badge}
                </span>
              ) : !isCollapsedView ? (
                <ChevronRight
                  className={`h-3.5 w-3.5 opacity-0 transition group-hover:opacity-60 ${
                    active ? 'text-white opacity-80' : ''
                  }`}
                />
              ) : null}
            </Link>
          );
        })}
      </nav>

      {!isCollapsedView && (
        <div className="mx-3 mb-2 rounded-2xl border border-[#EAE0CA]/80 bg-[#F4ECD9]/60 px-3.5 py-3 text-center dark:border-[#1E262F] dark:bg-[#141B22]">
          <p className="text-[11px] font-medium italic leading-snug text-[#8F6B2E] dark:text-[#D9B160]">
            &ldquo;Science Based Nutrition for a Prosperous Tomorrow&rdquo;
          </p>
        </div>
      )}

      <div className="border-t border-[#EAE0CA] p-3 dark:border-[#1E262F]">
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.replace('/login');
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#4B4436] transition hover:bg-[#F1E7D1] dark:text-slate-300 dark:hover:bg-white/5"
        >
          <LogOut className="h-4 w-4 shrink-0 text-[#9A7432] dark:text-[#DFB664]" />
          {!isCollapsedView && <span>Logout</span>}
        </button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen w-full bg-[#FAF6EC] text-gray-900 transition-colors dark:bg-[#0B0F13] dark:text-slate-100">
      {/* Desktop Sidebar — Completely hidden when collapsed or in Full Screen mode */}
      {!collapsed && !isFullScreen && (
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-[#E8DEC8] bg-[#FBF8F0] transition-all duration-200 dark:border-[#1E262F] dark:bg-[#0F1418] lg:flex">
          {renderSidebarInner(false)}
        </aside>
      )}

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && !isFullScreen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 flex-col border-r border-[#E8DEC8] bg-[#FBF8F0] shadow-2xl dark:border-[#1E262F] dark:bg-[#0F1418]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-gray-500 hover:bg-black/5 dark:text-slate-400"
              aria-label="Close Sidebar"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarInner(false)}
          </aside>
        </div>
      )}

      {/* Floating Exit Full Screen Pill when Full Screen Mode is active on any route */}
      {isFullScreen && (
        <button
          type="button"
          onClick={toggleFullScreen}
          className="fixed right-4 top-3 z-50 inline-flex items-center gap-2 rounded-full border border-[#C89F4E]/50 bg-white/95 px-4 py-2 text-xs font-bold text-gray-900 shadow-xl backdrop-blur transition hover:bg-[#FDF3DB] dark:border-[#C89F4E]/40 dark:bg-[#141A20]/95 dark:text-white dark:hover:bg-[#1F2730]"
        >
          <Minimize2 className="h-3.5 w-3.5 text-[#A57C36]" />
          Exit Full Screen
        </button>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {!isFullScreen && (
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#E8DEC8] bg-white/95 px-4 py-3 backdrop-blur dark:border-[#1F2730] dark:bg-[#12171D]/95 sm:px-6">
            <div className="flex flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg p-2 text-gray-600 hover:bg-[#FAF5E8] dark:text-slate-300 dark:hover:bg-white/5 lg:hidden"
                aria-label="Open Navigation"
              >
                <Menu className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={toggleSidebar}
                title={collapsed ? 'Show Left Sidebar' : 'Hide Left Sidebar'}
                className="hidden items-center gap-1.5 rounded-lg border border-[#E8DEC8] bg-[#FAF5E8] px-3 py-1.5 text-xs font-bold text-gray-700 transition hover:bg-[#EFE7D4] dark:border-[#28323D] dark:bg-[#192028] dark:text-slate-200 dark:hover:bg-white/10 lg:inline-flex"
                aria-label="Toggle Left Sidebar"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4 text-[#A57C36]" />
                ) : (
                  <PanelLeftClose className="h-4 w-4 text-[#A57C36]" />
                )}
                <span>{collapsed ? 'Show Sidebar' : 'Hide Sidebar'}</span>
              </button>

            {/* Quick Search Pill matching mockup */}
            <div className="relative hidden w-full max-w-xs sm:block">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A57C36] dark:text-[#DFB664]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search modules..."
                className="w-full rounded-full border border-[#E8DEC8] bg-[#FAF5E8] py-2 pl-9 pr-4 text-xs text-gray-800 outline-none focus:border-[#C69C4E] dark:border-[#29333E] dark:bg-[#192028] dark:text-slate-100"
              />
              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-11 z-40 rounded-2xl border border-[#E8DEC8] bg-white p-1.5 shadow-lg dark:border-[#242E38] dark:bg-[#141A20]">
                  {searchResults.map((item) => (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => {
                        router.push(item.href);
                        setSearchQuery('');
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-gray-800 hover:bg-[#FAF5E8] dark:text-slate-200 dark:hover:bg-white/5"
                    >
                      <item.icon className="h-3.5 w-3.5 text-[#A57C36]" />
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="hidden items-center gap-2 rounded-full border border-[#E8DEC8] bg-[#FAF5E8] px-3.5 py-1.5 text-xs dark:border-[#28323D] dark:bg-[#182028] xl:flex">
              <MapPin className="h-3.5 w-3.5 text-[#A57C36] dark:text-[#DFB664]" />
              <div>
                <div className="font-semibold text-gray-800 dark:text-slate-200">
                  Green Valley Dairy Region
                </div>
                <div className="text-[10px] text-gray-500 dark:text-slate-400">
                  Holstein Nutrition HQ
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3.5">
            <button
              type="button"
              onClick={toggleFullScreen}
              title="Open Current Section in Full Screen"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8DEC8] bg-[#FAF5E8] px-3 py-1.5 text-xs font-bold text-gray-800 transition hover:bg-[#EFE7D4] dark:border-[#28323D] dark:bg-[#192028] dark:text-slate-200 dark:hover:bg-white/10"
            >
              <Maximize2 className="h-3.5 w-3.5 text-[#A57C36]" />
              <span className="hidden sm:inline">Full Screen</span>
            </button>
            {canUseAttendance && (() => {
              const att = hrmQuick?.myTodayAttendance;
              const isPunchedIn = Boolean(att?.checkInTime && !att?.checkOutTime);
              return (
                <button
                  type="button"
                  onClick={() => quickPunchMutation.mutate(isPunchedIn)}
                  disabled={quickPunchMutation.isPending}
                  title={isPunchedIn ? 'Click to Check Out (Admin Portal)' : 'Click to Check In (Admin Portal)'}
                  className={`hidden items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-bold transition md:inline-flex ${
                    isPunchedIn
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'border-[#E8DEC8] bg-[#FAF5E8] text-[#8F6526] hover:bg-[#EFE4C8] dark:border-[#28323D] dark:bg-[#192028] dark:text-[#E5BD6B]'
                  }`}
                >
                  <Fingerprint className={`h-3.5 w-3.5 ${isPunchedIn ? 'text-emerald-600' : 'text-red-500'}`} />
                  <span>
                    {quickPunchMutation.isPending
                      ? 'Updating...'
                      : isPunchedIn
                        ? `Punched In • ${att?.inFormatted || 'Today'}`
                        : att?.outFormatted
                          ? `Punched Out (${att.durationFormatted})`
                          : 'Punch In'}
                  </span>
                </button>
              );
            })()}

            {/* Light / Dark Theme Switcher matching dual-theme mockup */}
            <div
              className="flex items-center rounded-full border border-[#E8DEC8] bg-[#FAF5E8] p-0.5 dark:border-[#28323D] dark:bg-[#192028]"
              role="group"
              aria-label="Theme Switcher"
            >
              <button
                type="button"
                onClick={() => toggleTheme('light')}
                title="Light Cream & Gold Theme"
                className={`rounded-full p-1.5 transition ${
                  theme === 'light'
                    ? 'bg-gradient-to-r from-[#C89F4E] to-[#A67C36] text-white shadow-xs'
                    : 'text-gray-500 hover:text-gray-800 dark:text-slate-400'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => toggleTheme('dark')}
                title="Dark Obsidian & Gold Theme"
                className={`rounded-full p-1.5 transition ${
                  theme === 'dark'
                    ? 'bg-gradient-to-r from-[#C89F4E] to-[#A67C36] text-white shadow-xs'
                    : 'text-gray-500 hover:text-gray-800 dark:text-slate-400'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Toggle Notifications"
                className="relative rounded-full p-2 text-gray-600 hover:bg-[#FAF5E8] dark:text-slate-300 dark:hover:bg-white/5"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-11 z-50 w-80 rounded-2xl border border-[#E6DEC8] bg-white p-3 shadow-xl dark:border-[#242E38] dark:bg-[#141A20]">
                  <div className="mb-2 flex items-center justify-between border-b border-[#EFE9D8] pb-2 dark:border-[#242E38]">
                    <span className="text-xs font-bold text-gray-900 dark:text-white">
                      Notifications ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-gray-400 hover:text-gray-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="max-h-72 space-y-2 overflow-y-auto">
                    {(notifications || []).length === 0 ? (
                      <p className="py-4 text-center text-xs text-gray-500">No notifications yet.</p>
                    ) : (
                      (notifications || []).slice(0, 8).map((n) => (
                        <button
                          key={n._id}
                          type="button"
                          onClick={async () => {
                            await adminApiClient.erp.markNotificationRead(n._id);
                            queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
                            setNotifOpen(false);
                            if (n.actionUrl) router.push(n.actionUrl);
                          }}
                          className={`block w-full rounded-xl border p-2.5 text-left text-xs transition ${
                            n.isRead
                              ? 'border-transparent bg-[#FAF8F3]/60 text-gray-600 dark:bg-white/[0.02] dark:text-slate-400'
                              : 'border-[#E6DEC8] bg-[#FDF3DB]/50 text-gray-900 dark:border-[#2D3844] dark:bg-[#1C232B] dark:text-white'
                          }`}
                        >
                          <div className="font-bold">{n.title}</div>
                          <div className="mt-0.5 text-[11px] opacity-80">{n.message}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#C89F4E] to-[#9E742B] text-xs font-bold text-white shadow-xs">
                {initials}
              </div>
              <div className="hidden text-right sm:block">
                <div className="text-xs font-bold text-gray-900 dark:text-white">{user.name}</div>
                <div className="text-[11px] text-gray-500 dark:text-slate-400">
                  {formatLabel(user.roleCode)}
                </div>
              </div>
            </div>
          </div>
          </header>
        )}

        <main className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">{children}</main>
      </div>
    </div>
  );
}
