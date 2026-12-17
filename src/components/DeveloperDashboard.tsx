import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  Play,
  Send,
  Users,
} from 'lucide-react';
import type { Bug, BugStatus, Developer, UpdateBugInput } from '../types/bug';
import { formatRelativeTime, getSlaState, isBugOpen } from '../utils/format';
import { DevAvatar, PriorityBadge, SlaBadge, StatusBadge } from './Badges';

interface DeveloperDashboardProps {
  bugs: Bug[];
  developers: Developer[];
  activeDeveloperId: string;
  onSelectDeveloper: (id: string) => void;
  onOpenBug: (bugId: string) => void;
  onUpdateBug: (bugId: string, patch: UpdateBugInput) => Promise<void>;
  onNavigateToIssues: (assigneeFilter?: string) => void;
}

const PRIORITY_ORDER: Record<string, number> = { P0: 0, P1: 1, P2: 2, P3: 3 };

export function DeveloperDashboard({
  bugs,
  developers,
  activeDeveloperId,
  onSelectDeveloper,
  onOpenBug,
  onUpdateBug,
  onNavigateToIssues,
}: DeveloperDashboardProps) {
  const [scope, setScope] = useState<'my' | 'team'>('my');
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeDev = developers.find((d) => d.id === activeDeveloperId) ?? developers[0];
  const devMap = useMemo(() => new Map(developers.map((d) => [d.id, d])), [developers]);

  const scopedBugs = useMemo(
    () => (scope === 'my' ? bugs.filter((b) => b.assigneeId === activeDeveloperId) : bugs),
    [bugs, scope, activeDeveloperId],
  );

  const openQueue = useMemo(() => {
    return scopedBugs
      .filter((b) => isBugOpen(b.status))
      .sort((a, b) => {
        const pDiff = (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
        if (pDiff !== 0) return pDiff;
        return new Date(a.slaDueAt).getTime() - new Date(b.slaDueAt).getTime();
      });
  }, [scopedBugs]);

  const urgentOpenCount = useMemo(
    () => openQueue.filter((b) => b.priority === 'P0' || b.priority === 'P1').length,
    [openQueue],
  );

  const resolvedCount = useMemo(
    () => scopedBugs.filter((b) => !isBugOpen(b.status)).length,
    [scopedBugs],
  );

  const slaCompliancePct = useMemo(() => {
    if (scopedBugs.length === 0) return 100;
    const breached = scopedBugs.filter((b) => getSlaState(b).state === 'breached').length;
    return Math.round(((scopedBugs.length - breached) / scopedBugs.length) * 100);
  }, [scopedBugs]);

  const teamLoad = useMemo(() => {
    return developers.map((dev) => {
      const assigned = bugs.filter((b) => b.assigneeId === dev.id && isBugOpen(b.status));
      const critical = assigned.filter((b) => b.priority === 'P0' || b.priority === 'P1').length;
      const inProgress = assigned.filter((b) => b.status === 'In Progress').length;
      const pct = Math.min(100, Math.round((assigned.length / dev.capacity) * 100));
      return { dev, openCount: assigned.length, critical, inProgress, pct };
    });
  }, [bugs, developers]);

  const recentFeed = useMemo(() => {
    return bugs
      .flatMap((b) =>
        b.activity.map((act) => ({
          id: `${b.id}-${act.id}`,
          bugId: b.id,
          bugKey: b.key,
          bugTitle: b.title,
          actor: devMap.get(act.actorId),
          action: act.action,
          fromValue: act.fromValue,
          toValue: act.toValue,
          createdAt: act.createdAt,
        })),
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8);
  }, [bugs, devMap]);

  async function quickTransition(bugId: string, nextStatus: BugStatus) {
    setBusyId(bugId);
    try {
      await onUpdateBug(bugId, { status: nextStatus });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Greeting & Scope Toggle */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3.5">
          <DevAvatar developer={activeDev} size="md" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Welcome back, {activeDev?.name}
              </h2>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {activeDev?.role}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Specialties: {activeDev?.specialties.join(' · ')}
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setScope('my')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              scope === 'my'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            My Workbench
          </button>
          <button
            type="button"
            onClick={() => setScope('team')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              scope === 'team'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Team Overview
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{scope === 'my' ? 'My Open Bugs' : 'Team Open Backlog'}</span>
            <Layers className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {openQueue.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {scope === 'my'
              ? `Capacity ${openQueue.length}/${activeDev?.capacity ?? 5} active slots`
              : `${bugs.filter((b) => isBugOpen(b.status) && b.assigneeId === null).length} awaiting triage`}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Urgent (P0 / P1)</span>
            <Flame className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {urgentOpenCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {openQueue.filter((b) => getSlaState(b).state === 'breached').length} SLA breached
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Resolved & Closed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {resolvedCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across {scopedBugs.length} tracked issues
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>SLA Adherence</span>
            <Clock className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {slaCompliancePct}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Target threshold: 90%+
          </div>
        </div>
      </div>

      {/* Main Grid: Priority Queue + Team Workload */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Priority Queue */}
        <div className="xl:col-span-2 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {scope === 'my' ? 'My Active Priority Queue' : 'Team Active Priority Queue'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ordered by priority and nearest SLA deadline
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateToIssues(scope === 'my' ? activeDeveloperId : undefined)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {openQueue.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
              <div className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                Queue clear!
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                No open issues currently assigned in this view.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {openQueue.slice(0, 8).map((bug) => {
                const assignee = bug.assigneeId ? devMap.get(bug.assigneeId) : null;
                const isBusy = busyId === bug.id;
                return (
                  <div
                    key={bug.id}
                    className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center dark:hover:bg-slate-800/40"
                  >
                    <div
                      className="min-w-0 flex-1 cursor-pointer"
                      onClick={() => onOpenBug(bug.id)}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          {bug.key}
                        </span>
                        <PriorityBadge priority={bug.priority} compact />
                        <StatusBadge status={bug.status} />
                        <SlaBadge bug={bug} />
                      </div>
                      <div className="mt-1 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {bug.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                        <span>{bug.project} / {bug.module}</span>
                        <span>{bug.environment}</span>
                        {scope === 'team' && (
                          <span className="inline-flex items-center gap-1">
                            <DevAvatar developer={assignee} size="xs" />
                            {assignee?.name ?? 'Unassigned'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 1-click workflow actions */}
                    <div className="flex shrink-0 items-center gap-1.5">
                      {(bug.status === 'Open' || bug.status === 'Triaged') && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => quickTransition(bug.id, 'In Progress')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500"
                        >
                          <Play className="h-3 w-3" />
                          Start Work
                        </button>
                      )}
                      {bug.status === 'In Progress' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => quickTransition(bug.id, 'In Review')}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 disabled:opacity-50 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                        >
                          <Send className="h-3 w-3" />
                          Send to Review
                        </button>
                      )}
                      {bug.status !== 'Resolved' && bug.status !== 'Closed' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => quickTransition(bug.id, 'Resolved')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Resolve
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Team Workload & Activity */}
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-500" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Team Workload & Capacity
                </h3>
              </div>
              <span className="text-[11px] text-slate-400">Click to switch</span>
            </div>

            <div className="space-y-3.5">
              {teamLoad.map(({ dev, openCount, critical, pct }) => {
                const isCurrent = dev.id === activeDeveloperId;
                const overloaded = openCount >= dev.capacity;
                return (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => onSelectDeveloper(dev.id)}
                    className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                      isCurrent
                        ? 'border-indigo-300 bg-indigo-50/60 dark:border-indigo-700 dark:bg-indigo-950/30'
                        : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <DevAvatar developer={dev} size="sm" />
                        <div>
                          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {dev.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {dev.role}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                          {openCount}/{dev.capacity}
                        </div>
                        {critical > 0 && (
                          <div className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            {critical} urgent
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all ${
                          overloaded
                            ? 'bg-rose-500'
                            : pct >= 75
                              ? 'bg-amber-500'
                              : 'bg-indigo-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recent Activity Feed
            </h3>
            <div className="space-y-3">
              {recentFeed.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onOpenBug(ev.bugId)}
                  className="flex w-full items-start gap-2.5 rounded-lg p-1.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <DevAvatar developer={ev.actor} size="xs" />
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="text-slate-700 dark:text-slate-300">
                      <span className="font-semibold">{ev.actor?.name ?? 'System'}</span>{' '}
                      {ev.action}{' '}
                      <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {ev.bugKey}
                      </span>
                      {ev.toValue ? ` → ${ev.toValue}` : ''}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">{ev.bugTitle}</div>
                  </div>
                  <span className="shrink-0 text-[10px] text-slate-400">
                    {formatRelativeTime(ev.createdAt)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
