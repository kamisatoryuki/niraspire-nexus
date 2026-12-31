import React, { useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Code2,
  FlaskConical,
  FolderKanban,
  Globe,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import type { ModuleId } from '../types/nexus';
import { Button, cn, Modal } from './ui';
import { ROLE_LABELS } from '../lib/permissions';
import { formatLocaleDate } from '../lib/i18n';

const MODULE_ICONS: Record<ModuleId, React.ComponentType<{ className?: string }>> = {
  core: LayoutDashboard,
  crm: Briefcase,
  projects: FolderKanban,
  finance: Wallet,
  workspace: MessageSquare,
  ai_council: Bot,
  knowledge: BookOpen,
  engineering: Code2,
  qa: ShieldCheck,
  research: FlaskConical,
  learning: GraduationCap,
  world_logic: Sparkles,
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    mode,
    t,
    language,
    setLanguage,
    activeModule,
    setActiveModule,
    state,
    currentRole,
    currentUserName,
    logout,
    signInGoogle,
    markAllNotificationsRead,
    toasts,
    dismissToast,
  } = useNexus();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const navGroups: Array<{ label: string; items: ModuleId[] }> = [
    { label: t.nav.groups.overview, items: ['core'] },
    { label: t.nav.groups.business, items: ['crm', 'projects', 'finance', 'workspace'] },
    { label: t.nav.groups.intelligence, items: ['ai_council', 'knowledge', 'engineering', 'qa'] },
    { label: t.nav.groups.research, items: ['research', 'learning', 'world_logic'] },
  ];

  const unreadCount = state.notifications.filter((n) => !n.read).length;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ moduleId: ModuleId; title: string; subtitle: string }> = [];
    for (const p of state.projects) {
      if (p.name.toLowerCase().includes(q) || p.summary.toLowerCase().includes(q)) {
        results.push({ moduleId: 'projects', title: p.name, subtitle: t.nav.modules.projects.title });
      }
    }
    for (const c of state.clients) {
      if (c.companyName.toLowerCase().includes(q) || c.contactName.toLowerCase().includes(q)) {
        results.push({ moduleId: 'crm', title: c.companyName, subtitle: `${t.crm.clients} · ${c.country}` });
      }
    }
    for (const l of state.leads) {
      if (l.title.toLowerCase().includes(q) || l.companyName.toLowerCase().includes(q)) {
        results.push({ moduleId: 'crm', title: l.title, subtitle: `${t.crm.pipeline} · ${l.companyName}` });
      }
    }
    for (const d of state.documents) {
      if (d.title.toLowerCase().includes(q) || d.content.toLowerCase().includes(q)) {
        results.push({ moduleId: 'knowledge', title: d.title, subtitle: t.nav.modules.knowledge.title });
      }
    }
    for (const b of state.qaBugs) {
      if (b.title.toLowerCase().includes(q)) {
        results.push({ moduleId: 'qa', title: b.title, subtitle: `${t.qa.bugReports} · ${b.severity}` });
      }
    }
    return results.slice(0, 12);
  }, [searchQuery, state.projects, state.clients, state.leads, state.documents, state.qaBugs, t]);

  const handleSelectModule = (mod: ModuleId) => {
    setActiveModule(mod);
    setMobileOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0F172A] text-[#CBD5E1]">
      {/* Brand */}
      <div className="flex items-center justify-between px-4 h-14 border-b border-[#1E293B] shrink-0">
        {!collapsed && (
          <div className="min-w-0">
            <p className="font-display font-semibold text-sm text-white truncate tracking-tight">
              {t.brand.name}
            </p>
            <p className="text-[11px] text-[#94A3B8] truncate">{state.organization.name}</p>
          </div>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex p-1.5 rounded-md text-[#94A3B8] hover:text-white hover:bg-[#1E293B] transition-colors"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
          className="lg:hidden p-1.5 rounded-md text-[#94A3B8] hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Main modules" className="flex-1 overflow-y-auto sidebar-scroll py-3 px-2.5 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="px-2.5 mb-1.5 text-[11px] font-medium text-[#64748B] truncate">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((modId) => {
                const Icon = MODULE_ICONS[modId];
                const active = activeModule === modId;
                const label = t.nav.modules[modId].title;
                return (
                  <button
                    key={modId}
                    type="button"
                    onClick={() => handleSelectModule(modId)}
                    title={collapsed ? label : undefined}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap',
                      active
                        ? 'bg-[#2563EB] text-white'
                        : 'text-[#CBD5E1] hover:bg-[#1E293B] hover:text-white',
                      collapsed && 'justify-center px-0'
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate">{label}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Member Footer */}
      <div className="p-3 border-t border-[#1E293B] shrink-0">
        {!collapsed ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-white truncate">{currentUserName}</p>
              <p className="text-[11px] text-[#94A3B8] truncate">
                {ROLE_LABELS[currentRole][language]} · {mode === 'cloud' ? t.brand.liveMode : t.brand.previewMode}
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              aria-label={t.common.signOut}
              title={t.common.signOut}
              className="p-1.5 rounded-md text-[#94A3B8] hover:text-white hover:bg-[#1E293B] transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={logout}
            aria-label={t.common.signOut}
            className="w-full flex justify-center p-1.5 rounded-md text-[#94A3B8] hover:text-white hover:bg-[#1E293B]"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 h-screen sticky top-0 transition-all duration-150',
          collapsed ? 'w-16' : 'w-60'
        )}
      >
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#0F172A]/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#E2E8F0] px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded-md text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-[#64748B] hidden sm:inline whitespace-nowrap">{t.brand.org}</span>
              <span className="text-[#CBD5E1] hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-display font-semibold text-[#0F172A] truncate">
                {t.nav.modules[activeModule].title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t.common.search}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 text-xs text-[#475569] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-md transition-colors whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.common.search}</span>
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label={t.common.notifications}
              className="relative inline-flex items-center justify-center p-1.5 text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-md border border-[#E2E8F0] transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="ml-1 text-[11px] font-semibold text-[#2563EB] tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'id' : 'en')}
              aria-label={t.common.language}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] bg-white border border-[#E2E8F0] rounded-md whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              {language.toUpperCase()}
            </button>
          </div>
        </header>

        {/* Honest Demo Sandbox Notice */}
        {mode === 'demo_preview' && (
          <div className="bg-[#EFF6FF] border-b border-[#BFDBFE] px-4 lg:px-6 py-1.5 flex items-center justify-between gap-2 text-[11px] sm:text-xs text-[#1E3A8A]">
            <span className="truncate">{t.common.readOnlyDemoNotice}</span>
            <button
              type="button"
              onClick={signInGoogle}
              className="font-medium underline hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
            >
              {t.common.signInGoogle}
            </button>
          </div>
        )}

        {/* Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {/* Global Search Modal */}
      <Modal
        open={searchOpen}
        onOpenChange={setSearchOpen}
        title={t.common.search}
        description={t.common.searchPlaceholder}
      >
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t.common.searchPlaceholder}
          autoFocus
          className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB]"
        />
        <div className="mt-4 divide-y divide-[#E2E8F0] max-h-72 overflow-y-auto">
          {searchQuery.trim() === '' ? (
            <p className="text-xs text-[#64748B] py-4 text-center">
              Type a keyword to search across projects, CRM leads, clients, docs, and QA bugs.
            </p>
          ) : searchResults.length === 0 ? (
            <p className="text-xs text-[#64748B] py-4 text-center">{t.common.noResults}</p>
          ) : (
            searchResults.map((item, i) => (
              <button
                key={`${item.moduleId}-${item.title}-${i}`}
                type="button"
                onClick={() => {
                  handleSelectModule(item.moduleId);
                  setSearchOpen(false);
                  setSearchQuery('');
                }}
                className="w-full text-left py-2.5 px-2 hover:bg-[#F8FAFC] rounded flex items-center justify-between gap-2"
              >
                <span className="text-sm font-medium text-[#0F172A] truncate">{item.title}</span>
                <span className="text-xs text-[#64748B] whitespace-nowrap">{item.subtitle}</span>
              </button>
            ))
          )}
        </div>
      </Modal>

      {/* Notifications Modal */}
      <Modal
        open={notifOpen}
        onOpenChange={setNotifOpen}
        title={t.common.notifications}
      >
        <div className="flex justify-end mb-3">
          <Button variant="ghost" size="sm" onClick={markAllNotificationsRead}>
            {t.common.markAllRead}
          </Button>
        </div>
        {state.notifications.length === 0 ? (
          <p className="text-xs text-[#64748B] py-6 text-center">{t.common.noNotifications}</p>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {state.notifications.map((n) => (
              <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectModule(n.moduleId);
                      setNotifOpen(false);
                    }}
                    className={cn(
                      'text-left text-sm hover:text-[#2563EB] transition-colors',
                      n.read ? 'text-[#475569]' : 'font-semibold text-[#0F172A]'
                    )}
                  >
                    {n.title}
                  </button>
                  <p className="text-xs text-[#64748B] mt-0.5">{n.body}</p>
                </div>
                <span className="text-[11px] text-[#94A3B8] whitespace-nowrap">
                  {formatLocaleDate(n.createdAt, language)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role="status"
              className={cn(
                'flex items-center justify-between gap-3 px-4 py-2.5 rounded-md border text-xs font-medium shadow-md bg-white',
                toast.tone === 'error'
                  ? 'border-[#FECACA] text-[#B91C1C]'
                  : toast.tone === 'success'
                  ? 'border-[#BBF7D0] text-[#15803D]'
                  : 'border-[#CBD5E1] text-[#0F172A]'
              )}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => dismissToast(toast.id)}
                className="text-[#94A3B8] hover:text-[#0F172A]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
