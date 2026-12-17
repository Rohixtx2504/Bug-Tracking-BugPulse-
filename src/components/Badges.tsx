import type { Bug, BugPriority, BugSeverity, BugStatus, Developer } from '../types/bug';
import { getSlaState, PRIORITY_META, SEVERITY_META, STATUS_META } from '../utils/format';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';

export function PriorityBadge({ priority, compact = false }: { priority: BugPriority; compact?: boolean }) {
  const meta = PRIORITY_META[priority];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotColor}`} />
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: BugSeverity }) {
  const meta = SEVERITY_META[severity];
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${meta.badgeClass}`}>
      {severity}
    </span>
  );
}

export function StatusBadge({ status }: { status: BugStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotColor}`} />
      {status}
    </span>
  );
}

export function SlaBadge({ bug }: { bug: Bug }) {
  const sla = getSlaState(bug);

  if (sla.state === 'breached') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-500/30">
        <AlertTriangle className="h-3 w-3" />
        {sla.label}
      </span>
    );
  }
  if (sla.state === 'at_risk') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30">
        <Clock className="h-3 w-3" />
        {sla.label}
      </span>
    );
  }
  if (sla.state === 'met') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30">
        <CheckCircle2 className="h-3 w-3" />
        {sla.label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
      <Clock className="h-3 w-3 text-slate-400" />
      {sla.label}
    </span>
  );
}

export function DevAvatar({
  developer,
  size = 'sm',
}: {
  developer?: Developer | null;
  size?: 'xs' | 'sm' | 'md';
}) {
  const sizeClass =
    size === 'xs'
      ? 'h-5 w-5 text-[10px]'
      : size === 'md'
        ? 'h-8 w-8 text-xs'
        : 'h-6 w-6 text-[11px]';

  if (!developer) {
    return (
      <span
        className={`inline-flex ${sizeClass} shrink-0 items-center justify-center rounded-full border border-dashed border-slate-300 bg-slate-100 font-semibold text-slate-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400`}
        title="Unassigned"
      >
        ?
      </span>
    );
  }

  return (
    <span
      className={`inline-flex ${sizeClass} shrink-0 items-center justify-center rounded-full font-semibold text-white shadow-sm`}
      style={{ backgroundColor: developer.avatarColor }}
      title={`${developer.name} (${developer.role})`}
    >
      {developer.initials}
    </span>
  );
}
