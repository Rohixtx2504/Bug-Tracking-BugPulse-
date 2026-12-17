import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Inbox,
  Settings2,
  ShieldAlert,
} from 'lucide-react';
import type {
  Bug,
  BugPriority,
  BugSeverity,
  Developer,
  SlaPolicy,
  UpdateBugInput,
} from '../types/bug';
import {
  ALL_PRIORITIES,
  ALL_SEVERITIES,
  isBugOpen,
  PRIORITY_META,
} from '../utils/format';
import { DevAvatar, PriorityBadge, SeverityBadge, SlaBadge, StatusBadge } from './Badges';

interface PriorityTriageViewProps {
  bugs: Bug[];
  developers: Developer[];
  slaPolicies: SlaPolicy[];
  onOpenBug: (bugId: string) => void;
  onUpdateBug: (bugId: string, patch: UpdateBugInput) => Promise<void>;
  onSaveSlaPolicies: (policies: SlaPolicy[]) => Promise<void>;
}

export function PriorityTriageView({
  bugs,
  developers,
  slaPolicies,
  onOpenBug,
  onUpdateBug,
  onSaveSlaPolicies,
}: PriorityTriageViewProps) {
  const [matrixFilter, setMatrixFilter] = useState<{
    priority: BugPriority;
    severity: BugSeverity;
  } | null>(null);
  const [showSlaSettings, setShowSlaSettings] = useState(false);
  const [policyDrafts, setPolicyDrafts] = useState<SlaPolicy[]>(slaPolicies);
  const [savingSla, setSavingSla] = useState(false);

  // Local inline triage drafts per bug id
  const [triageDrafts, setTriageDrafts] = useState<
    Record<string, { priority: BugPriority; assigneeId: string }>
  >({});

  const devMap = useMemo(() => new Map(developers.map((d) => [d.id, d])), [developers]);
  const openBugs = useMemo(() => bugs.filter((b) => isBugOpen(b.status)), [bugs]);

  const triageQueue = useMemo(
    () => openBugs.filter((b) => b.assigneeId === null || b.status === 'Open'),
    [openBugs],
  );

  const slaMap = useMemo(
    () => new Map(slaPolicies.map((p) => [p.priority, p])),
    [slaPolicies],
  );

  function getDraft(bug: Bug) {
    return (
      triageDrafts[bug.id] ?? {
        priority: bug.priority,
        assigneeId: bug.assigneeId ?? '',
      }
    );
  }

  async function saveTriageRow(bug: Bug) {
    const draft = getDraft(bug);
    await onUpdateBug(bug.id, {
      priority: draft.priority,
      assigneeId: draft.assigneeId || null,
      status: bug.status === 'Open' ? 'Triaged' : bug.status,
    });
  }

  async function shiftPriority(bug: Bug, direction: -1 | 1) {
    const idx = ALL_PRIORITIES.indexOf(bug.priority);
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= ALL_PRIORITIES.length) return;
    await onUpdateBug(bug.id, { priority: ALL_PRIORITIES[nextIdx] });
  }

  async function handleSavePolicies() {
    setSavingSla(true);
    try {
      await onSaveSlaPolicies(policyDrafts);
      setShowSlaSettings(false);
    } finally {
      setSavingSla(false);
    }
  }

  const displayedOpenBugs = useMemo(() => {
    if (!matrixFilter) return openBugs;
    return openBugs.filter(
      (b) => b.priority === matrixFilter.priority && b.severity === matrixFilter.severity,
    );
  }, [openBugs, matrixFilter]);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {triageQueue.length} {triageQueue.length === 1 ? 'issue needs' : 'issues need'} triage
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Assign priority and ownership in one click, or adjust SLA policy targets
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setPolicyDrafts(slaPolicies);
            setShowSlaSettings((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Settings2 className="h-3.5 w-3.5" />
          {showSlaSettings ? 'Hide SLA Settings' : 'Configure SLA Policies'}
        </button>
      </div>

      {/* Expandable SLA Policy Editor */}
      {showSlaSettings && (
        <div className="rounded-xl border border-indigo-200 bg-white p-5 shadow-sm dark:border-indigo-900 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                SLA Policy Targets
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Updating resolution targets automatically recalculates SLA due times for open bugs
              </p>
            </div>
            <button
              type="button"
              disabled={savingSla}
              onClick={handleSavePolicies}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              {savingSla ? 'Saving...' : 'Save SLA Policies'}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {policyDrafts.map((pol, idx) => (
              <div
                key={pol.priority}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="mb-2 flex items-center justify-between">
                  <PriorityBadge priority={pol.priority} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-500">
                      Response (hrs)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={pol.responseHours}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setPolicyDrafts((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, responseHours: val } : item)),
                        );
                      }}
                      className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-500">
                      Resolution (hrs)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={pol.resolutionHours}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setPolicyDrafts((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, resolutionHours: val } : item,
                          ),
                        );
                      }}
                      className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Triage Queue + Impact Matrix */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Triage Queue */}
        <div className="xl:col-span-2 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Inbox className="h-4 w-4 text-indigo-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Incoming Triage Queue
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Unassigned or newly opened
            </span>
          </div>

          {triageQueue.length === 0 ? (
            <div className="px-6 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              All incoming issues are triaged and assigned.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {triageQueue.map((bug) => {
                const draft = getDraft(bug);
                return (
                  <div
                    key={bug.id}
                    className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div
                      onClick={() => onOpenBug(bug.id)}
                      className="min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          {bug.key}
                        </span>
                        <SeverityBadge severity={bug.severity} />
                        <SlaBadge bug={bug} />
                      </div>
                      <div className="mt-1 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {bug.title}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {bug.project} · {bug.module} · {bug.environment}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={draft.priority}
                        onChange={(e) =>
                          setTriageDrafts((prev) => ({
                            ...prev,
                            [bug.id]: { ...draft, priority: e.target.value as BugPriority },
                          }))
                        }
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                      >
                        {ALL_PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>

                      <select
                        value={draft.assigneeId}
                        onChange={(e) =>
                          setTriageDrafts((prev) => ({
                            ...prev,
                            [bug.id]: { ...draft, assigneeId: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="">Unassigned</option>
                        {developers.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => saveTriageRow(bug)}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Triage
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Priority x Severity Impact Matrix */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Priority × Severity Matrix
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any cell to filter lanes below
              </p>
            </div>
            {matrixFilter && (
              <button
                type="button"
                onClick={() => setMatrixFilter(null)}
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Clear
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-center text-xs">
              <thead>
                <tr>
                  <th className="py-2 text-left text-[11px] font-semibold text-slate-500">
                    Severity \ Prio
                  </th>
                  {ALL_PRIORITIES.map((p) => (
                    <th key={p} className="py-2 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {p}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {ALL_SEVERITIES.map((sev) => (
                  <tr key={sev}>
                    <td className="py-2 pr-2 text-left text-xs font-medium text-slate-700 dark:text-slate-300">
                      {sev}
                    </td>
                    {ALL_PRIORITIES.map((prio) => {
                      const count = openBugs.filter(
                        (b) => b.severity === sev && b.priority === prio,
                      ).length;
                      const isSelected =
                        matrixFilter?.priority === prio && matrixFilter?.severity === sev;
                      return (
                        <td key={prio} className="p-1">
                          <button
                            type="button"
                            onClick={() =>
                              setMatrixFilter(
                                isSelected ? null : { priority: prio, severity: sev },
                              )
                            }
                            className={`flex h-9 w-full items-center justify-center rounded-lg font-mono text-xs font-semibold tabular-nums transition-colors ${
                              isSelected
                                ? 'bg-indigo-600 text-white ring-2 ring-indigo-500/40'
                                : count > 0
                                  ? prio === 'P0' || sev === 'Blocker'
                                    ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300'
                                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
                                  : 'bg-slate-50 text-slate-300 dark:bg-slate-950 dark:text-slate-700'
                            }`}
                          >
                            {count}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Priority Lanes (P0 -> P3) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {ALL_PRIORITIES.map((priority) => {
          const laneBugs = displayedOpenBugs.filter((b) => b.priority === priority);
          const policy = slaMap.get(priority);
          const meta = PRIORITY_META[priority];

          return (
            <div
              key={priority}
              className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <PriorityBadge priority={priority} />
                  {policy && (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                      <Clock className="h-3 w-3" />
                      Target {policy.resolutionHours}h
                    </span>
                  )}
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {laneBugs.length}
                </span>
              </div>

              {laneBugs.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-slate-400">
                  No open {meta.shortLabel} issues{matrixFilter ? ' matching filter' : ''}.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {laneBugs.map((bug) => {
                    const assignee = bug.assigneeId ? devMap.get(bug.assigneeId) : null;
                    return (
                      <div
                        key={bug.id}
                        className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <div
                          onClick={() => onOpenBug(bug.id)}
                          className="min-w-0 flex-1 cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                              {bug.key}
                            </span>
                            <StatusBadge status={bug.status} />
                            <SlaBadge bug={bug} />
                          </div>
                          <div className="mt-1 truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                            {bug.title}
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                            <DevAvatar developer={assignee} size="xs" />
                            <span>{assignee?.name ?? 'Unassigned'}</span>
                            <span>·</span>
                            <span>{bug.module}</span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={priority === 'P0'}
                            onClick={() => shiftPriority(bug, -1)}
                            title="Escalate priority"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-rose-950/40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={priority === 'P3'}
                            onClick={() => shiftPriority(bug, 1)}
                            title="De-escalate priority"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-600 disabled:opacity-30 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-sky-950/40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
