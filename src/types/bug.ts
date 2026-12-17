export type BugPriority = 'P0' | 'P1' | 'P2' | 'P3';

export type BugSeverity = 'Blocker' | 'Critical' | 'Major' | 'Minor';

export type BugStatus =
  | 'Open'
  | 'Triaged'
  | 'In Progress'
  | 'In Review'
  | 'Resolved'
  | 'Closed';

export type BugEnvironment = 'Production' | 'Staging' | 'QA' | 'Development';

export interface Developer {
  id: string;
  name: string;
  role: string;
  email: string;
  initials: string;
  avatarColor: string;
  capacity: number;
  specialties: string[];
}

export interface BugComment {
  id: string;
  authorId: string;
  content: string;
  createdAt: string;
}

export interface ActivityEntry {
  id: string;
  actorId: string;
  action: string;
  field?: string;
  fromValue?: string;
  toValue?: string;
  createdAt: string;
}

export interface Bug {
  id: string;
  key: string;
  title: string;
  description: string;
  stepsToReproduce: string;
  expectedBehavior: string;
  actualBehavior: string;
  status: BugStatus;
  priority: BugPriority;
  severity: BugSeverity;
  assigneeId: string | null;
  reporterId: string;
  project: string;
  module: string;
  environment: BugEnvironment;
  affectedVersion: string;
  labels: string[];
  slaDueAt: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  reopenedCount: number;
  linkedPr?: string;
  comments: BugComment[];
  activity: ActivityEntry[];
}

export interface SlaPolicy {
  priority: BugPriority;
  label: string;
  responseHours: number;
  resolutionHours: number;
  description: string;
}

export interface CreateBugInput {
  title: string;
  description: string;
  stepsToReproduce?: string;
  expectedBehavior?: string;
  actualBehavior?: string;
  priority: BugPriority;
  severity: BugSeverity;
  assigneeId?: string | null;
  reporterId: string;
  project: string;
  module: string;
  environment: BugEnvironment;
  affectedVersion?: string;
  labels?: string[];
  linkedPr?: string;
}

export interface UpdateBugInput {
  title?: string;
  description?: string;
  stepsToReproduce?: string;
  expectedBehavior?: string;
  actualBehavior?: string;
  status?: BugStatus;
  priority?: BugPriority;
  severity?: BugSeverity;
  assigneeId?: string | null;
  project?: string;
  module?: string;
  environment?: BugEnvironment;
  affectedVersion?: string;
  labels?: string[];
  linkedPr?: string;
  actorId?: string;
}

export interface BulkUpdateInput {
  ids: string[];
  status?: BugStatus;
  priority?: BugPriority;
  assigneeId?: string | null;
  actorId?: string;
}

export interface BugFilters {
  search?: string;
  status?: string;
  priority?: string;
  severity?: string;
  assigneeId?: string;
  project?: string;
  module?: string;
  sla?: 'breached' | 'at_risk' | 'on_track' | '';
  sort?: 'priority' | 'updatedAt' | 'createdAt' | 'slaDueAt';
}

export interface AnalyticsSummary {
  kpis: {
    totalBugs: number;
    openBugs: number;
    criticalOpen: number;
    resolvedInRange: number;
    avgResolutionHours: number;
    slaComplianceRate: number;
    slaBreachedCount: number;
    reopenRate: number;
    unassignedCount: number;
  };
  trend: Array<{
    date: string;
    label: string;
    opened: number;
    resolved: number;
  }>;
  byPriority: Array<{
    priority: BugPriority;
    count: number;
    open: number;
    breached: number;
  }>;
  bySeverity: Array<{
    severity: BugSeverity;
    count: number;
  }>;
  byStatus: Array<{
    status: BugStatus;
    count: number;
  }>;
  byModule: Array<{
    module: string;
    total: number;
    open: number;
    critical: number;
  }>;
  byDeveloper: Array<{
    developerId: string;
    name: string;
    role: string;
    initials: string;
    avatarColor: string;
    capacity: number;
    assignedOpen: number;
    criticalOpen: number;
    resolvedCount: number;
    avgResolutionHours: number;
    slaComplianceRate: number;
  }>;
  projects: string[];
}

export interface DatabaseSchema {
  developers: Developer[];
  slaPolicies: SlaPolicy[];
  bugs: Bug[];
  nextBugNumber: number;
}
