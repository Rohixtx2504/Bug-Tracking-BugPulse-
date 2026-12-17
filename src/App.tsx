import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addBugComment,
  bulkUpdateBugs,
  createBug,
  deleteBug,
  fetchAnalytics,
  fetchBugs,
  fetchDevelopers,
  fetchSlaPolicies,
  resetDemoData,
  saveSlaPolicies,
  updateBug,
} from './api/client';
import type {
  AnalyticsSummary,
  Bug,
  BulkUpdateInput,
  CreateBugInput,
  Developer,
  SlaPolicy,
  UpdateBugInput,
} from './types/bug';
import { AnalyticsView } from './components/AnalyticsView';
import { BugDetailDrawer } from './components/BugDetailDrawer';
import { DeveloperDashboard } from './components/DeveloperDashboard';
import { IssuesListView } from './components/IssuesListView';
import { KanbanBoardView } from './components/KanbanBoardView';
import { Layout, type NavView } from './components/Layout';
import { PriorityTriageView } from './components/PriorityTriageView';
import { ReportBugModal } from './components/ReportBugModal';
import { ToastStack, type ToastItem } from './components/Toast';

export function App() {
  const [bugs, setBugs] = useState<Bug[]>([]);
  const [developers, setDevelopers] = useState<Developer[]>([]);
  const [slaPolicies, setSlaPolicies] = useState<SlaPolicy[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<NavView>('dashboard');
  const [activeDeveloperId, setActiveDeveloperId] = useState<string>('dev-1');
  const [selectedProject, setSelectedProject] = useState<string>('all');
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [analyticsRange, setAnalyticsRange] = useState<7 | 30 | 90 | 'all'>(30);
  const [issuesAssigneeHint, setIssuesAssigneeHint] = useState<string | undefined>(undefined);

  const [selectedBugId, setSelectedBugId] = useState<string | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('bugpulse-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('bugpulse-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const pushToast = useCallback((title: string, type: ToastItem['type'] = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, title, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [devs, policies, bugList, summary] = await Promise.all([
        fetchDevelopers(),
        fetchSlaPolicies(),
        fetchBugs({ project: selectedProject }),
        fetchAnalytics(analyticsRange, selectedProject),
      ]);
      setDevelopers(devs);
      setSlaPolicies(policies);
      setBugs(bugList);
      setAnalytics(summary);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to connect to BugPulse API');
    } finally {
      setLoading(false);
    }
  }, [selectedProject, analyticsRange]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (isReportModalOpen) setIsReportModalOpen(false);
        else if (selectedBugId) setSelectedBugId(null);
        return;
      }

      if (isTyping) return;

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setIsReportModalOpen(true);
      } else if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isReportModalOpen, selectedBugId]);

  const selectedBug = useMemo(
    () => bugs.find((b) => b.id === selectedBugId) ?? null,
    [bugs, selectedBugId],
  );

  async function handleCreateBug(input: CreateBugInput) {
    const created = await createBug(input);
    await refreshAll();
    pushToast(`Created ${created.key}: ${created.title}`);
  }

  async function handleUpdateBug(bugId: string, patch: UpdateBugInput) {
    const updated = await updateBug(bugId, { ...patch, actorId: activeDeveloperId });
    setBugs((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    fetchAnalytics(analyticsRange, selectedProject)
      .then(setAnalytics)
      .catch(() => {});
    pushToast(`Updated ${updated.key}`);
  }

  async function handleBulkUpdate(input: BulkUpdateInput) {
    const updatedList = await bulkUpdateBugs(input);
    await refreshAll();
    pushToast(`Updated ${updatedList.length} issues`);
  }

  async function handleDeleteBug(bugId: string) {
    const target = bugs.find((b) => b.id === bugId);
    await deleteBug(bugId);
    setSelectedBugId(null);
    await refreshAll();
    pushToast(`Deleted ${target?.key ?? 'issue'}`, 'info');
  }

  async function handleAddComment(bugId: string, content: string) {
    const updated = await addBugComment(bugId, activeDeveloperId, content);
    setBugs((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    pushToast('Comment added');
  }

  async function handleSaveSlaPolicies(policies: SlaPolicy[]) {
    const updated = await saveSlaPolicies(policies);
    setSlaPolicies(updated);
    await refreshAll();
    pushToast('SLA policies updated');
  }

  async function handleResetDemo() {
    await resetDemoData();
    setSelectedBugId(null);
    await refreshAll();
    pushToast('Demo dataset restored', 'info');
  }

  return (
    <>
      <Layout
        activeView={activeView}
        onSelectView={(v) => {
          setIssuesAssigneeHint(undefined);
          setActiveView(v);
        }}
        bugs={bugs}
        developers={developers}
        activeDeveloperId={activeDeveloperId}
        onChangeDeveloper={setActiveDeveloperId}
        selectedProject={selectedProject}
        onChangeProject={setSelectedProject}
        globalSearch={globalSearch}
        onChangeGlobalSearch={setGlobalSearch}
        onOpenReportModal={() => setIsReportModalOpen(true)}
        onOpenBugDrawer={setSelectedBugId}
        onResetDemoData={handleResetDemo}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        searchInputRef={searchInputRef}
      >
        {loading ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            Loading BugPulse workspace...
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
            <div className="font-semibold">Failed to load workspace</div>
            <p className="mt-1 text-xs">{loadError}</p>
            <button
              type="button"
              onClick={refreshAll}
              className="mt-3 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Retry Connection
            </button>
          </div>
        ) : (
          <>
            {activeView === 'dashboard' && (
              <DeveloperDashboard
                bugs={bugs}
                developers={developers}
                activeDeveloperId={activeDeveloperId}
                onSelectDeveloper={setActiveDeveloperId}
                onOpenBug={setSelectedBugId}
                onUpdateBug={handleUpdateBug}
                onNavigateToIssues={(assignee) => {
                  setIssuesAssigneeHint(assignee);
                  setActiveView('issues');
                }}
              />
            )}

            {activeView === 'issues' && (
              <IssuesListView
                key={issuesAssigneeHint ?? 'all'}
                bugs={bugs}
                developers={developers}
                activeDeveloperId={activeDeveloperId}
                selectedProject={selectedProject}
                globalSearch={globalSearch}
                initialAssigneeFilter={issuesAssigneeHint}
                onOpenBug={setSelectedBugId}
                onUpdateBug={handleUpdateBug}
                onBulkUpdate={handleBulkUpdate}
              />
            )}

            {activeView === 'board' && (
              <KanbanBoardView
                bugs={bugs}
                developers={developers}
                globalSearch={globalSearch}
                onOpenBug={setSelectedBugId}
                onUpdateBug={handleUpdateBug}
              />
            )}

            {activeView === 'priority' && (
              <PriorityTriageView
                bugs={bugs}
                developers={developers}
                slaPolicies={slaPolicies}
                onOpenBug={setSelectedBugId}
                onUpdateBug={handleUpdateBug}
                onSaveSlaPolicies={handleSaveSlaPolicies}
              />
            )}

            {activeView === 'analytics' && (
              <AnalyticsView
                analytics={analytics}
                range={analyticsRange}
                onChangeRange={setAnalyticsRange}
                selectedProject={selectedProject}
              />
            )}
          </>
        )}
      </Layout>

      <ReportBugModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        developers={developers}
        bugs={bugs}
        slaPolicies={slaPolicies}
        activeDeveloperId={activeDeveloperId}
        defaultProject={selectedProject}
        onSubmit={handleCreateBug}
      />

      <BugDetailDrawer
        bug={selectedBug}
        developers={developers}
        activeDeveloperId={activeDeveloperId}
        onClose={() => setSelectedBugId(null)}
        onUpdate={handleUpdateBug}
        onDelete={handleDeleteBug}
        onAddComment={handleAddComment}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}

export default App;
