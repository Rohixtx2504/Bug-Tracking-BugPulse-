import { useMemo, useState } from 'react';
import { Download, MessageSquare, RotateCcw } from 'lucide-react';
import type {
  Bug,
  BugPriority,
  BugStatus,
  BulkUpdateInput,
  Developer,
  UpdateBugInput,
} from '../types/bug';
import {
  ALL_PRIORITIES,
  ALL_SEVERITIES,
  ALL_STATUSES,
  formatRelativeTime,
  getSlaState,
  isBugOpen,
  MODULES,
} from '../utils/format';
import { getCsvExportUrl } from '../api/client';
import { DevAvatar, PriorityBadge, SeverityBadge, SlaBadge } from './Badges';

interface IssuesListViewProps {
  bugs: Bug[];
  developers: Developer[];
  activeDeveloperId: string;
  selectedProject: string;
  globalSearch: string;
  initialAssigneeFilter?: string;
  onOpenBug: (bugId: string) => void;
  onUpdateBug: (bugId: string, patch: UpdateBugInput) => Promise<void>;
  onBulkUpdate: (input: BulkUpdateInput) => Promise<void>;
}

type PresetKey = 'all' | 'open' | 'urgent' | 'unassigned' | 'sla' | 'mine';

const PRIORITY_RANK: Record<BugPriority, number> = { P0: 0, P1: 1, P2: 2, P3: 3 };

export function IssuesListView({
  bugs,
  developers,
  activeDeveloperId,
  selectedProject,
  globalSearch,
  initialAssigneeFilter,
  onOpenBug,
  onUpdateBug,
  onBulkUpdate,
}: IssuesListViewProps) {
  const [preset, setPreset] = useState<PresetKey>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>(initialAssigneeFilter ?? 'all');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'priority' | 'updatedAt' | 'createdAt' | 'slaDueAt'>('priority');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<string>('');
  const [bulkPriority, setBulkPriority] = useState<string>('');
  const [bulkAssignee, setBulkAssignee] = useState<string>('__noop__');
  const [bulkBusy, setBulkBusy] = useState(false);

  const devMap = useMemo(() => new Map(developers.map((d) => [d.id, d])), [developers]);

  const filteredBugs = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return bugs
      .filter((b) => {
        if (q) {
          const hay = [b.key, b.title, b.description, b.project, b.module, ...b.labels]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (preset === 'open' && !isBugOpen(b.status)) return false;
        if (preset === 'urgent' && !(isBugOpen(b.status) && (b.priority === 'P0' || b.priority === 'P1')))
          return false;
        if (preset === 'unassigned' && !(isBugOpen(b.status) && b.assigneeId === null)) return false;
        if (preset === 'sla') {
          const s = getSlaState(b).state;
          if (s !== 'breached' && s !== 'at_risk') return false;
        }
        if (preset === 'mine' && b.assigneeId !== activeDeveloperId) return false;

        if (statusFilter !== 'all' && b.status !== statusFilter) return false;
        if (priorityFilter !== 'all' && b.priority !== priorityFilter) return false;
        if (severityFilter !== 'all' && b.severity !== severityFilter) return false;
        if (assigneeFilter !== 'all') {
          if (assigneeFilter === 'unassigned' && b.assigneeId !== null) return false;
          if (assigneeFilter !== 'unassigned' && b.assigneeId !== assigneeFilter) return false;
        }
        if (moduleFilter !== 'all' && b.module !== moduleFilter) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'priority') {
          const aClosed = isBugOpen(a.status) ? 0 : 1;
          const bClosed = isBugOpen(b.status) ? 0 : 1;
          if (aClosed !== bClosed) return aClosed - bClosed;
          const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
          if (pDiff !== 0) return pDiff;
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        }
        if (sortBy === 'slaDueAt') {
          return new Date(a.slaDueAt).getTime() - new Date(b.slaDueAt).getTime();
        }
        if (sortBy === 'createdAt') {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [
    bugs,
    globalSearch,
    preset,
    activeDeveloperId,
    statusFilter,
    priorityFilter,
    severityFilter,
    assigneeFilter,
    moduleFilter,
    sortBy,
  ]);

  const allVisibleSelected =
    filteredBugs.length > 0 && filteredBugs.every((b) => selectedIds.has(b.id));

  function toggleAllVisible() {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredBugs.map((b) => b.id)));
    }
  }

  function toggleRow(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function applyBulk() {
    if (selectedIds.size === 0) return;
    const payload: BulkUpdateInput = { ids: Array.from(selectedIds), actorId: activeDeveloperId };
    if (bulkStatus) payload.status = bulkStatus as BugStatus;
    if (bulkPriority) payload.priority = bulkPriority as BugPriority;
    if (bulkAssignee !== '__noop__') payload.assigneeId = bulkAssignee || null;
    if (!payload.status && !payload.priority && payload.assigneeId === undefined) return;

    setBulkBusy(true);
    try {
      await onBulkUpdate(payload);
      setSelectedIds(new Set());
      setBulkStatus('');
      setBulkPriority('');
      setBulkAssignee('__noop__');
    } finally {
      setBulkBusy(false);
    }
  }

  function clearFilters() {
    setPreset('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setSeverityFilter('all');
    setAssigneeFilter('all');
    setModuleFilter('all');
  }

  const csvUrl = getCsvExportUrl({
    search: globalSearch || undefined,
    status: statusFilter,
    priority: priorityFilter,
    severity: severityFilter,
    assigneeId: assigneeFilter,
    project: selectedProject,
    module: moduleFilter,
    sort: sortBy,
  });

  const presets: Array<{ key: PresetKey; label: string }> = [
    { key: 'all', label: 'All Issues' },
    { key: 'open', label: 'Open' },
    { key: 'urgent', label: 'Urgent (P0/P1)' },
    { key: 'unassigned', label: 'Unassigned' },
    { key: 'sla', label: 'SLA Breached / Risk' },
    { key: 'mine', label: 'Assigned to Me' },
  ];

  return (
    <div className="space-y-4">
      {/* Presets & Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPreset(p.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                preset === p.key
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <a
          href={csvUrl}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </a>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          <option value="all">All Statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          <option value="all">All Priorities</option>
          {ALL_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          <option value="all">All Severities</option>
          {ALL_SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          <option value="all">All Assignees</option>
          <option value="unassigned">Unassigned</option>
          {developers.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          <option value="all">All Modules</option>
          {MODULES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {filteredBugs.length} {filteredBugs.length === 1 ? 'issue' : 'issues'}
          </span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="priority">Sort: Priority</option>
            <option value="updatedAt">Sort: Recently Updated</option>
            <option value="slaDueAt">Sort: SLA Due Soon</option>
            <option value="createdAt">Sort: Newest First</option>
          </select>
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/80 px-4 py-2.5 dark:border-indigo-800 dark:bg-indigo-950/50">
          <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-200">
            {selectedIds.size} selected
          </span>
          <select
            value={bulkStatus}
            onChange={(e) => setBulkStatus(e.target.value)}
            className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs dark:border-indigo-700 dark:bg-slate-900"
          >
            <option value="">Set Status...</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={bulkPriority}
            onChange={(e) => setBulkPriority(e.target.value)}
            className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs dark:border-indigo-700 dark:bg-slate-900"
          >
            <option value="">Set Priority...</option>
            {ALL_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={bulkAssignee}
            onChange={(e) => setBulkAssignee(e.target.value)}
            className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs dark:border-indigo-700 dark:bg-slate-900"
          >
            <option value="__noop__">Assign to...</option>
            <option value="">Unassigned</option>
            {developers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={applyBulk}
            className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {bulkBusy ? 'Applying...' : 'Apply Changes'}
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            className="ml-auto text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-300"
          >
            Clear selection
          </button>
        </div>
      )}

      {/* Issues Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleAllVisible}
                    aria-label="Select all visible issues"
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                  />
                </th>
                <th className="px-3 py-3">Key</th>
                <th className="px-3 py-3">Issue</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Priority</th>
                <th className="px-3 py-3">Severity</th>
                <th className="px-3 py-3">Assignee</th>
                <th className="px-3 py-3">SLA</th>
                <th className="px-4 py-3 text-right">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredBugs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    No issues match the current filters.
                  </td>
                </tr>
              ) : (
                filteredBugs.map((bug) => {
                  const assignee = bug.assigneeId ? devMap.get(bug.assigneeId) : null;
                  return (
                    <tr
                      key={bug.id}
                      className="transition-colors hover:bg-slate-50/90 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(bug.id)}
                          onChange={() => toggleRow(bug.id)}
                          aria-label={`Select ${bug.key}`}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                        />
                      </td>
                      <td
                        onClick={() => onOpenBug(bug.id)}
                        className="cursor-pointer whitespace-nowrap px-3 py-3 font-mono font-semibold text-indigo-600 dark:text-indigo-400"
                      >
                        {bug.key}
                      </td>
                      <td
                        onClick={() => onOpenBug(bug.id)}
                        className="max-w-md cursor-pointer px-3 py-3"
                      >
                        <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                          {bug.title}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>{bug.project}</span>
                          <span>·</span>
                          <span>{bug.module}</span>
                          <span>·</span>
                          <span>{bug.environment}</span>
                          {bug.comments.length > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-slate-400">
                              <MessageSquare className="h-3 w-3" />
                              {bug.comments.length}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <select
                          value={bug.status}
                          onChange={(e) =>
                            onUpdateBug(bug.id, { status: e.target.value as BugStatus })
                          }
                          aria-label={`Status for ${bug.key}`}
                          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                        >
                          {ALL_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <PriorityBadge priority={bug.priority} compact />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <SeverityBadge severity={bug.severity} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <div className="flex items-center gap-2">
                          <DevAvatar developer={assignee} size="xs" />
                          <span className="text-slate-700 dark:text-slate-300">
                            {assignee?.name ?? 'Unassigned'}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <SlaBadge bug={bug} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-slate-500 dark:text-slate-400">
                        {formatRelativeTime(bug.updatedAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
