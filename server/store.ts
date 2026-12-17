import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  ActivityEntry,
  AnalyticsSummary,
  Bug,
  BugFilters,
  BugPriority,
  BugSeverity,
  BugStatus,
  BulkUpdateInput,
  CreateBugInput,
  DatabaseSchema,
  Developer,
  SlaPolicy,
  UpdateBugInput,
} from '../src/types/bug.js';
import { createSeedDatabase } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

const PRIORITY_RANK: Record<BugPriority, number> = { P0: 0, P1: 1, P2: 2, P3: 3 };
const OPEN_STATUSES = new Set<BugStatus>(['Open', 'Triaged', 'In Progress', 'In Review']);
const CLOSED_STATUSES = new Set<BugStatus>(['Resolved', 'Closed']);

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function getSlaStatus(bug: Bug, nowMs = Date.now()): 'met' | 'breached' | 'at_risk' | 'on_track' {
  if (CLOSED_STATUSES.has(bug.status)) {
    const resolvedTime = bug.resolvedAt ? new Date(bug.resolvedAt).getTime() : new Date(bug.updatedAt).getTime();
    return resolvedTime <= new Date(bug.slaDueAt).getTime() ? 'met' : 'breached';
  }
  const dueMs = new Date(bug.slaDueAt).getTime();
  const remainingMs = dueMs - nowMs;
  if (remainingMs <= 0) return 'breached';
  const totalWindowMs = dueMs - new Date(bug.createdAt).getTime();
  if (remainingMs <= Math.max(60 * 60 * 1000, totalWindowMs * 0.25)) return 'at_risk';
  return 'on_track';
}

class BugStore {
  private db: DatabaseSchema;

  constructor() {
    this.db = this.load();
  }

  private load(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_PATH)) {
        const raw = fs.readFileSync(DB_PATH, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseSchema;
        if (parsed && Array.isArray(parsed.bugs) && Array.isArray(parsed.developers)) {
          return parsed;
        }
      }
    } catch {
      // Fall through to seed
    }
    const seeded = createSeedDatabase();
    this.db = seeded;
    this.save();
    return seeded;
  }

  private save(): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const payload = JSON.stringify(this.db, null, 2);
    const tmpPath = `${DB_PATH}.tmp`;
    try {
      fs.writeFileSync(tmpPath, payload, 'utf-8');
      fs.renameSync(tmpPath, DB_PATH);
    } catch {
      fs.writeFileSync(DB_PATH, payload, 'utf-8');
    }
  }

  private getDeveloperName(id: string | null): string {
    if (!id) return 'Unassigned';
    return this.db.developers.find((d) => d.id === id)?.name ?? id;
  }

  private getResolutionHours(priority: BugPriority): number {
    return this.db.slaPolicies.find((p) => p.priority === priority)?.resolutionHours ?? 72;
  }

  getDevelopers(): Developer[] {
    return this.db.developers;
  }

  getSlaPolicies(): SlaPolicy[] {
    return this.db.slaPolicies;
  }

  updateSlaPolicies(policies: SlaPolicy[]): SlaPolicy[] {
    const validMap = new Map(policies.map((p) => [p.priority, p]));
    this.db.slaPolicies = this.db.slaPolicies.map((existing) => {
      const incoming = validMap.get(existing.priority);
      if (!incoming) return existing;
      return {
        ...existing,
        responseHours: Math.max(1, Number(incoming.responseHours) || existing.responseHours),
        resolutionHours: Math.max(1, Number(incoming.resolutionHours) || existing.resolutionHours),
      };
    });

    // Recalculate SLA due dates for currently open bugs
    for (const bug of this.db.bugs) {
      if (OPEN_STATUSES.has(bug.status)) {
        const hours = this.getResolutionHours(bug.priority);
        bug.slaDueAt = new Date(new Date(bug.createdAt).getTime() + hours * 3600 * 1000).toISOString();
      }
    }
    this.save();
    return this.db.slaPolicies;
  }

  listBugs(filters: BugFilters = {}): Bug[] {
    let items = [...this.db.bugs];
    const search = filters.search?.trim().toLowerCase();

    if (search) {
      items = items.filter((b) => {
        const haystack = [
          b.key,
          b.title,
          b.description,
          b.project,
          b.module,
          b.affectedVersion,
          ...b.labels,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(search);
      });
    }

    if (filters.status && filters.status !== 'all') {
      items = items.filter((b) => b.status === filters.status);
    }

    if (filters.priority && filters.priority !== 'all') {
      items = items.filter((b) => b.priority === filters.priority);
    }

    if (filters.severity && filters.severity !== 'all') {
      items = items.filter((b) => b.severity === filters.severity);
    }

    if (filters.assigneeId && filters.assigneeId !== 'all') {
      if (filters.assigneeId === 'unassigned') {
        items = items.filter((b) => b.assigneeId === null);
      } else {
        items = items.filter((b) => b.assigneeId === filters.assigneeId);
      }
    }

    if (filters.project && filters.project !== 'all') {
      items = items.filter((b) => b.project === filters.project);
    }

    if (filters.module && filters.module !== 'all') {
      items = items.filter((b) => b.module === filters.module);
    }

    if (filters.sla) {
      const nowMs = Date.now();
      items = items.filter((b) => getSlaStatus(b, nowMs) === filters.sla);
    }

    const sort = filters.sort ?? 'priority';
    items.sort((a, b) => {
      if (sort === 'priority') {
        const aClosed = CLOSED_STATUSES.has(a.status) ? 1 : 0;
        const bClosed = CLOSED_STATUSES.has(b.status) ? 1 : 0;
        if (aClosed !== bClosed) return aClosed - bClosed;
        const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        if (pDiff !== 0) return pDiff;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      if (sort === 'slaDueAt') {
        return new Date(a.slaDueAt).getTime() - new Date(b.slaDueAt).getTime();
      }
      if (sort === 'createdAt') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    return items;
  }

  getBug(idOrKey: string): Bug | undefined {
    return this.db.bugs.find(
      (b) => b.id === idOrKey || b.key.toLowerCase() === idOrKey.toLowerCase(),
    );
  }

  createBug(input: CreateBugInput): Bug {
    const nowIso = new Date().toISOString();
    const num = this.db.nextBugNumber++;
    const resolutionHours = this.getResolutionHours(input.priority);
    const slaDueAt = new Date(Date.now() + resolutionHours * 3600 * 1000).toISOString();
    const assigneeId = input.assigneeId || null;

    const activity: ActivityEntry[] = [
      {
        id: uid('act'),
        actorId: input.reporterId,
        action: 'reported issue',
        toValue: input.priority,
        createdAt: nowIso,
      },
    ];

    if (assigneeId) {
      activity.push({
        id: uid('act'),
        actorId: input.reporterId,
        action: 'assigned issue',
        field: 'assignee',
        fromValue: 'Unassigned',
        toValue: this.getDeveloperName(assigneeId),
        createdAt: nowIso,
      });
    }

    const bug: Bug = {
      id: `bug-${num}`,
      key: `BUG-${num}`,
      title: input.title.trim(),
      description: input.description.trim(),
      stepsToReproduce: (input.stepsToReproduce ?? '').trim(),
      expectedBehavior: (input.expectedBehavior ?? '').trim(),
      actualBehavior: (input.actualBehavior ?? '').trim(),
      status: assigneeId ? 'Triaged' : 'Open',
      priority: input.priority,
      severity: input.severity,
      assigneeId,
      reporterId: input.reporterId,
      project: input.project,
      module: input.module,
      environment: input.environment,
      affectedVersion: (input.affectedVersion ?? 'v4.12.2').trim() || 'v4.12.2',
      labels: (input.labels ?? []).map((l) => l.trim()).filter(Boolean),
      slaDueAt,
      createdAt: nowIso,
      updatedAt: nowIso,
      resolvedAt: null,
      reopenedCount: 0,
      linkedPr: input.linkedPr?.trim() || undefined,
      comments: [],
      activity,
    };

    this.db.bugs.unshift(bug);
    this.save();
    return bug;
  }

  updateBug(idOrKey: string, patch: UpdateBugInput): Bug | undefined {
    const bug = this.getBug(idOrKey);
    if (!bug) return undefined;

    const nowIso = new Date().toISOString();
    const actorId = patch.actorId ?? bug.assigneeId ?? bug.reporterId;

    if (patch.status !== undefined && patch.status !== bug.status) {
      const prevStatus = bug.status;
      const nextStatus = patch.status;
      const wasClosed = CLOSED_STATUSES.has(prevStatus);
      const willClose = CLOSED_STATUSES.has(nextStatus);

      if (!wasClosed && willClose) {
        bug.resolvedAt = nowIso;
      } else if (wasClosed && !willClose) {
        bug.resolvedAt = null;
        bug.reopenedCount += 1;
      }

      bug.status = nextStatus;
      bug.activity.push({
        id: uid('act'),
        actorId,
        action: wasClosed && !willClose ? 'reopened issue' : 'changed status',
        field: 'status',
        fromValue: prevStatus,
        toValue: nextStatus,
        createdAt: nowIso,
      });
    }

    if (patch.priority !== undefined && patch.priority !== bug.priority) {
      const prevPriority = bug.priority;
      bug.priority = patch.priority;
      if (OPEN_STATUSES.has(bug.status)) {
        const hours = this.getResolutionHours(patch.priority);
        bug.slaDueAt = new Date(new Date(bug.createdAt).getTime() + hours * 3600 * 1000).toISOString();
      }
      bug.activity.push({
        id: uid('act'),
        actorId,
        action: 'updated priority',
        field: 'priority',
        fromValue: prevPriority,
        toValue: patch.priority,
        createdAt: nowIso,
      });
    }

    if (patch.severity !== undefined && patch.severity !== bug.severity) {
      const prevSeverity = bug.severity;
      bug.severity = patch.severity;
      bug.activity.push({
        id: uid('act'),
        actorId,
        action: 'updated severity',
        field: 'severity',
        fromValue: prevSeverity,
        toValue: patch.severity,
        createdAt: nowIso,
      });
    }

    if (patch.assigneeId !== undefined && patch.assigneeId !== bug.assigneeId) {
      const prevName = this.getDeveloperName(bug.assigneeId);
      const nextName = this.getDeveloperName(patch.assigneeId);
      bug.assigneeId = patch.assigneeId;
      bug.activity.push({
        id: uid('act'),
        actorId,
        action: patch.assigneeId ? 'assigned issue' : 'unassigned issue',
        field: 'assignee',
        fromValue: prevName,
        toValue: nextName,
        createdAt: nowIso,
      });
    }

    if (patch.title !== undefined && patch.title.trim() && patch.title.trim() !== bug.title) {
      bug.title = patch.title.trim();
      bug.activity.push({
        id: uid('act'),
        actorId,
        action: 'edited title',
        createdAt: nowIso,
      });
    }

    if (patch.description !== undefined) bug.description = patch.description;
    if (patch.stepsToReproduce !== undefined) bug.stepsToReproduce = patch.stepsToReproduce;
    if (patch.expectedBehavior !== undefined) bug.expectedBehavior = patch.expectedBehavior;
    if (patch.actualBehavior !== undefined) bug.actualBehavior = patch.actualBehavior;
    if (patch.project !== undefined) bug.project = patch.project;
    if (patch.module !== undefined) bug.module = patch.module;
    if (patch.environment !== undefined) bug.environment = patch.environment;
    if (patch.affectedVersion !== undefined) bug.affectedVersion = patch.affectedVersion;
    if (patch.labels !== undefined) {
      bug.labels = patch.labels.map((l) => l.trim()).filter(Boolean);
    }
    if (patch.linkedPr !== undefined) {
      const nextPr = patch.linkedPr.trim() || undefined;
      if (nextPr !== bug.linkedPr) {
        bug.linkedPr = nextPr;
        if (nextPr) {
          bug.activity.push({
            id: uid('act'),
            actorId,
            action: 'linked pull request',
            toValue: nextPr,
            createdAt: nowIso,
          });
        }
      }
    }

    bug.updatedAt = nowIso;
    this.save();
    return bug;
  }

  bulkUpdateBugs(input: BulkUpdateInput): Bug[] {
    const updated: Bug[] = [];
    for (const id of input.ids) {
      const patch: UpdateBugInput = { actorId: input.actorId };
      if (input.status !== undefined) patch.status = input.status;
      if (input.priority !== undefined) patch.priority = input.priority;
      if (input.assigneeId !== undefined) patch.assigneeId = input.assigneeId;
      const res = this.updateBug(id, patch);
      if (res) updated.push(res);
    }
    return updated;
  }

  deleteBug(idOrKey: string): boolean {
    const idx = this.db.bugs.findIndex(
      (b) => b.id === idOrKey || b.key.toLowerCase() === idOrKey.toLowerCase(),
    );
    if (idx === -1) return false;
    this.db.bugs.splice(idx, 1);
    this.save();
    return true;
  }

  addComment(idOrKey: string, authorId: string, content: string): Bug | undefined {
    const bug = this.getBug(idOrKey);
    if (!bug) return undefined;
    const nowIso = new Date().toISOString();
    const trimmed = content.trim();
    if (!trimmed) return bug;

    bug.comments.push({
      id: uid('cmt'),
      authorId,
      content: trimmed,
      createdAt: nowIso,
    });
    bug.activity.push({
      id: uid('act'),
      actorId: authorId,
      action: 'commented',
      createdAt: nowIso,
    });
    bug.updatedAt = nowIso;
    this.save();
    return bug;
  }

  exportCsv(filters: BugFilters = {}): string {
    const bugs = this.listBugs(filters);
    const headers = [
      'Key',
      'Title',
      'Status',
      'Priority',
      'Severity',
      'Assignee',
      'Reporter',
      'Project',
      'Module',
      'Environment',
      'Version',
      'SLA Due',
      'SLA State',
      'Created At',
      'Updated At',
      'Resolved At',
    ];

    const escapeCell = (value: string): string => {
      if (/[",\n\r]/.test(value)) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    };

    const nowMs = Date.now();
    const rows = bugs.map((b) =>
      [
        b.key,
        b.title,
        b.status,
        b.priority,
        b.severity,
        this.getDeveloperName(b.assigneeId),
        this.getDeveloperName(b.reporterId),
        b.project,
        b.module,
        b.environment,
        b.affectedVersion,
        b.slaDueAt,
        getSlaStatus(b, nowMs),
        b.createdAt,
        b.updatedAt,
        b.resolvedAt ?? '',
      ]
        .map(escapeCell)
        .join(','),
    );

    return [headers.join(','), ...rows].join('\r\n');
  }

  getAnalytics(range: number | 'all' = 30, project?: string): AnalyticsSummary {
    const nowMs = Date.now();
    const allProjects = Array.from(new Set(this.db.bugs.map((b) => b.project))).sort();
    const bugs =
      project && project !== 'all'
        ? this.db.bugs.filter((b) => b.project === project)
        : this.db.bugs;

    const rangeDays = range === 'all' ? 90 : range;
    const cutoffMs = range === 'all' ? 0 : nowMs - rangeDays * 24 * 3600 * 1000;

    const openBugsList = bugs.filter((b) => OPEN_STATUSES.has(b.status));
    const resolvedBugs = bugs.filter((b) => b.resolvedAt !== null);
    const resolvedInRange = resolvedBugs.filter(
      (b) => b.resolvedAt && new Date(b.resolvedAt).getTime() >= cutoffMs,
    );

    const resolutionDurationsHours = resolvedBugs.map((b) => {
      const end = new Date(b.resolvedAt!).getTime();
      const start = new Date(b.createdAt).getTime();
      return Math.max(0.2, (end - start) / (3600 * 1000));
    });
    const avgResolutionHours =
      resolutionDurationsHours.length > 0
        ? Number(
            (
              resolutionDurationsHours.reduce((sum, h) => sum + h, 0) /
              resolutionDurationsHours.length
            ).toFixed(1),
          )
        : 0;

    const slaEvaluated = bugs;
    const slaBreachedCount = slaEvaluated.filter((b) => getSlaStatus(b, nowMs) === 'breached').length;
    const slaCompliantCount = slaEvaluated.length - slaBreachedCount;
    const slaComplianceRate =
      slaEvaluated.length > 0
        ? Math.round((slaCompliantCount / slaEvaluated.length) * 100)
        : 100;

    const reopenedBugs = bugs.filter((b) => b.reopenedCount > 0).length;
    const reopenRate = bugs.length > 0 ? Math.round((reopenedBugs / bugs.length) * 100) : 0;

    // Build trend buckets (daily for <= 30d, 6-day/weekly-like buckets for 90d/all)
    const bucketSizeDays = rangeDays <= 30 ? 1 : 6;
    const totalBuckets = Math.ceil(rangeDays / bucketSizeDays);
    const trend: AnalyticsSummary['trend'] = [];

    for (let i = totalBuckets - 1; i >= 0; i--) {
      const bucketEnd = nowMs - i * bucketSizeDays * 24 * 3600 * 1000;
      const bucketStart = bucketEnd - bucketSizeDays * 24 * 3600 * 1000;
      const d = new Date(bucketEnd);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const date = d.toISOString().slice(0, 10);

      const opened = bugs.filter((b) => {
        const t = new Date(b.createdAt).getTime();
        return t > bucketStart && t <= bucketEnd;
      }).length;

      const resolved = bugs.filter((b) => {
        if (!b.resolvedAt) return false;
        const t = new Date(b.resolvedAt).getTime();
        return t > bucketStart && t <= bucketEnd;
      }).length;

      trend.push({ date, label, opened, resolved });
    }

    const priorities: BugPriority[] = ['P0', 'P1', 'P2', 'P3'];
    const byPriority = priorities.map((priority) => {
      const matching = bugs.filter((b) => b.priority === priority);
      return {
        priority,
        count: matching.length,
        open: matching.filter((b) => OPEN_STATUSES.has(b.status)).length,
        breached: matching.filter((b) => getSlaStatus(b, nowMs) === 'breached').length,
      };
    });

    const severities: BugSeverity[] = ['Blocker', 'Critical', 'Major', 'Minor'];
    const bySeverity = severities.map((severity) => ({
      severity,
      count: bugs.filter((b) => b.severity === severity).length,
    }));

    const statuses: BugStatus[] = ['Open', 'Triaged', 'In Progress', 'In Review', 'Resolved', 'Closed'];
    const byStatus = statuses.map((status) => ({
      status,
      count: bugs.filter((b) => b.status === status).length,
    }));

    const moduleNames = Array.from(new Set(bugs.map((b) => b.module))).sort();
    const byModule = moduleNames
      .map((module) => {
        const matching = bugs.filter((b) => b.module === module);
        return {
          module,
          total: matching.length,
          open: matching.filter((b) => OPEN_STATUSES.has(b.status)).length,
          critical: matching.filter(
            (b) => OPEN_STATUSES.has(b.status) && (b.priority === 'P0' || b.priority === 'P1'),
          ).length,
        };
      })
      .sort((a, b) => b.total - a.total);

    const byDeveloper = this.db.developers.map((dev) => {
      const devBugs = bugs.filter((b) => b.assigneeId === dev.id);
      const devOpen = devBugs.filter((b) => OPEN_STATUSES.has(b.status));
      const devResolved = devBugs.filter((b) => b.resolvedAt !== null);
      const devSlaOk = devBugs.filter((b) => getSlaStatus(b, nowMs) !== 'breached').length;
      const devAvgHours =
        devResolved.length > 0
          ? Number(
              (
                devResolved.reduce((sum, b) => {
                  return (
                    sum +
                    Math.max(
                      0.2,
                      (new Date(b.resolvedAt!).getTime() - new Date(b.createdAt).getTime()) /
                        (3600 * 1000),
                    )
                  );
                }, 0) / devResolved.length
              ).toFixed(1),
            )
          : 0;

      return {
        developerId: dev.id,
        name: dev.name,
        role: dev.role,
        initials: dev.initials,
        avatarColor: dev.avatarColor,
        capacity: dev.capacity,
        assignedOpen: devOpen.length,
        criticalOpen: devOpen.filter((b) => b.priority === 'P0' || b.priority === 'P1').length,
        resolvedCount: devResolved.length,
        avgResolutionHours: devAvgHours,
        slaComplianceRate:
          devBugs.length > 0 ? Math.round((devSlaOk / devBugs.length) * 100) : 100,
      };
    });

    return {
      kpis: {
        totalBugs: bugs.length,
        openBugs: openBugsList.length,
        criticalOpen: openBugsList.filter((b) => b.priority === 'P0' || b.priority === 'P1').length,
        resolvedInRange: resolvedInRange.length,
        avgResolutionHours,
        slaComplianceRate,
        slaBreachedCount,
        reopenRate,
        unassignedCount: openBugsList.filter((b) => b.assigneeId === null).length,
      },
      trend,
      byPriority,
      bySeverity,
      byStatus,
      byModule,
      byDeveloper,
      projects: allProjects,
    };
  }

  resetData(): DatabaseSchema {
    this.db = createSeedDatabase();
    this.save();
    return this.db;
  }
}

export const bugStore = new BugStore();
