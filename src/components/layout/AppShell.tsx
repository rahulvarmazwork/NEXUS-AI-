import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Award,
  BarChart3,
  Bell,
  Bookmark,
  BookOpen,
  Briefcase,
  Building2,
  Calculator,
  CandlestickChart,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Compass,
  Database,
  FileSearch,
  FileText,
  FolderKanban,
  FolderLock,
  GitBranch,
  HelpCircle,
  Home,
  Landmark,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRight,
  Plus,
  Scale,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  Sun,
  TrendingUp,
  User,
  Users,
  X,
} from 'lucide-react';
import type { AgentInvestigationSummary } from '../../../shared/types/agent';
import { DATA_SNAPSHOT_DATE } from '../../data/mockDatabase';
import { TRADER_INSTRUMENTS } from '../../data/traderData';
import { WORKSPACE_MODES, type WorkspaceMode } from '../../data/phase1SampleData';
import { useAuth, ROLE_LABELS, type AppRole } from '../../context/AuthContext';
import { useNexus } from '../../context/NexusContext';
import { useTheme } from '../../context/ThemeContext';
import { useWorkspacePhase1 } from '../../context/WorkspacePhase1Context';
import { getAgentHistoryApi } from '../../services/agentService';
import { ConversationHistory } from '../agent/ConversationHistory';
import { LiveClock } from '../common/LiveClock';
import { BrandMark } from '../common/BrandMark';
import { ContextPanel } from '../phase1/ContextPanel';
import { CommandSearchModal } from '../phase1/CommandSearchModal';
import type { WorkspaceRole } from '../../types';

interface NavItem {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  allowedRoles?: AppRole[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const PHASE1_WORKSPACE_NAV: NavItem[] = [
  { label: 'Dashboard', path: '/workspace-dashboard', icon: Home },
  { label: 'Search', path: '/search', icon: Search },
  { label: 'Projects', path: '/workspace-projects', icon: FolderKanban },
  { label: 'Library', path: '/library', icon: BookOpen },
  { label: 'Chats', path: '/chats', icon: MessageSquare },
  { label: 'Settings', path: '/settings', icon: Settings },
];

const PRIORITY_NAV_GROUPS: NavGroup[] = [
  {
    title: 'Tender Intelligence',
    items: [
      { label: 'Tender Discovery', path: '/procurement/discovery', icon: Compass },
      { label: 'Document Reader', path: '/procurement/documents', icon: FileSearch },
      { label: 'Eligibility Checker', path: '/procurement/eligibility', icon: Scale },
      { label: 'Risk Analyzer', path: '/procurement/risks', icon: ShieldAlert },
      { label: 'Bid Preparation', path: '/procurement/bid-prep', icon: ListChecks },
      { label: 'Financial Calculator', path: '/procurement/calculator', icon: Calculator },
      { label: 'Tender Comparison', path: '/procurement/comparison', icon: ArrowLeftRight },
      { label: 'Saved Tenders', path: '/procurement/saved', icon: Bookmark },
      { label: 'Tender Alerts', path: '/procurement/alerts', icon: Bell },
    ],
  },
  {
    title: 'Trading & Trader Intel',
    items: [
      { label: 'Market Intelligence', path: '/trader-intelligence/markets', icon: TrendingUp },
      { label: 'Trader Terminal', path: '/trader/terminal', icon: BarChart3 },
      { label: 'Technical Charts', path: '/trader/charts', icon: CandlestickChart },
      { label: 'Risk Calculator', path: '/trader/risk', icon: Calculator },
      { label: 'Portfolio & Journal', path: '/trader/portfolio', icon: Briefcase },
      { label: 'Historical Winners', path: '/trader-intelligence/winners', icon: Award },
      { label: 'Competition Analysis', path: '/trader-intelligence/competition', icon: Activity },
      { label: 'Analytics & Reports', path: '/trader-intelligence/analytics', icon: CandlestickChart },
    ],
  },
  {
    title: 'Overview & Entities',
    items: [
      { label: 'Overview Dashboard', path: '/overview/dashboard', icon: LayoutDashboard },
      { label: 'Government Entities', path: '/overview/entities', icon: Landmark },
      { label: 'Department Directory', path: '/overview/departments', icon: Building2 },
      { label: 'Procurement Overview', path: '/overview/procurement', icon: FileText },
      { label: 'Company Profiles', path: '/company-profile', icon: Building2 },
      { label: 'Impact Graph', path: '/impact-graph', icon: GitBranch },
      { label: 'Notifications', path: '/overview/notifications', icon: Bell },
    ],
  },
];

const ADVANCED_TERMINAL_NAV: NavItem[] = [
  { label: 'Business Opportunities', path: '/trader-intelligence/opportunities', icon: Activity },
  { label: 'AI Trading Assistant', path: '/trader/assistant', icon: Sparkles },
  { label: 'Major Projects', path: '/projects', icon: Award },
  { label: 'Materials Index', path: '/materials', icon: Layers },
  { label: 'Suppliers Directory', path: '/suppliers', icon: Users },
  { label: 'Team Workspace', path: '/workspace', icon: FolderLock },
];

const ADMIN_NAV: NavItem[] = [
  { label: 'Manage Users', path: '/admin/users', icon: Users, allowedRoles: ['administrator'] },
  { label: 'Source Registry', path: '/admin/sources', icon: Database, allowedRoles: ['administrator'] },
  { label: 'Review Queue', path: '/admin/review', icon: ClipboardCheck, allowedRoles: ['reviewer', 'administrator'] },
  { label: 'Audit Trail', path: '/admin/audit', icon: ShieldAlert, allowedRoles: ['reviewer', 'administrator'] },
];

const ROLE_OPTIONS: { value: WorkspaceRole; label: string }[] = [
  { value: 'investor', label: 'Investor' },
  { value: 'analyst', label: 'Analyst' },
  { value: 'business', label: 'Business' },
  { value: 'supplier', label: 'Supplier' },
  { value: 'admin', label: 'Admin' },
];

const SIDEBAR_STORE_KEY = 'nexus_sidebar_collapsed_v2';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading, demoLogin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const {
    mode,
    setMode,
    contextPanelOpen,
    setContextPanelOpen,
    setCommandOpen,
  } = useWorkspacePhase1();
  const {
    role,
    setRole,
    route,
    navigate,
    projects,
    tenders,
    companies,
    suppliers,
    materials,
    alertEvents,
    markAlertRead,
    markAllAlertsRead,
    reviewQueue,
    toast,
    notify,
  } = useNexus();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_STORE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'Tender Intelligence': true,
    'Trading & Trader Intel': true,
    'Overview & Entities': false,
    'ADVANCED TERMINAL': false,
  });
  const toggleGroup = (title: string) => {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }));
  };
  const [recentThreads, setRecentThreads] = useState<AgentInvestigationSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [alertsDrawerOpen, setAlertsDrawerOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const loadRecentThreads = useCallback(async () => {
    if (!user) {
      setRecentThreads([]);
      return;
    }
    const res = await getAgentHistoryApi();
    if (res.ok) {
      setRecentThreads(res.data.investigations);
    }
  }, [user]);

  useEffect(() => {
    void loadRecentThreads();
  }, [loadRecentThreads]);

  useEffect(() => {
    const onUpdated = () => {
      void loadRecentThreads();
    };
    window.addEventListener('nexus:agent-updated', onUpdated);
    return () => window.removeEventListener('nexus:agent-updated', onUpdated);
  }, [loadRecentThreads]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORE_KEY, String(sidebarCollapsed));
    } catch {
      /* ignore */
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setAlertsDrawerOpen(false);
        setHelpOpen(false);
        setProfileMenuOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const unreadCount = useMemo(
    () => alertEvents.filter((e) => !e.read).length,
    [alertEvents]
  );

  const pendingReviews = useMemo(
    () => reviewQueue.filter((r) => r.status === 'needs_review').length,
    [reviewQueue]
  );

  const activeThreadId = useMemo(() => {
    const clean = route.split('?')[0];
    if (clean.startsWith('/nexus-ai/chat/')) return clean.slice('/nexus-ai/chat/'.length);
    if (clean.startsWith('/agent/')) return clean.slice('/agent/'.length);
    return null;
  }, [route]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: Array<{ type: string; title: string; subtitle: string; path: string }> = [];

    TRADER_INSTRUMENTS.forEach((inst) => {
      if (inst.symbol.toLowerCase().includes(q) || inst.name.toLowerCase().includes(q) || inst.sector.toLowerCase().includes(q)) {
        results.push({
          type: 'Market',
          title: `${inst.symbol} — ${inst.name}`,
          subtitle: `₹${inst.ltp.toLocaleString('en-IN')} (${inst.changePct >= 0 ? '+' : ''}${inst.changePct}%) · ${inst.verification}`,
          path: `/trader/terminal?symbol=${encodeURIComponent(inst.symbol)}`,
        });
      }
    });
    projects.forEach((p) => {
      if (p.name.toLowerCase().includes(q) || p.state.toLowerCase().includes(q) || p.authority.toLowerCase().includes(q) || p.externalId.toLowerCase().includes(q)) {
        results.push({ type: 'Project', title: p.name, subtitle: `${p.state} · ${p.stage}`, path: `/projects/${p.id}` });
      }
    });
    tenders.forEach((t) => {
      if (t.title.toLowerCase().includes(q) || t.externalId.toLowerCase().includes(q) || t.category.toLowerCase().includes(q) || t.state.toLowerCase().includes(q)) {
        results.push({ type: 'Tender', title: t.title, subtitle: `${t.externalId} · ${t.status}`, path: `/tenders/${t.id}` });
      }
    });
    companies.forEach((c) => {
      if (c.name.toLowerCase().includes(q) || c.nseSymbol.toLowerCase().includes(q) || c.sector.toLowerCase().includes(q)) {
        results.push({ type: 'Company', title: c.name, subtitle: `NSE: ${c.nseSymbol} · ${c.sector}`, path: `/companies/${c.id}` });
      }
    });
    suppliers.forEach((s) => {
      if (s.legalName.toLowerCase().includes(q) || s.city.toLowerCase().includes(q) || s.materials.some((m) => m.toLowerCase().includes(q))) {
        results.push({ type: 'Supplier', title: s.legalName, subtitle: `${s.city}, ${s.state}`, path: `/suppliers/${s.id}` });
      }
    });
    materials.forEach((m) => {
      if (m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q)) {
        results.push({ type: 'Material', title: m.name, subtitle: `${m.category} · ${m.unit}`, path: '/materials' });
      }
    });
    return results.slice(0, 8);
  }, [searchQuery, projects, tenders, companies, suppliers, materials]);

  const isActive = (path: string) => {
    const cleanRoute = route.split('?')[0];
    if (path === '/dashboard') return cleanRoute === '/dashboard';
    return cleanRoute === path || cleanRoute.startsWith(`${path}/`);
  };

  const handleNav = (path: string) => {
    navigate(path);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  };

  const handleDemoQuickSignIn = async () => {
    const ok = await demoLogin();
    if (ok) {
      notify('Signed in with Demo Workspace (ABC Technologies)');
      void loadRecentThreads();
    } else {
      notify('Could not start Demo Workspace');
    }
  };

  const isAgentActive = (() => {
    const clean = route.split('?')[0];
    return clean === '/nexus-ai' || clean.startsWith('/nexus-ai/') || clean === '/agent' || clean.startsWith('/agent/');
  })();

  const visibleAdminItems = ADMIN_NAV.filter(
    (item) => !item.allowedRoles || (user && item.allowedRoles.includes(user.role))
  );

  const renderNavItemButton = (item: NavItem, collapsed: boolean, compact = false) => {
    const Icon = item.icon;
    const active = isActive(item.path);
    const showUnread =
      (item.path === '/procurement/alerts' || item.path === '/overview/notifications') &&
      unreadCount > 0;
    return (
      <li key={item.path}>
        <button
          type="button"
          title={collapsed ? item.label : undefined}
          aria-label={collapsed ? item.label : undefined}
          aria-current={active ? 'page' : undefined}
          onClick={() => handleNav(item.path)}
          className={`w-full flex items-center rounded-xl font-medium sp-transition cursor-pointer ${
            compact ? 'text-xs' : 'text-[13px]'
          } ${
            collapsed ? 'justify-center px-0 py-2' : 'justify-between gap-2 px-3 py-2 text-left'
          } ${
            active
              ? 'bg-[var(--bg-selected)] text-[var(--brand-primary)] font-semibold'
              : 'text-[var(--text-body)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Icon
              className={`w-4 h-4 shrink-0 ${
                active ? 'text-[var(--brand-primary)]' : 'text-[var(--text-secondary)]'
              }`}
            />
            {!collapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
          </span>
          {!collapsed && showUnread && (
            <span className="font-mono text-[11px] font-bold text-[var(--accent-primary)] tabular-nums">
              {unreadCount}
            </span>
          )}
        </button>
      </li>
    );
  };

  const renderNavContent = (collapsed = false) => (
    <div className={`flex-1 overflow-y-auto py-3.5 space-y-4 ${collapsed ? 'px-2' : 'px-3'}`}>
      {/* Priority 1: NEXUS AI Agent */}
      <div className="space-y-2">
        <button
          type="button"
          title={collapsed ? 'NEXUS AI Agent' : undefined}
          aria-label="NEXUS AI Agent"
          onClick={() => handleNav('/nexus-ai')}
          className={`w-full min-h-[42px] rounded-xl text-[13px] font-semibold tracking-tight sp-transition flex items-center cursor-pointer ${
            collapsed ? 'justify-center px-0' : 'justify-between px-3.5'
          } ${
            isAgentActive
              ? 'bg-[var(--brand-primary)] text-[var(--text-on-brand)] shadow-sm'
              : 'bg-[var(--bg-selected)] text-[var(--brand-primary)] border border-[var(--brand-soft-border)] hover:border-[var(--brand-primary)]'
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="w-4 h-4 shrink-0" />
            {!collapsed && <span className="truncate whitespace-nowrap">NEXUS AI Agent</span>}
          </span>
          {!collapsed && (
            <span
              className={`text-[10px] font-mono font-semibold ${
                isAgentActive ? 'text-white/90' : 'text-[var(--accent-text)]'
              }`}
            >
              AI
            </span>
          )}
        </button>

        <button
          type="button"
          title={collapsed ? 'New Chat' : undefined}
          aria-label="New Chat"
          onClick={() => {
            handleNav('/nexus-ai');
            window.dispatchEvent(new CustomEvent('nexus:new-chat'));
          }}
          className={`w-full min-h-[36px] rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] hover:border-[var(--brand-primary)] text-[var(--text-primary)] text-xs font-medium sp-transition flex items-center cursor-pointer ${
            collapsed ? 'justify-center px-0' : 'justify-center gap-1.5 px-3'
          }`}
        >
          <Plus className="w-3.5 h-3.5 shrink-0 text-[var(--brand-primary)]" />
          {!collapsed && <span>New Chat</span>}
        </button>
      </div>

      {/* Workspace Navigation */}
      <nav aria-label="Workspace navigation" className="pt-3 border-t border-[var(--border-primary)] space-y-1">
        {!collapsed && (
          <div className="px-3 pb-1 text-[11px] font-medium text-[var(--text-secondary)]">
            Workspace
          </div>
        )}
        <ul className="space-y-0.5">
          {PHASE1_WORKSPACE_NAV.map((item) => renderNavItemButton(item, collapsed))}
        </ul>
      </nav>

      {/* Conversation History */}
      {!collapsed && user && (
        <ConversationHistory
          investigations={recentThreads}
          activeThreadId={activeThreadId}
          onSelectThread={(threadId) => handleNav(`/nexus-ai/chat/${threadId}`)}
          onDeletedThread={(deletedId) => {
            if (activeThreadId === deletedId) {
              handleNav('/nexus-ai');
            }
          }}
          onChanged={() => void loadRecentThreads()}
          onNotify={notify}
        />
      )}

      {/* Priority Module Groups */}
      {PRIORITY_NAV_GROUPS.map((group) => {
        const isOpen = openGroups[group.title] ?? false;
        return (
          <nav
            key={group.title}
            aria-label={group.title}
            className="pt-3 border-t border-[var(--border-primary)] space-y-1"
          >
            {!collapsed && (
              <button
                type="button"
                onClick={() => toggleGroup(group.title)}
                className="w-full flex items-center justify-between px-3 py-1 rounded-lg text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] sp-transition cursor-pointer"
              >
                <span>{group.title}</span>
                {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>
            )}
            {(collapsed || isOpen) && (
              <ul className="space-y-0.5">
                {group.items.map((item) => renderNavItemButton(item, collapsed))}
              </ul>
            )}
          </nav>
        );
      })}

      {/* More Tools */}
      {!collapsed && (
        <div className="pt-3 border-t border-[var(--border-primary)] space-y-1">
          <button
            type="button"
            onClick={() => toggleGroup('ADVANCED TERMINAL')}
            className="w-full flex items-center justify-between px-3 py-1 rounded-lg text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] sp-transition cursor-pointer"
          >
            <span>More Tools</span>
            {openGroups['ADVANCED TERMINAL'] ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </button>
          {openGroups['ADVANCED TERMINAL'] && (
            <ul className="space-y-0.5">
              {ADVANCED_TERMINAL_NAV.map((item) => renderNavItemButton(item, false, true))}
            </ul>
          )}
        </div>
      )}

      {/* Admin Controls */}
      {!collapsed && visibleAdminItems.length > 0 && (
        <div className="pt-3 border-t border-[var(--border-primary)] space-y-0.5">
          <div className="px-3 pb-1 text-[11px] font-medium text-[var(--text-secondary)]">
            Admin
          </div>
          {visibleAdminItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            const showReviewCount = item.path === '/admin/review' && pendingReviews > 0;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-xs font-medium sp-transition cursor-pointer ${
                  active
                    ? 'bg-[var(--bg-selected)] text-[var(--brand-primary)] font-semibold'
                    : 'text-[var(--text-body)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[var(--brand-primary)]' : 'text-[var(--text-secondary)]'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {showReviewCount && (
                  <span className="font-mono text-[11px] font-semibold text-[var(--warning)] tabular-nums">
                    {pendingReviews}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderSidebarUserCard = (collapsed = false) => (
    <div className={`border-t border-[var(--border-primary)] bg-[var(--bg-sidebar)] shrink-0 ${collapsed ? 'p-2' : 'p-3'}`}>
      {user ? (
        <button
          type="button"
          onClick={() => handleNav('/account')}
          title={collapsed ? `${user.fullName} (${ROLE_LABELS[user.role]})` : undefined}
          className={`w-full flex items-center rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] hover:border-[var(--brand-primary)] sp-transition cursor-pointer ${
            collapsed ? 'justify-center p-2' : 'gap-2.5 p-2 text-left'
          }`}
        >
          {user.photoUrl ? (
            <img
              src={user.photoUrl}
              alt={user.fullName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-[var(--border-primary)]"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[var(--brand-primary)] text-white text-xs font-bold flex items-center justify-center shrink-0">
              {(user.fullName || user.email).slice(0, 1).toUpperCase()}
            </div>
          )}
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{user.fullName}</div>
              <div className="text-[11px] text-[var(--text-secondary)] truncate">{ROLE_LABELS[user.role]}</div>
            </div>
          )}
        </button>
      ) : collapsed ? (
        <button
          type="button"
          onClick={() => handleNav('/login')}
          title="Sign In"
          aria-label="Sign In"
          className="w-full p-2 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white flex items-center justify-center cursor-pointer sp-transition"
        >
          <LogIn className="w-4 h-4" />
        </button>
      ) : (
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => void handleDemoQuickSignIn()}
            className="w-full py-2 px-3 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[var(--text-on-accent)] text-xs font-semibold shadow-sm sp-transition cursor-pointer"
          >
            Demo Login (ABC Tech)
          </button>
          <button
            type="button"
            onClick={() => handleNav('/login')}
            className="w-full py-1.5 px-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] hover:border-[var(--brand-primary)] text-[var(--brand-primary)] text-xs font-medium sp-transition cursor-pointer"
          >
            Sign In / Register
          </button>
        </div>
      )}
      {!collapsed && (
        <div className="mt-2.5 px-1 flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center gap-1 hover:text-[var(--brand-primary)] sp-transition cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{theme === 'dark' ? 'Emerald Light' : 'Midnight Dark'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('/settings')}
            className="inline-flex items-center gap-1 hover:text-[var(--brand-primary)] sp-transition cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-primary)] text-[var(--text-body)] overflow-x-clip">
      {/* Collapsible Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 bg-[var(--bg-sidebar)] text-[var(--text-body)] border-r border-[var(--border-primary)] z-30 transition-[width] duration-200 ${
          sidebarCollapsed ? 'lg:w-[68px]' : 'lg:w-[268px]'
        }`}
      >
        <div className={`h-16 flex items-center border-b border-[var(--border-primary)] shrink-0 ${sidebarCollapsed ? 'px-3 justify-center' : 'px-4 justify-between'}`}>
          <button
            type="button"
            onClick={() => handleNav('/nexus-ai')}
            aria-label="NEXUS AI Home"
            className="flex items-center gap-2.5 cursor-pointer min-w-0"
          >
            <BrandMark size={28} />
            {!sidebarCollapsed && (
              <span className="font-display text-[15px] font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
                NEXUS AI
              </span>
            )}
          </button>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--brand-primary)] cursor-pointer shrink-0 sp-transition"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="px-2 pt-3 flex justify-center shrink-0">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--brand-primary)] cursor-pointer sp-transition"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        {renderNavContent(sidebarCollapsed)}
        {renderSidebarUserCard(sidebarCollapsed)}
      </aside>

      {/* Mobile & Tablet Slide-Out Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px] nx-backdrop-in"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[var(--bg-sidebar)] text-[var(--text-body)] border-r border-[var(--border-primary)] flex flex-col z-10 h-full shadow-2xl nx-drawer-left">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--border-primary)] shrink-0">
              <button
                type="button"
                onClick={() => handleNav('/nexus-ai')}
                className="flex items-center gap-2.5 cursor-pointer"
              >
                <BrandMark size={26} />
                <span className="font-display text-sm font-bold tracking-tight text-[var(--text-primary)]">
                  NEXUS AI
                </span>
              </button>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer sp-transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {renderNavContent(false)}
            {renderSidebarUserCard(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 bg-[var(--bg-primary)] transition-[padding] duration-200 ${
          sidebarCollapsed ? 'lg:pl-[68px]' : 'lg:pl-[268px]'
        } ${contextPanelOpen ? 'lg:pr-[300px]' : ''}`}
      >
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 h-16 bg-[var(--bg-primary)]/95 backdrop-blur border-b border-[var(--border-primary)] px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 max-w-xl">
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-hover)] shrink-0 cursor-pointer sp-transition"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global AI Search */}
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Global AI search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Search tenders, awards, companies, AI tools..."
                className="w-full h-10 pl-10 pr-4 text-[13.5px] bg-[var(--bg-input)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--brand-primary)] sp-transition"
              />

              {searchFocused && searchQuery.trim().length >= 2 && (
                <div className="absolute left-0 right-0 mt-2 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl shadow-2xl overflow-hidden z-40 nx-dropdown-in">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                      No matching records for &ldquo;{searchQuery}&rdquo;.
                    </div>
                  ) : (
                    <ul className="divide-y divide-[var(--border-primary)] max-h-80 overflow-y-auto">
                      {searchResults.map((res, idx) => (
                        <li key={`${res.path}-${idx}`}>
                          <button
                            type="button"
                            onMouseDown={() => {
                              handleNav(res.path);
                              setSearchQuery('');
                            }}
                            className="w-full text-left px-4 py-2.5 hover:bg-[var(--bg-hover)] sp-transition flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-[var(--text-primary)] truncate">{res.title}</div>
                              <div className="text-xs text-[var(--text-secondary)] truncate">{res.subtitle}</div>
                            </div>
                            <span className="text-xs font-semibold text-[var(--brand-primary)] shrink-0">{res.type}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!isAgentActive && (
              <label className="hidden sm:flex items-center">
                <span className="sr-only">Select assistant mode</span>
                <select
                  aria-label="Select assistant mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as WorkspaceMode)}
                  className="h-9 px-3 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-input)] border border-[var(--border-primary)] rounded-xl focus:outline-none focus:border-[var(--brand-primary)] cursor-pointer"
                >
                  {WORKSPACE_MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {!isAgentActive && (
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                aria-label="Quick search (Ctrl+K)"
                title="Quick search (Ctrl+K)"
                className="hidden xl:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] text-[11px] font-mono text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer sp-transition shrink-0"
              >
                Ctrl+K
              </button>
            )}

            <button
              type="button"
              onClick={() => setContextPanelOpen(!contextPanelOpen)}
              aria-label={contextPanelOpen ? 'Close context panel' : 'Open context panel'}
              aria-pressed={contextPanelOpen}
              title="Context panel (Plan steps, Sources, Files)"
              className={`h-9 w-9 flex items-center justify-center rounded-xl border sp-transition cursor-pointer shrink-0 ${
                contextPanelOpen
                  ? 'border-[var(--brand-primary)] bg-[var(--bg-selected)] text-[var(--brand-primary)]'
                  : 'border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <PanelRight className="w-4 h-4" />
            </button>

            {!isAgentActive && <LiveClock variant="header" />}

            {!isAgentActive && (
              <label className="hidden md:flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <select
                  aria-label="Switch workspace role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as WorkspaceRole)}
                  className="h-9 px-3 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-input)] border border-[var(--border-primary)] rounded-xl focus:outline-none focus:border-[var(--brand-primary)] cursor-pointer"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Theme Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode (NEXUS Emerald)' : 'Switch to dark mode (NEXUS Midnight)'}
              aria-pressed={theme === 'dark'}
              title={theme === 'dark' ? 'Switch to NEXUS Emerald (Light)' : 'Switch to NEXUS Midnight (Dark)'}
              className="h-9 w-9 flex items-center justify-center rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--brand-primary)] hover:border-[var(--brand-primary)] sp-transition cursor-pointer shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[var(--warning)]" />
              ) : (
                <Moon className="w-4 h-4 text-[var(--brand-primary)]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setAlertsDrawerOpen(true)}
              aria-label={`Notifications (${unreadCount} unread)`}
              aria-expanded={alertsDrawerOpen}
              className="relative h-9 px-3 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] hover:border-[var(--brand-primary)] sp-transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Bell className="w-4 h-4 text-[var(--text-secondary)]" />
              {unreadCount > 0 && (
                <span className="text-[11px] font-mono font-bold text-[var(--accent-primary)] tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {!authLoading && user ? (
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-label={`Account menu (${user.fullName})`}
                  aria-expanded={profileMenuOpen}
                  className="h-9 pl-1.5 pr-3 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] sp-transition flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {user.photoUrl ? (
                    <img
                      src={user.photoUrl}
                      alt={user.fullName}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover shrink-0 border border-[var(--border-primary)]"
                    />
                  ) : (
                    <span className="w-6 h-6 rounded-full bg-[var(--brand-primary)] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      {(user.fullName || user.email).slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden md:inline text-xs font-semibold text-[var(--text-primary)] max-w-[110px] truncate">
                    {user.fullName.split(' ')[0]}
                  </span>
                  <ChevronDown className="hidden md:block w-3.5 h-3.5 text-[var(--text-secondary)]" />
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl shadow-2xl py-2 z-40 nx-dropdown-in">
                    <div className="px-4 py-2 border-b border-[var(--border-primary)]">
                      <div className="text-sm font-semibold text-[var(--text-primary)] truncate">{user.fullName}</div>
                      <div className="text-xs text-[var(--text-secondary)] truncate">{user.email}</div>
                      <div className="text-[11px] font-semibold text-[var(--brand-primary)] mt-0.5">{ROLE_LABELS[user.role]}</div>
                    </div>
                    <div className="py-1">
                      <button
                        type="button"
                        onClick={() => handleNav('/company-profile')}
                        className="w-full px-4 py-2 text-left text-xs font-medium text-[var(--text-body)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] flex items-center gap-2 sp-transition cursor-pointer"
                      >
                        <Building2 className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                        Company Profiles
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNav('/account')}
                        className="w-full px-4 py-2 text-left text-xs font-medium text-[var(--text-body)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] flex items-center gap-2 sp-transition cursor-pointer"
                      >
                        <User className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                        My Account &amp; Settings
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNav('/')}
                        className="w-full px-4 py-2 text-left text-xs font-medium text-[var(--text-body)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] flex items-center gap-2 sp-transition cursor-pointer"
                      >
                        <Home className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                        Landing Page
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setHelpOpen(true);
                        }}
                        className="w-full px-4 py-2 text-left text-xs font-medium text-[var(--text-body)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] flex items-center gap-2 sp-transition cursor-pointer"
                      >
                        <HelpCircle className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                        Help Centre
                      </button>
                    </div>
                    <div className="border-t border-[var(--border-primary)] pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          setProfileMenuOpen(false);
                          await logout();
                          navigate('/');
                        }}
                        className="w-full px-4 py-2 text-left text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)] flex items-center gap-2 sp-transition cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('/login')}
                aria-label="Sign in"
                className="h-9 px-4 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-[var(--text-on-brand)] text-xs font-semibold shadow-sm sp-transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 w-full max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7 pb-20 lg:pb-10 min-w-0">
          <div
            key={(() => {
              const clean = route.split('?')[0];
              if (clean === '/nexus-ai' || clean.startsWith('/nexus-ai/')) return 'nexus-ai-workspace';
              if (clean === '/agent' || clean.startsWith('/agent/')) return 'nexus-ai-workspace';
              return clean;
            })()}
            className="nx-page-enter"
          >
            {children}
          </div>
        </main>

        {/* Quiet Footer */}
        <footer className="hidden lg:flex items-center justify-between gap-4 px-8 py-4 border-t border-[var(--border-primary)] bg-[var(--bg-sidebar)] text-xs text-[var(--text-secondary)]">
          <span>NEXUS AI · Enterprise Intelligence Platform</span>
          <span>Data snapshot: {DATA_SNAPSHOT_DATE} · Official portals required for bid submission</span>
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-15 bg-[var(--bg-sidebar)]/95 backdrop-blur border-t border-[var(--border-primary)] grid grid-cols-5"
      >
        {[
          { label: 'AI Agent', path: '/nexus-ai', icon: Sparkles },
          { label: 'Tenders', path: '/procurement/discovery', icon: Compass },
          { label: 'Trading', path: '/trader-intelligence/markets', icon: TrendingUp },
          { label: 'Overview', path: '/overview/dashboard', icon: LayoutDashboard },
        ].map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => handleNav(item.path)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold sp-transition cursor-pointer ${
                active ? 'text-[var(--brand-primary)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open full menu"
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[var(--text-secondary)] cursor-pointer"
        >
          <Menu className="w-4 h-4" />
          <span className="whitespace-nowrap">Menu</span>
        </button>
      </nav>

      {/* Alerts Slide-Over Drawer */}
      {alertsDrawerOpen && (
        <div role="dialog" aria-modal="true" aria-label="Notifications" className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px] nx-backdrop-in" onClick={() => setAlertsDrawerOpen(false)} />
          <div className="relative z-10 w-full max-w-md bg-[var(--bg-card)] h-full border-l border-[var(--border-primary)] flex flex-col nx-drawer-right">
            <div className="h-16 px-5 border-b border-[var(--border-primary)] flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">Notifications</h2>
                <p className="text-xs text-[var(--text-secondary)]">{unreadCount} unread updates</p>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAlertsRead}
                    className="text-xs font-semibold text-[var(--brand-primary)] hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Close notifications"
                  onClick={() => setAlertsDrawerOpen(false)}
                  className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer sp-transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-primary)]">
              {alertEvents.map((ev) => (
                <div key={ev.id} className={`p-4 ${ev.read ? 'bg-[var(--bg-card)]' : 'bg-[var(--bg-selected)]'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-sm font-semibold text-[var(--text-primary)]">{ev.title}</div>
                    {!ev.read && (
                      <button
                        type="button"
                        onClick={() => markAlertRead(ev.id)}
                        className="text-[11px] font-semibold text-[var(--brand-primary)] hover:underline shrink-0 cursor-pointer"
                      >
                        Read
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">{ev.detail}</p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                    <span className="font-mono">{ev.timestamp}</span>
                    {ev.linkRoute && (
                      <button
                        type="button"
                        onClick={() => {
                          setAlertsDrawerOpen(false);
                          navigate(ev.linkRoute!);
                        }}
                        className="font-medium text-[var(--brand-primary)] hover:underline cursor-pointer"
                      >
                        Open record
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-[var(--border-primary)] shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAlertsDrawerOpen(false);
                  navigate('/alerts');
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-[var(--text-on-brand)] text-sm font-semibold shadow-sm sp-transition cursor-pointer"
              >
                Manage Alert Rules
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help Centre Modal */}
      {helpOpen && (
        <div role="dialog" aria-modal="true" aria-label="Help Centre" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px] nx-backdrop-in" onClick={() => setHelpOpen(false)} />
          <div className="relative z-10 w-full max-w-lg bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl shadow-2xl overflow-hidden nx-modal-in">
            <div className="px-6 py-4 bg-[var(--bg-elevated)] border-b border-[var(--border-primary)] flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">NEXUS AI Help Centre</h2>
                <p className="text-xs text-[var(--text-secondary)]">Quick guide to tender intelligence &amp; account workflows</p>
              </div>
              <button
                type="button"
                aria-label="Close help centre"
                onClick={() => setHelpOpen(false)}
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer sp-transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm text-[var(--text-body)]">
              <div className="space-y-1">
                <h3 className="font-semibold text-[var(--text-primary)]">1. Official Bid Filing</h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Every tender record shows its issuing portal URL. NEXUS AI helps you discover and analyse notices, while formal submissions always happen on the official government portal.
                </p>
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold text-[var(--text-primary)]">2. Evidence-Backed Eligibility</h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Compare company profiles side by side against extracted tender clauses and inspect exact page citations before committing bid preparation effort.
                </p>
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold text-[var(--text-primary)]">3. Zero-Cost Accounts &amp; Demo Mode</h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Your private workspace, documents, and checklists run locally at ₹0 cost. Use Demo Login (ABC Technologies) anytime or register a personal account.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-primary)]">
                <button
                  type="button"
                  onClick={() => { setHelpOpen(false); navigate('/tenders'); }}
                  className="px-4 py-2 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-[var(--text-on-brand)] text-xs font-semibold shadow-sm sp-transition cursor-pointer"
                >
                  Open Tender Explorer
                </button>
                <button
                  type="button"
                  onClick={() => { setHelpOpen(false); navigate('/company-profile'); }}
                  className="px-4 py-2 rounded-xl border border-[var(--border-primary)] text-[var(--text-primary)] bg-[var(--bg-elevated)] text-xs font-medium hover:bg-[var(--bg-hover)] sp-transition cursor-pointer"
                >
                  Company Profiles
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ContextPanel />
      <CommandSearchModal />

      {toast && (
        <div
          role="status"
          className="fixed bottom-18 lg:bottom-6 left-3 right-3 sm:left-auto sm:right-6 z-50 px-4 py-2.5 rounded-xl bg-[var(--text-primary)] text-[var(--bg-card)] text-xs font-medium shadow-xl text-center sm:text-left nx-alert-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
