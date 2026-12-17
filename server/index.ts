import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BugFilters, BulkUpdateInput, CreateBugInput, SlaPolicy, UpdateBugInput } from '../src/types/bug.js';
import { bugStore } from './store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '../dist');

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'bugpulse-api', timestamp: new Date().toISOString() });
});

// Developers & SLA policies
app.get('/api/developers', (_req, res) => {
  res.json({ developers: bugStore.getDevelopers() });
});

app.get('/api/sla-policies', (_req, res) => {
  res.json({ policies: bugStore.getSlaPolicies() });
});

app.put('/api/sla-policies', (req, res) => {
  const policies = req.body?.policies as SlaPolicy[] | undefined;
  if (!Array.isArray(policies)) {
    res.status(400).json({ error: 'Expected policies array' });
    return;
  }
  const updated = bugStore.updateSlaPolicies(policies);
  res.json({ policies: updated });
});

// Analytics
app.get('/api/analytics', (req, res) => {
  const rawRange = String(req.query.range ?? '30');
  const range: number | 'all' =
    rawRange === 'all' ? 'all' : [7, 30, 90].includes(Number(rawRange)) ? Number(rawRange) : 30;
  const project = typeof req.query.project === 'string' ? req.query.project : undefined;
  res.json(bugStore.getAnalytics(range, project));
});

// Specific bug routes MUST be registered before /api/bugs/:id
app.get('/api/bugs/export/csv', (req, res) => {
  const filters: BugFilters = {
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    priority: typeof req.query.priority === 'string' ? req.query.priority : undefined,
    severity: typeof req.query.severity === 'string' ? req.query.severity : undefined,
    assigneeId: typeof req.query.assigneeId === 'string' ? req.query.assigneeId : undefined,
    project: typeof req.query.project === 'string' ? req.query.project : undefined,
    module: typeof req.query.module === 'string' ? req.query.module : undefined,
    sla: (typeof req.query.sla === 'string' ? req.query.sla : undefined) as BugFilters['sla'],
    sort: (typeof req.query.sort === 'string' ? req.query.sort : undefined) as BugFilters['sort'],
  };
  const csv = bugStore.exportCsv(filters);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="bugpulse-issues.csv"');
  res.send(csv);
});

app.post('/api/bugs/bulk', (req, res) => {
  const body = req.body as BulkUpdateInput;
  if (!body || !Array.isArray(body.ids) || body.ids.length === 0) {
    res.status(400).json({ error: 'ids array is required' });
    return;
  }
  const updated = bugStore.bulkUpdateBugs(body);
  res.json({ updated, count: updated.length });
});

// Bug CRUD
app.get('/api/bugs', (req, res) => {
  const filters: BugFilters = {
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    priority: typeof req.query.priority === 'string' ? req.query.priority : undefined,
    severity: typeof req.query.severity === 'string' ? req.query.severity : undefined,
    assigneeId: typeof req.query.assigneeId === 'string' ? req.query.assigneeId : undefined,
    project: typeof req.query.project === 'string' ? req.query.project : undefined,
    module: typeof req.query.module === 'string' ? req.query.module : undefined,
    sla: (typeof req.query.sla === 'string' ? req.query.sla : undefined) as BugFilters['sla'],
    sort: (typeof req.query.sort === 'string' ? req.query.sort : undefined) as BugFilters['sort'],
  };
  res.json({ bugs: bugStore.listBugs(filters) });
});

app.post('/api/bugs', (req, res) => {
  const body = req.body as Partial<CreateBugInput>;
  if (!body.title?.trim() || !body.project || !body.module) {
    res.status(400).json({ error: 'title, project, and module are required' });
    return;
  }

  const created = bugStore.createBug({
    title: body.title,
    description: body.description ?? '',
    stepsToReproduce: body.stepsToReproduce,
    expectedBehavior: body.expectedBehavior,
    actualBehavior: body.actualBehavior,
    priority: body.priority ?? 'P2',
    severity: body.severity ?? 'Major',
    assigneeId: body.assigneeId ?? null,
    reporterId: body.reporterId ?? 'dev-1',
    project: body.project,
    module: body.module,
    environment: body.environment ?? 'Production',
    affectedVersion: body.affectedVersion,
    labels: body.labels,
    linkedPr: body.linkedPr,
  });

  res.status(201).json({ bug: created });
});

app.get('/api/bugs/:id', (req, res) => {
  const bug = bugStore.getBug(req.params.id);
  if (!bug) {
    res.status(404).json({ error: 'Bug not found' });
    return;
  }
  res.json({ bug });
});

app.patch('/api/bugs/:id', (req, res) => {
  const patch = req.body as UpdateBugInput;
  const updated = bugStore.updateBug(req.params.id, patch);
  if (!updated) {
    res.status(404).json({ error: 'Bug not found' });
    return;
  }
  res.json({ bug: updated });
});

app.delete('/api/bugs/:id', (req, res) => {
  const deleted = bugStore.deleteBug(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Bug not found' });
    return;
  }
  res.json({ deleted: true });
});

app.post('/api/bugs/:id/comments', (req, res) => {
  const authorId = String(req.body?.authorId ?? 'dev-1');
  const content = String(req.body?.content ?? '');
  if (!content.trim()) {
    res.status(400).json({ error: 'Comment content is required' });
    return;
  }
  const updated = bugStore.addComment(req.params.id, authorId, content);
  if (!updated) {
    res.status(404).json({ error: 'Bug not found' });
    return;
  }
  res.status(201).json({ bug: updated });
});

app.post('/api/reset', (_req, res) => {
  const db = bugStore.resetData();
  res.json({ reset: true, count: db.bugs.length });
});

// Unknown /api/* JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Serve built production SPA if present
if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  app.use(express.static(DIST_DIR));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`BugPulse API server listening on http://localhost:${PORT}`);
});
