import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Bug as BugIcon,
  Columns3,
  Flame,
  LayoutDashboard,
  ListChecks,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type { Bug, Developer } from '../types/bug';
import { formatRelativeTime, getSlaState, isBugOpen, PROJECTS } from '../utils/format';
import { DevAvatar } from './Badges';

export type NavView = 'dashboard' | 'issues' | 'board' | 'priority' | 'analytics';

interface LayoutProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  bugs: Bug[];
  developers: Developer[];
  activeDeveloperId: string;
  onChangeDeveloper: (id: string) => void;
  selectedProject: string;
  onChangeProject: (project: string) => void;
  globalSearch: string;
  onChangeGlobalSearch: (q: string) => void;
  onOpenReportModal: () => void;
  onOpenBugDrawer: (bugId: string) => void;
  onResetDemoData: () => Promise<void>;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  searchInputRef: React.RefObject<HTMLInputElement>;
  children: React.ReactNode;
}

const VIEW_META: Record<NavView, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Developer Dashboard',
    subtitle: 'Personal workbench, active sprint queue, and team capacity balance',
  },
  issues: {
    title: 'Issue Tracker',
    subtitle: 'Search, filter, bulk-triage, and inspect reported defects',
  },
  board: {
    title: 'Status Board',
    subtitle: 'Drag and drop issues across the engineering resolution lifecycle',
  },
  priority: {
    title: 'Priority & Triage',
    subtitle: 'Triage unassigned reports, escalate priorities, and manage SLA policies',
  },
  analytics: {
    title: 'Reports & Analytics',
    subtitle: 'Defect velocity, MTTR, SLA adherence, and module quality hotspots',
  },
};

export function Layout({
  activeView,
  onSelectView,
  bugs,
  developers,
  activeDeveloperId,
  onChangeDeveloper,
  selectedProject,
  onChangeProject,
  globalSearch,
  onChangeGlobalSearch,
  onOpenReportModal,
  onOpenBugDrawer,
  onResetDemoData,
  theme,
  onToggleTheme,
  searchInputRef,
  children,
}: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const openBugsCount = useMemo(() => bugs.filter((b) => isBugOpen(b.status)).length, [bugs]);
  const triageAttentionCount = useMemo(
    () =>
      bugs.filter(
        (b) => isBugOpen(b.status) && (b.assigneeId === null || getSlaState(b).state === 'breached'),
      ).length,
    [bugs],
  );

  const recentEvents = useMemo(() => {
    const devMap = new Map(developers.map((d) => [d.id, d]));
    return bugs
      .flatMap((b) =>
        b.activity.map((a) => ({
          id: `${b.id}-${a.id}`,
          bugId: b.id,
          bugKey: b.key,
          bugTitle: b.title,
          actor: devMap.get(a.actorId),
          action: a.action,
          toValue: a.toValue,
          createdAt: a.createdAt,
        })),
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8);
  }, [bugs, developers]);

  const activeDev = developers.find((d) => d.id === activeDeveloperId) ?? developers[0];

  const navItems: Array<{
    id: NavView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: 'neutral' | 'rose';
  }> = [
    { id: 'dashboard', label: 'Developer Dashboard', icon: LayoutDashboard },
    { id: 'issues', label: 'Issue Tracker', icon: ListChecks, badge: openBugsCount, badgeTone: 'neutral' },
    { id: 'board', label: 'Status Board', icon: Columns3 },
    {
      id: 'priority',
      label: 'Priority & Triage',
      icon: Flame,
      badge: triageAttentionCount > 0 ? triageAttentionCount : undefined,
      badgeTone: 'rose',
    },
    { id: 'analytics', label: 'Reports & Analytics', icon: BarChart3 },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900 text-slate-200 dark:bg-slate-950">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <BugIcon className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">BugPulse</div>
              <div className="text-[11px] text-slate-400">Issue & Quality Ops</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="space-y-1 px-3 py-4">
          <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Workspace
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                      active
                        ? 'bg-indigo-500 text-white'
                        : item.badgeTone === 'rose'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Project Scope */}
        <div className="border-t border-slate-800 px-3 py-4">
          <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Project Scope
          </div>
          <select
            value={selectedProject}
            onChange={(e) => onChangeProject(e.target.value)}
            className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Projects</option>
            {PROJECTS.map((proj) => (
              <option key={proj} value={proj}>
                {proj}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Active Persona & Reset */}
      <div className="space-y-3 border-t border-slate-800 p-4">
        <div>
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Signed in Persona
          </div>
          <div className="flex items-center gap-2.5 rounded-lg border border-slate-800 bg-slate-950/70 p-2">
            <DevAvatar developer={activeDev} size="md" />
            <div className="min-w-0 flex-1">
              <select
                value={activeDeveloperId}
                onChange={(e) => onChangeDeveloper(e.target.value)}
                aria-label="Switch active developer persona"
                className="w-full truncate bg-transparent text-xs font-semibold text-white focus:outline-none"
              >
                {developers.map((d) => (
                  <option key={d.id} value={d.id} className="bg-slate-900 text-slate-100">
                    {d.name}
                  </option>
                ))}
              </select>
              <div className="truncate text-[11px] text-slate-400">{activeDev?.role ?? 'Engineer'}</div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span>Press N to report · / to search</span>
        </div>

        {confirmReset ? (
          <div className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs">
            <span className="text-amber-200">Reset demo data?</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  await onResetDemoData();
                  setConfirmReset(false);
                }}
                className="rounded bg-amber-500 px-2 py-0.5 text-[11px] font-semibold text-slate-950 hover:bg-amber-400"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-[11px] text-slate-300 hover:text-white"
              >
                No
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-800 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:border-slate-700 hover:bg-slate-800/60 hover:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Data
          </button>
        )}
      </div>
    </div>
  );

  const meta = VIEW_META[activeView];

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 lg:block dark:border-slate-800">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg dark:text-slate-100">
                  {meta.title}
                </h1>
                {selectedProject !== 'all' && (
                  <span className="hidden rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 sm:inline-block dark:bg-indigo-950/70 dark:text-indigo-300">
                    {selectedProject}
                  </span>
                )}
              </div>
              <p className="hidden truncate text-xs text-slate-500 sm:block dark:text-slate-400">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Global Search */}
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={globalSearch}
                onChange={(e) => onChangeGlobalSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && activeView !== 'issues' && activeView !== 'board') {
                    onSelectView('issues');
                  }
                }}
                placeholder="Search key, title, module... (/)"
                className="w-56 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:w-72 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => onChangeGlobalSearch('')}
                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Activity Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Recent activity"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-indigo-600" />
              </button>

              {notifOpen && (
                <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      Recent Team Activity
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-400 hover:text-slate-600"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                    {recentEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => {
                          onOpenBugDrawer(ev.bugId);
                          setNotifOpen(false);
                        }}
                        className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <DevAvatar developer={ev.actor} size="xs" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-slate-700 dark:text-slate-300">
                            <span className="font-semibold">{ev.actor?.name ?? 'System'}</span>{' '}
                            {ev.action}{' '}
                            <span className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                              {ev.bugKey}
                            </span>
                          </div>
                          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {ev.bugTitle}
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-400">
                            {formatRelativeTime(ev.createdAt)}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            {/* Report Bug CTA */}
            <button
              type="button"
              onClick={onOpenReportModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span>Report Bug</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
