import type { Bug, BugEnvironment, BugPriority, BugSeverity, BugStatus } from '../types/bug';

export const ALL_STATUSES: BugStatus[] = [
  'Open',
  'Triaged',
  'In Progress',
  'In Review',
  'Resolved',
  'Closed',
];

export const ALL_PRIORITIES: BugPriority[] = ['P0', 'P1', 'P2', 'P3'];

export const ALL_SEVERITIES: BugSeverity[] = ['Blocker', 'Critical', 'Major', 'Minor'];

export const ALL_ENVIRONMENTS: BugEnvironment[] = ['Production', 'Staging', 'QA', 'Development'];

export const PROJECTS = [
  'Core Platform',
  'Billing & Checkout',
  'Web Dashboard',
  'Mobile API',
];

export const MODULES = [
  'Auth & SSO',
  'Payments',
  'API Gateway',
  'Dashboard UI',
  'Search Engine',
  'Notifications',
];

export const PRIORITY_META: Record<
  BugPriority,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    dotColor: string;
    hex: string;
  }
> = {
  P0: {
    label: 'P0 · Critical',
    shortLabel: 'P0',
    badgeClass:
      'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-500/30',
    dotColor: 'bg-rose-600',
    hex: '#E11D48',
  },
  P1: {
    label: 'P1 · High',
    shortLabel: 'P1',
    badgeClass:
      'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30',
    dotColor: 'bg-amber-500',
    hex: '#D97706',
  },
  P2: {
    label: 'P2 · Medium',
    shortLabel: 'P2',
    badgeClass:
      'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-500/30',
    dotColor: 'bg-sky-500',
    hex: '#0284C7',
  },
  P3: {
    label: 'P3 · Low',
    shortLabel: 'P3',
    badgeClass:
      'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/40',
    dotColor: 'bg-slate-400',
    hex: '#64748B',
  },
};

export const SEVERITY_META: Record<
  BugSeverity,
  {
    badgeClass: string;
  }
> = {
  Blocker: {
    badgeClass:
      'bg-rose-100/80 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
  },
  Critical: {
    badgeClass:
      'bg-orange-100/80 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300',
  },
  Major: {
    badgeClass:
      'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  },
  Minor: {
    badgeClass:
      'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
};

export const STATUS_META: Record<
  BugStatus,
  {
    badgeClass: string;
    dotColor: string;
    barColor: string;
  }
> = {
  Open: {
    badgeClass:
      'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-500/30',
    dotColor: 'bg-rose-500',
    barColor: '#F43F5E',
  },
  Triaged: {
    badgeClass:
      'bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-600/20 dark:bg-violet-950/50 dark:text-violet-300 dark:ring-violet-500/30',
    dotColor: 'bg-violet-500',
    barColor: '#8B5CF6',
  },
  'In Progress': {
    badgeClass:
      'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-500/30',
    dotColor: 'bg-amber-500',
    barColor: '#F59E0B',
  },
  'In Review': {
    badgeClass:
      'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20 dark:bg-sky-950/50 dark:text-sky-300 dark:ring-sky-500/30',
    dotColor: 'bg-sky-500',
    barColor: '#0EA5E9',
  },
  Resolved: {
    badgeClass:
      'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-500/30',
    dotColor: 'bg-emerald-500',
    barColor: '#10B981',
  },
  Closed: {
    badgeClass:
      'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-600/40',
    dotColor: 'bg-slate-400',
    barColor: '#64748B',
  },
};

export function isBugOpen(status: BugStatus): boolean {
  return status !== 'Resolved' && status !== 'Closed';
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const absSec = Math.floor(Math.abs(diffMs) / 1000);
  if (absSec < 60) return 'just now';
  const mins = Math.floor(absSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function getSlaState(bug: Bug): {
  state: 'met' | 'breached' | 'at_risk' | 'on_track';
  label: string;
  hoursRemaining: number;
} {
  const dueMs = new Date(bug.slaDueAt).getTime();
  if (!isBugOpen(bug.status)) {
    const resolvedMs = bug.resolvedAt
      ? new Date(bug.resolvedAt).getTime()
      : new Date(bug.updatedAt).getTime();
    const diffHours = Number(((dueMs - resolvedMs) / 3600000).toFixed(1));
    if (resolvedMs <= dueMs) {
      return { state: 'met', label: 'SLA Met', hoursRemaining: diffHours };
    }
    return { state: 'breached', label: 'Resolved Late', hoursRemaining: diffHours };
  }

  const nowMs = Date.now();
  const remainingMs = dueMs - nowMs;
  const hoursRemaining = Number((remainingMs / 3600000).toFixed(1));

  if (remainingMs <= 0) {
    const overH = Math.abs(hoursRemaining);
    return {
      state: 'breached',
      label: overH < 1 ? 'SLA Breached' : `Breached ${overH}h`,
      hoursRemaining,
    };
  }

  const totalWindowMs = dueMs - new Date(bug.createdAt).getTime();
  if (remainingMs <= Math.max(3600 * 1000, totalWindowMs * 0.25)) {
    return {
      state: 'at_risk',
      label: hoursRemaining < 1 ? 'Due <1h' : `${hoursRemaining}h left`,
      hoursRemaining,
    };
  }

  return {
    state: 'on_track',
    label: hoursRemaining >= 24 ? `${Math.round(hoursRemaining / 24)}d left` : `${hoursRemaining}h left`,
    hoursRemaining,
  };
}

export function triggerJsonDownload(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
