import React, { useMemo, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import type { Bug, BugStatus, Developer, UpdateBugInput } from '../types/bug';
import { ALL_PRIORITIES, ALL_STATUSES, STATUS_META } from '../utils/format';
import { DevAvatar, PriorityBadge, SlaBadge } from './Badges';

interface KanbanBoardViewProps {
  bugs: Bug[];
  developers: Developer[];
  globalSearch: string;
  onOpenBug: (bugId: string) => void;
  onUpdateBug: (bugId: string, patch: UpdateBugInput) => Promise<void>;
}

export function KanbanBoardView({
  bugs,
  developers,
  globalSearch,
  onOpenBug,
  onUpdateBug,
}: KanbanBoardViewProps) {
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [draggedBugId, setDraggedBugId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<BugStatus | null>(null);

  const devMap = useMemo(() => new Map(developers.map((d) => [d.id, d])), [developers]);

  const filteredBugs = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return bugs.filter((b) => {
      if (q) {
        const hay = `${b.key} ${b.title} ${b.module} ${b.project}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (priorityFilter !== 'all' && b.priority !== priorityFilter) return false;
      if (assigneeFilter === 'unassigned' && b.assigneeId !== null) return false;
      if (assigneeFilter !== 'all' && assigneeFilter !== 'unassigned' && b.assigneeId !== assigneeFilter)
        return false;
      return true;
    });
  }, [bugs, globalSearch, priorityFilter, assigneeFilter]);

  function handleDragStart(e: React.DragEvent, bugId: string) {
    setDraggedBugId(bugId);
    e.dataTransfer.setData('text/plain', bugId);
    e.dataTransfer.effectAllowed = 'move';
  }

  async function handleDrop(e: React.DragEvent, targetStatus: BugStatus) {
    e.preventDefault();
    const bugId = e.dataTransfer.getData('text/plain') || draggedBugId;
    setDragOverStatus(null);
    setDraggedBugId(null);
    if (!bugId) return;
    const bug = bugs.find((b) => b.id === bugId);
    if (bug && bug.status !== targetStatus) {
      await onUpdateBug(bugId, { status: targetStatus });
    }
  }

  return (
    <div className="flex h-full flex-col space-y-4">
      {/* Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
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
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          Drag cards between columns or use the quick status menu on any card ·{' '}
          <strong className="font-semibold text-slate-700 dark:text-slate-200">
            {filteredBugs.length}
          </strong>{' '}
          issues shown
        </div>
      </div>

      {/* Horizontal Columns */}
      <div className="flex flex-1 gap-4 overflow-x-auto pb-3">
        {ALL_STATUSES.map((status) => {
          const colBugs = filteredBugs.filter((b) => b.status === status);
          const meta = STATUS_META[status];
          const isTarget = dragOverStatus === status;

          return (
            <div
              key={status}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverStatus !== status) setDragOverStatus(status);
              }}
              onDragLeave={() => {
                if (dragOverStatus === status) setDragOverStatus(null);
              }}
              onDrop={(e) => handleDrop(e, status)}
              className={`flex w-72 shrink-0 flex-col rounded-xl border transition-colors ${
                isTarget
                  ? 'border-indigo-400 bg-indigo-50/40 dark:border-indigo-500 dark:bg-indigo-950/30'
                  : 'border-slate-200 bg-slate-100/70 dark:border-slate-800 dark:bg-slate-900/60'
              }`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between border-b border-slate-200/80 px-3.5 py-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${meta.dotColor}`} />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {status}
                  </span>
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-600 shadow-sm dark:bg-slate-800 dark:text-slate-300">
                  {colBugs.length}
                </span>
              </div>

              {/* Cards */}
              <div className="flex-1 space-y-2.5 overflow-y-auto p-2.5">
                {colBugs.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300/80 px-3 py-6 text-center text-xs text-slate-400 dark:border-slate-700">
                    Drop issue here
                  </div>
                ) : (
                  colBugs.map((bug) => {
                    const assignee = bug.assigneeId ? devMap.get(bug.assigneeId) : null;
                    return (
                      <div
                        key={bug.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, bug.id)}
                        onDragEnd={() => {
                          setDraggedBugId(null);
                          setDragOverStatus(null);
                        }}
                        className={`cursor-grab rounded-lg border border-slate-200 bg-white p-3 shadow-sm transition-shadow hover:shadow-md active:cursor-grabbing dark:border-slate-800 dark:bg-slate-900 ${
                          draggedBugId === bug.id ? 'opacity-50' : ''
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenBug(bug.id)}
                            className="font-mono text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            {bug.key}
                          </button>
                          <PriorityBadge priority={bug.priority} compact />
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenBug(bug.id)}
                          className="mb-2 block text-left text-xs font-medium leading-snug text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
                        >
                          {bug.title}
                        </button>

                        <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {bug.module}
                          </span>
                          <SlaBadge bug={bug} />
                        </div>

                        <div className="flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
                          <div className="flex items-center gap-1.5">
                            <DevAvatar developer={assignee} size="xs" />
                            <span className="max-w-[100px] truncate text-[11px] text-slate-600 dark:text-slate-400">
                              {assignee?.name ?? 'Unassigned'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {bug.comments.length > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-400">
                                <MessageSquare className="h-3 w-3" />
                                {bug.comments.length}
                              </span>
                            )}
                            <select
                              value={bug.status}
                              onChange={(e) =>
                                onUpdateBug(bug.id, { status: e.target.value as BugStatus })
                              }
                              aria-label={`Move ${bug.key}`}
                              className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-[10px] text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                            >
                              {ALL_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
