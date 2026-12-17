import type {
  AnalyticsSummary,
  Bug,
  BugFilters,
  BulkUpdateInput,
  CreateBugInput,
  Developer,
  SlaPolicy,
  UpdateBugInput,
} from '../types/bug';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

function buildQuery(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '' && v !== 'all') {
      sp.set(k, v);
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export async function fetchDevelopers(): Promise<Developer[]> {
  const data = await request<{ developers: Developer[] }>('/api/developers');
  return data.developers;
}

export async function fetchSlaPolicies(): Promise<SlaPolicy[]> {
  const data = await request<{ policies: SlaPolicy[] }>('/api/sla-policies');
  return data.policies;
}

export async function saveSlaPolicies(policies: SlaPolicy[]): Promise<SlaPolicy[]> {
  const data = await request<{ policies: SlaPolicy[] }>('/api/sla-policies', {
    method: 'PUT',
    body: JSON.stringify({ policies }),
  });
  return data.policies;
}

export async function fetchBugs(filters: BugFilters = {}): Promise<Bug[]> {
  const qs = buildQuery({
    search: filters.search,
    status: filters.status,
    priority: filters.priority,
    severity: filters.severity,
    assigneeId: filters.assigneeId,
    project: filters.project,
    module: filters.module,
    sla: filters.sla,
    sort: filters.sort,
  });
  const data = await request<{ bugs: Bug[] }>(`/api/bugs${qs}`);
  return data.bugs;
}

export async function createBug(input: CreateBugInput): Promise<Bug> {
  const data = await request<{ bug: Bug }>('/api/bugs', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.bug;
}

export async function updateBug(id: string, patch: UpdateBugInput): Promise<Bug> {
  const data = await request<{ bug: Bug }>(`/api/bugs/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  return data.bug;
}

export async function bulkUpdateBugs(input: BulkUpdateInput): Promise<Bug[]> {
  const data = await request<{ updated: Bug[] }>('/api/bugs/bulk', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.updated;
}

export async function deleteBug(id: string): Promise<void> {
  await request<{ deleted: boolean }>(`/api/bugs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function addBugComment(id: string, authorId: string, content: string): Promise<Bug> {
  const data = await request<{ bug: Bug }>(`/api/bugs/${encodeURIComponent(id)}/comments`, {
    method: 'POST',
    body: JSON.stringify({ authorId, content }),
  });
  return data.bug;
}

export async function fetchAnalytics(
  range: 7 | 30 | 90 | 'all' = 30,
  project = 'all',
): Promise<AnalyticsSummary> {
  const sp = new URLSearchParams({ range: String(range) });
  if (project && project !== 'all') sp.set('project', project);
  return request<AnalyticsSummary>(`/api/analytics?${sp.toString()}`);
}

export async function resetDemoData(): Promise<void> {
  await request<{ reset: boolean }>('/api/reset', { method: 'POST' });
}

export function getCsvExportUrl(filters: BugFilters = {}): string {
  const qs = buildQuery({
    search: filters.search,
    status: filters.status,
    priority: filters.priority,
    severity: filters.severity,
    assigneeId: filters.assigneeId,
    project: filters.project,
    module: filters.module,
    sla: filters.sla,
    sort: filters.sort,
  });
  return `/api/bugs/export/csv${qs}`;
}
