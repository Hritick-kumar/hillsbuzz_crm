import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  Briefcase,
  FileText,
  FolderKanban,
  CheckSquare,
  UserCheck,
  Clock,
  CalendarOff,
  IndianRupee,
  Wallet,
  Receipt,
  FileSpreadsheet,
  LifeBuoy,
  Megaphone,
  Files,
  BarChart3,
  Bell,
  Settings,
  Search,
  Plus,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
  HelpCircle,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/api/client';
import { Modal } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';

interface NavItem {
  label: string;
  to: string;
  icon: React.ElementType;
  module: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, module: 'dashboard' },
  { label: 'Leads', to: '/leads', icon: Users, module: 'leads' },
  { label: 'Clients', to: '/clients', icon: Building2, module: 'clients' },
  { label: 'Sales & Deals', to: '/deals', icon: Briefcase, module: 'deals' },
  { label: 'Quotations', to: '/quotations', icon: FileText, module: 'quotations' },
  { label: 'Projects', to: '/projects', icon: FolderKanban, module: 'projects' },
  { label: 'Tasks', to: '/tasks', icon: CheckSquare, module: 'tasks' },
  { label: 'Employees', to: '/employees', icon: UserCheck, module: 'employees' },
  { label: 'Attendance', to: '/attendance', icon: Clock, module: 'attendance' },
  { label: 'Leave Management', to: '/leaves', icon: CalendarOff, module: 'leaves' },
  { label: 'Payroll', to: '/payroll', icon: IndianRupee, module: 'payroll' },
  { label: 'Finance', to: '/finance', icon: Wallet, module: 'finance' },
  { label: 'Expenses', to: '/expenses', icon: Receipt, module: 'expenses' },
  { label: 'Invoices', to: '/invoices', icon: FileSpreadsheet, module: 'invoices' },
  { label: 'Support Tickets', to: '/tickets', icon: LifeBuoy, module: 'tickets' },
  { label: 'Marketing', to: '/marketing', icon: Megaphone, module: 'marketing' },
  { label: 'Documents', to: '/documents', icon: Files, module: 'documents' },
  { label: 'Reports', to: '/reports', icon: BarChart3, module: 'reports' },
  { label: 'Notifications', to: '/notifications', icon: Bell, module: 'notifications' },
  { label: 'Settings', to: '/settings', icon: Settings, module: 'settings' },
];

export const AppLayout: React.FC = () => {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('hb_theme') === 'dark');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickOpen, setQuickOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('hb_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const lastInteractionRef = useRef<number>(Date.now());

  useEffect(() => {
    const markActive = () => {
      if (document.visibilityState === 'visible') {
        lastInteractionRef.current = Date.now();
      }
    };
    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });
    document.addEventListener('visibilitychange', markActive);
    return () => {
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
      document.removeEventListener('visibilitychange', markActive);
    };
  }, []);

  const { data: notifData } = useQuery({
    queryKey: ['notifications-count'],
    queryFn: async () => {
      const isActivelyUsingCRM =
        document.visibilityState === 'visible' &&
        Date.now() - lastInteractionRef.current < 120_000;
      const res = await api.get(`/system/notifications${isActivelyUsingCRM ? '?active=1' : ''}`);
      return res.data.data as { unreadCount: number };
    },
    refetchInterval: 30000,
  });

  const { data: searchResults } = useQuery({
    queryKey: ['global-search', searchQuery],
    queryFn: async () => {
      if (searchQuery.trim().length < 2) return null;
      const res = await api.get(`/system/search?q=${encodeURIComponent(searchQuery)}`);
      return res.data.data;
    },
    enabled: searchOpen && searchQuery.trim().length >= 2,
  });

  const visibleNav = NAV_ITEMS.filter((item) => hasPermission(item.module, 'view'));

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="h-[100dvh] overflow-hidden flex bg-background text-foreground">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar — Sleek Dark Slate */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-slate-800/80 bg-slate-950 text-slate-300 flex flex-col transition-transform duration-200 lg:static lg:h-full lg:shrink-0 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 flex items-center justify-between px-4 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="HillsBuzz CRM" className="h-8 w-8 rounded-lg shrink-0 shadow-sm" />
            <div>
              <p className="text-sm font-bold leading-tight text-white">HillsBuzz CRM</p>
              <p className="text-[10px] text-slate-400">Private Limited</p>
            </div>
          </div>
          <button
            className="lg:hidden p-1 rounded text-slate-400 hover:bg-slate-800 hover:text-white"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-600/20 text-white border border-indigo-500/30 shadow-sm'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100 border border-transparent'
                }`
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
              {item.module === 'notifications' && (notifData?.unreadCount || 0) > 0 && (
                <Badge variant="destructive" className="ml-auto px-1.5 py-0 text-[10px]">
                  {notifData?.unreadCount}
                </Badge>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800/80 text-xs text-slate-400">
          <p className="font-medium text-slate-100 truncate">{user?.name}</p>
          <p className="truncate">{user?.role?.name}</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Navigation */}
        <header className="shrink-0 z-30 h-14 border-b bg-card/95 backdrop-blur px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              className="lg:hidden p-1.5 rounded-md border hover:bg-accent shrink-0"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 h-9 px-2.5 sm:px-3 rounded-lg border bg-background text-xs sm:text-sm text-muted-foreground hover:text-foreground flex-1 max-w-[190px] sm:max-w-xs sm:w-72"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="truncate">Search...</span>
              <kbd className="ml-auto hidden sm:inline-block rounded border bg-muted px-1.5 py-0.5 text-[10px]">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Create */}
            <div className="relative">
              <button
                onClick={() => setQuickOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Quick Create</span>
              </button>
              {quickOpen && (
                <div
                  className="absolute right-0 mt-2 w-48 rounded-lg border bg-card shadow-lg py-1 z-50"
                  onMouseLeave={() => setQuickOpen(false)}
                >
                  {[
                    { label: 'Add Lead', to: '/leads?new=1', mod: 'leads' },
                    { label: 'Add Client', to: '/clients?new=1', mod: 'clients' },
                    { label: 'Create Deal', to: '/deals?new=1', mod: 'deals' },
                    { label: 'Create Project', to: '/projects?new=1', mod: 'projects' },
                    { label: 'Create Task', to: '/tasks?new=1', mod: 'tasks' },
                    { label: 'Create Invoice', to: '/invoices?new=1', mod: 'invoices' },
                    { label: 'Add Expense', to: '/expenses?new=1', mod: 'expenses' },
                  ]
                    .filter((q) => hasPermission(q.mod, 'create'))
                    .map((q) => (
                      <button
                        key={q.label}
                        onClick={() => {
                          setQuickOpen(false);
                          navigate(q.to);
                        }}
                        className="w-full text-left px-3 py-1.5 text-sm hover:bg-accent"
                      >
                        {q.label}
                      </button>
                    ))}
                </div>
              )}
            </div>

            <button
              onClick={() => navigate('/notifications')}
              className="relative p-2 rounded-lg hover:bg-accent"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {(notifData?.unreadCount || 0) > 0 && (
                <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-red-500" />
              )}
            </button>

            <button
              onClick={() => setDarkMode((d) => !d)}
              className="p-2 rounded-lg hover:bg-accent"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              onClick={() => navigate('/settings')}
              className="hidden sm:inline-flex p-2 rounded-lg hover:bg-accent"
              aria-label="Help and settings"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            <div className="relative">
              <button
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-lg hover:bg-accent"
              >
                <div className="h-7 w-7 rounded-full bg-primary/15 text-primary flex items-center justify-center text-xs font-bold">
                  {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </button>
              {profileOpen && (
                <div
                  className="absolute right-0 mt-2 w-52 rounded-lg border bg-card shadow-lg py-1 z-50"
                  onMouseLeave={() => setProfileOpen(false)}
                >
                  <div className="px-3 py-2 border-b">
                    <p className="text-sm font-medium truncate">{user?.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                  </div>
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/settings');
                    }}
                    className="w-full text-left px-3 py-1.5 text-sm hover:bg-accent"
                  >
                    Account & Settings
                  </button>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-destructive hover:bg-accent"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6">
          <Outlet />
        </main>
      </div>

      {/* Global Search Modal */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Global Search"
        description="Search across leads, clients, employees, projects, tasks, deals, invoices, and documents"
      >
        <Input
          autoFocus
          placeholder="Type at least 2 characters to search..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchResults && (
          <div className="mt-4 space-y-4 max-h-96 overflow-y-auto text-sm">
            {[
              { title: 'Leads', items: searchResults.leads, to: '/leads', label: (i: { leadId: string; personName: string }) => `${i.leadId} — ${i.personName}` },
              { title: 'Clients', items: searchResults.clients, to: '/clients', label: (i: { clientId: string; name: string }) => `${i.clientId} — ${i.name}` },
              { title: 'Deals', items: searchResults.deals, to: '/deals', label: (i: { dealId: string; title: string }) => `${i.dealId} — ${i.title}` },
              { title: 'Projects', items: searchResults.projects, to: '/projects', label: (i: { projectId: string; name: string }) => `${i.projectId} — ${i.name}` },
              { title: 'Tasks', items: searchResults.tasks, to: '/tasks', label: (i: { taskId: string; title: string }) => `${i.taskId} — ${i.title}` },
              { title: 'Employees', items: searchResults.employees, to: '/employees', label: (i: { employeeId: string; fullName: string }) => `${i.employeeId} — ${i.fullName}` },
              { title: 'Invoices', items: searchResults.invoices, to: '/invoices', label: (i: { invoiceNumber: string }) => i.invoiceNumber },
              { title: 'Documents', items: searchResults.documents, to: '/documents', label: (i: { title: string }) => i.title },
            ].map(
              (group) =>
                group.items?.length > 0 && (
                  <div key={group.title}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">{group.title}</p>
                    <div className="space-y-1">
                      {group.items.map((item: { _id: string } & Record<string, string>) => (
                        <button
                          key={item._id}
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(group.to);
                          }}
                          className="w-full text-left px-3 py-1.5 rounded-md hover:bg-accent flex items-center justify-between"
                        >
                          <span>{group.label(item as never)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
