import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  GitPullRequest,
  History,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  Bug,
  BugEnvironment,
  BugPriority,
  BugSeverity,
  BugStatus,
  Developer,
  UpdateBugInput,
} from '../types/bug';
import {
  ALL_ENVIRONMENTS,
  ALL_PRIORITIES,
  ALL_SEVERITIES,
  ALL_STATUSES,
  formatDateTime,
  formatRelativeTime,
  MODULES,
  PROJECTS,
} from '../utils/format';
import { DevAvatar, PriorityBadge, SlaBadge, StatusBadge } from './Badges';

interface BugDetailDrawerProps {
  bug: Bug | null;
  developers: Developer[];
  activeDeveloperId: string;
  onClose: () => void;
  onUpdate: (bugId: string, patch: UpdateBugInput) => Promise<void>;
  onDelete: (bugId: string) => Promise<void>;
  onAddComment: (bugId: string, content: string) => Promise<void>;
}

export function BugDetailDrawer({
  bug,
  developers,
  activeDeveloperId,
  onClose,
  onUpdate,
  onDelete,
  onAddComment,
}: BugDetailDrawerProps) {
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [prDraft, setPrDraft] = useState('');
  const [newLabel, setNewLabel] = useState('');

  useEffect(() => {
    if (bug) {
      setTitleDraft(bug.title);
      setPrDraft(bug.linkedPr ?? '');
      setEditingTitle(false);
      setConfirmDelete(false);
    }
  }, [bug]);

  if (!bug) return null;

  const devMap = new Map(developers.map((d) => [d.id, d]));
  const reporter = devMap.get(bug.reporterId);

  async function handleCopyKey() {
    if (!bug) return;
    try {
      await navigator.clipboard.writeText(bug.key);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 1500);
    } catch {
      // ignore
    }
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!bug || !commentText.trim()) return;
    setSubmittingComment(true);
    try {
      await onAddComment(bug.id, commentText.trim());
      setCommentText('');
    } finally {
      setSubmittingComment(false);
    }
  }

  async function handleSaveTitle() {
    if (!bug) return;
    setEditingTitle(false);
    if (titleDraft.trim() && titleDraft.trim() !== bug.title) {
      await onUpdate(bug.id, { title: titleDraft.trim() });
    } else {
      setTitleDraft(bug.title);
    }
  }

  async function handleSavePr() {
    if (!bug) return;
    if ((prDraft.trim() || undefined) !== bug.linkedPr) {
      await onUpdate(bug.id, { linkedPr: prDraft.trim() });
    }
  }

  async function handleAddLabel(e: React.FormEvent) {
    e.preventDefault();
    if (!bug || !newLabel.trim()) return;
    const cleaned = newLabel.trim().toLowerCase();
    if (!bug.labels.includes(cleaned)) {
      await onUpdate(bug.id, { labels: [...bug.labels, cleaned] });
    }
    setNewLabel('');
  }

  async function handleRemoveLabel(label: string) {
    if (!bug) return;
    await onUpdate(bug.id, { labels: bug.labels.filter((l) => l !== label) });
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/50 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-3xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-3.5 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {bug.key}
            </span>
            <button
              type="button"
              onClick={handleCopyKey}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
              title="Copy issue key"
            >
              {copiedKey ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
            <StatusBadge status={bug.status} />
            <PriorityBadge priority={bug.priority} compact />
            <SlaBadge bug={bug} />
          </div>

          <div className="flex items-center gap-2">
            {confirmDelete ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 dark:border-rose-900 dark:bg-rose-950/60">
                <span className="text-xs font-medium text-rose-700 dark:text-rose-300">Delete?</span>
                <button
                  type="button"
                  onClick={() => onDelete(bug.id)}
                  className="rounded bg-rose-600 px-2 py-0.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded px-1.5 py-0.5 text-xs text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                title="Delete issue"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Close drawer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {/* Title */}
          <div className="mb-5">
            {editingTitle ? (
              <input
                type="text"
                autoFocus
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={handleSaveTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveTitle();
                  if (e.key === 'Escape') {
                    setTitleDraft(bug.title);
                    setEditingTitle(false);
                  }
                }}
                className="w-full rounded-lg border border-indigo-400 bg-white px-3 py-1.5 text-lg font-semibold text-slate-900 focus:outline-none dark:bg-slate-950 dark:text-slate-100"
              />
            ) : (
              <h2
                onClick={() => setEditingTitle(true)}
                title="Click to edit title"
                className="cursor-pointer rounded-md text-lg font-semibold leading-snug text-slate-900 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/60"
              >
                {bug.title}
              </h2>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Reported by <strong className="font-medium text-slate-700 dark:text-slate-300">{reporter?.name ?? 'Unknown'}</strong>
              </span>
              <span>Created {formatRelativeTime(bug.createdAt)}</span>
              <span>Updated {formatRelativeTime(bug.updatedAt)}</span>
              {bug.reopenedCount > 0 && (
                <span className="font-medium text-amber-600 dark:text-amber-400">
                  Reopened {bug.reopenedCount}x
                </span>
              )}
            </div>
          </div>

          {/* Interactive Metadata Controls */}
          <div className="mb-6 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Status
              </label>
              <select
                value={bug.status}
                onChange={(e) => onUpdate(bug.id, { status: e.target.value as BugStatus })}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Priority
              </label>
              <select
                value={bug.priority}
                onChange={(e) => onUpdate(bug.id, { priority: e.target.value as BugPriority })}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {ALL_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Severity
              </label>
              <select
                value={bug.severity}
                onChange={(e) => onUpdate(bug.id, { severity: e.target.value as BugSeverity })}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {ALL_SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <div className="mb-1 flex items-center justify-between">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Assignee
                </label>
                {bug.assigneeId !== activeDeveloperId && (
                  <button
                    type="button"
                    onClick={() => onUpdate(bug.id, { assigneeId: activeDeveloperId })}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    <UserCheck className="h-3 w-3" />
                    Assign me
                  </button>
                )}
              </div>
              <select
                value={bug.assigneeId ?? ''}
                onChange={(e) => onUpdate(bug.id, { assigneeId: e.target.value || null })}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="">Unassigned</option>
                {developers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Project / Module
              </label>
              <div className="flex gap-1.5">
                <select
                  value={bug.project}
                  onChange={(e) => onUpdate(bug.id, { project: e.target.value })}
                  className="w-1/2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {PROJECTS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <select
                  value={bug.module}
                  onChange={(e) => onUpdate(bug.id, { module: e.target.value })}
                  className="w-1/2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {MODULES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Env · Version · PR
              </label>
              <div className="flex gap-1.5">
                <select
                  value={bug.environment}
                  onChange={(e) => onUpdate(bug.id, { environment: e.target.value as BugEnvironment })}
                  className="w-1/2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {ALL_ENVIRONMENTS.map((env) => (
                    <option key={env} value={env}>
                      {env}
                    </option>
                  ))}
                </select>
                <div className="relative w-1/2">
                  <GitPullRequest className="pointer-events-none absolute left-2 top-2 h-3 w-3 text-slate-400" />
                  <input
                    type="text"
                    value={prDraft}
                    onChange={(e) => setPrDraft(e.target.value)}
                    onBlur={handleSavePr}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSavePr();
                    }}
                    placeholder="PR #..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-6 pr-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Labels */}
          <div className="mb-6 flex flex-wrap items-center gap-1.5">
            {bug.labels.map((label) => (
              <span
                key={label}
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                #{label}
                <button
                  type="button"
                  onClick={() => handleRemoveLabel(label)}
                  className="text-slate-400 hover:text-rose-500"
                >
                  ×
                </button>
              </span>
            ))}
            <form onSubmit={handleAddLabel} className="inline-flex items-center">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="+ add label"
                className="w-24 rounded-md border border-dashed border-slate-300 bg-transparent px-2 py-0.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:text-slate-300"
              />
              {newLabel.trim() && (
                <button
                  type="submit"
                  className="ml-1 rounded bg-indigo-600 p-0.5 text-white hover:bg-indigo-700"
                >
                  <Plus className="h-3 w-3" />
                </button>
              )}
            </form>
          </div>

          {/* Description & Reproduction */}
          <div className="mb-6 space-y-4">
            <div>
              <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Description
              </h3>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {bug.description || 'No description provided.'}
              </p>
            </div>

            {bug.stepsToReproduce && (
              <div>
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Steps to Reproduce
                </h3>
                <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                  {bug.stepsToReproduce}
                </pre>
              </div>
            )}

            {(bug.expectedBehavior || bug.actualBehavior) && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/50 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Expected Behavior
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {bug.expectedBehavior || '—'}
                  </p>
                </div>
                <div className="rounded-lg border border-rose-200/80 bg-rose-50/50 p-3 dark:border-rose-900/60 dark:bg-rose-950/30">
                  <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                    Actual Behavior
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {bug.actualBehavior || '—'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Comments */}
          <div className="mb-6 border-t border-slate-200 pt-5 dark:border-slate-800">
            <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <MessageSquare className="h-3.5 w-3.5" />
              Discussion ({bug.comments.length})
            </h3>

            <div className="space-y-3">
              {bug.comments.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No comments yet. Share investigation notes or root-cause updates below.
                </p>
              ) : (
                bug.comments.map((comment) => {
                  const author = devMap.get(comment.authorId);
                  return (
                    <div
                      key={comment.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="mb-1.5 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <DevAvatar developer={author} size="xs" />
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {author?.name ?? 'Team Member'}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400" title={formatDateTime(comment.createdAt)}>
                          {formatRelativeTime(comment.createdAt)}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {comment.content}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleCommentSubmit} className="mt-3 flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={`Comment as ${devMap.get(activeDeveloperId)?.name ?? 'Developer'}...`}
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Post
              </button>
            </form>
          </div>

          {/* Activity Timeline */}
          <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
            <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <History className="h-3.5 w-3.5" />
              Activity Log ({bug.activity.length})
            </h3>
            <div className="space-y-2.5">
              {[...bug.activity].reverse().map((act) => {
                const actor = devMap.get(act.actorId);
                return (
                  <div key={act.id} className="flex items-start gap-2.5 text-xs">
                    <DevAvatar developer={actor} size="xs" />
                    <div className="flex-1 text-slate-600 dark:text-slate-400">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {actor?.name ?? 'System'}
                      </span>{' '}
                      {act.action}
                      {act.fromValue && act.toValue && (
                        <>
                          {' '}
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {act.fromValue}
                          </span>{' '}
                          →{' '}
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            {act.toValue}
                          </span>
                        </>
                      )}
                      {!act.fromValue && act.toValue && (
                        <>
                          {' '}
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {act.toValue}
                          </span>
                        </>
                      )}
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-400" title={formatDateTime(act.createdAt)}>
                      {formatRelativeTime(act.createdAt)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
