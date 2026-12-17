import type {
  ActivityEntry,
  Bug,
  BugComment,
  BugPriority,
  DatabaseSchema,
  Developer,
  SlaPolicy,
} from '../src/types/bug.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function hoursAgo(now: number, hours: number): string {
  return new Date(now - hours * HOUR_MS).toISOString();
}

function hoursFrom(iso: string, hours: number): string {
  return new Date(new Date(iso).getTime() + hours * HOUR_MS).toISOString();
}

export function createSeedDatabase(): DatabaseSchema {
  const now = Date.now();

  const developers: Developer[] = [
    {
      id: 'dev-1',
      name: 'Maya Chen',
      role: 'Principal Backend Engineer',
      email: 'maya.chen@bugpulse.dev',
      initials: 'MC',
      avatarColor: '#4F46E5',
      capacity: 6,
      specialties: ['Auth & SSO', 'API Gateway', 'Distributed Systems'],
    },
    {
      id: 'dev-2',
      name: 'Arjun Patel',
      role: 'Staff Frontend Engineer',
      email: 'arjun.patel@bugpulse.dev',
      initials: 'AP',
      avatarColor: '#0EA5E9',
      capacity: 6,
      specialties: ['Dashboard UI', 'Design System', 'State Management'],
    },
    {
      id: 'dev-3',
      name: 'Elena Rostova',
      role: 'Engineering Lead',
      email: 'elena.rostova@bugpulse.dev',
      initials: 'ER',
      avatarColor: '#8B5CF6',
      capacity: 5,
      specialties: ['Payments', 'Architecture', 'Triage'],
    },
    {
      id: 'dev-4',
      name: 'Marcus Vance',
      role: 'Platform & DevOps Engineer',
      email: 'marcus.vance@bugpulse.dev',
      initials: 'MV',
      avatarColor: '#10B981',
      capacity: 5,
      specialties: ['Notifications', 'Search Engine', 'Infrastructure'],
    },
    {
      id: 'dev-5',
      name: 'Priya Nair',
      role: 'QA Automation Lead',
      email: 'priya.nair@bugpulse.dev',
      initials: 'PN',
      avatarColor: '#F59E0B',
      capacity: 5,
      specialties: ['Regression Suites', 'Payments', 'Dashboard UI'],
    },
    {
      id: 'dev-6',
      name: 'Lucas Kim',
      role: 'Security & API Engineer',
      email: 'lucas.kim@bugpulse.dev',
      initials: 'LK',
      avatarColor: '#EC4899',
      capacity: 5,
      specialties: ['Auth & SSO', 'API Gateway', 'Rate Limiting'],
    },
  ];

  const slaPolicies: SlaPolicy[] = [
    {
      priority: 'P0',
      label: 'Critical / Blocker',
      responseHours: 1,
      resolutionHours: 4,
      description: 'Production outage, data loss, or security vulnerability requiring immediate mitigation.',
    },
    {
      priority: 'P1',
      label: 'High',
      responseHours: 4,
      resolutionHours: 24,
      description: 'Severe functional degradation impacting key customer workflows with no clean workaround.',
    },
    {
      priority: 'P2',
      label: 'Medium',
      responseHours: 12,
      resolutionHours: 72,
      description: 'Partial feature failure or reproducible defect with an acceptable temporary workaround.',
    },
    {
      priority: 'P3',
      label: 'Low',
      responseHours: 24,
      resolutionHours: 168,
      description: 'Minor visual inconsistency, copy typo, or edge-case polish item.',
    },
  ];

  const slaHoursMap: Record<BugPriority, number> = {
    P0: 4,
    P1: 24,
    P2: 72,
    P3: 168,
  };

  interface SeedBugSpec {
    num: number;
    title: string;
    description: string;
    stepsToReproduce: string;
    expectedBehavior: string;
    actualBehavior: string;
    status: Bug['status'];
    priority: BugPriority;
    severity: Bug['severity'];
    assigneeId: string | null;
    reporterId: string;
    project: string;
    module: string;
    environment: Bug['environment'];
    affectedVersion: string;
    labels: string[];
    createdHoursAgo: number;
    updatedHoursAgo: number;
    resolvedHoursAgo?: number;
    reopenedCount?: number;
    linkedPr?: string;
    comments?: Array<{ authorId: string; content: string; hoursAgo: number }>;
    extraActivity?: Array<{
      actorId: string;
      action: string;
      field?: string;
      fromValue?: string;
      toValue?: string;
      hoursAgo: number;
    }>;
  }

  const specs: SeedBugSpec[] = [
    {
      num: 101,
      title: 'SAML SSO callback throws 500 when IdP omits optional department attribute',
      description:
        'Enterprise tenants using Okta SAML assertions without a custom `department` claim fail during ACS callback parsing, locking users out of workspace sign-in.',
      stepsToReproduce:
        '1. Configure an Okta SAML app without the `department` attribute.\n2. Initiate SP-initiated login from /login/sso.\n3. Observe POST /api/auth/saml/callback response.',
      expectedBehavior: 'User authenticates normally with department defaulting to null.',
      actualBehavior: 'Server throws TypeError reading `.trim()` on undefined and returns HTTP 500.',
      status: 'In Progress',
      priority: 'P0',
      severity: 'Blocker',
      assigneeId: 'dev-1',
      reporterId: 'dev-5',
      project: 'Core Platform',
      module: 'Auth & SSO',
      environment: 'Production',
      affectedVersion: 'v4.12.2',
      labels: ['sso', 'enterprise', 'regression'],
      createdHoursAgo: 6.5, // Breached 4h SLA
      updatedHoursAgo: 0.4,
      linkedPr: 'PR #1842',
      comments: [
        {
          authorId: 'dev-5',
          content: 'Reproduced across two enterprise sandbox tenants (Acme Corp & Northwind).',
          hoursAgo: 5.8,
        },
        {
          authorId: 'dev-1',
          content: 'Root cause isolated in `samlMapper.ts`. Adding defensive optional chaining + unit coverage in PR #1842.',
          hoursAgo: 0.8,
        },
      ],
      extraActivity: [
        { actorId: 'dev-3', action: 'assigned issue', field: 'assignee', fromValue: 'Unassigned', toValue: 'Maya Chen', hoursAgo: 6.0 },
        { actorId: 'dev-1', action: 'changed status', field: 'status', fromValue: 'Open', toValue: 'In Progress', hoursAgo: 4.5 },
      ],
    },
    {
      num: 102,
      title: 'Stripe webhook idempotency race creates duplicate invoice ledger entries',
      description:
        'Under concurrent `invoice.payment_succeeded` webhook retries, two worker pods process the same event ID before the Redis lock is committed.',
      stepsToReproduce:
        '1. Replay identical `invoice.payment_succeeded` payload twice within 40ms.\n2. Query `billing_ledger` for the target subscription.',
      expectedBehavior: 'Second delivery is deduplicated with HTTP 200 and a single ledger row.',
      actualBehavior: 'Two credit rows are inserted and two receipt emails are dispatched.',
      status: 'In Review',
      priority: 'P0',
      severity: 'Critical',
      assigneeId: 'dev-3',
      reporterId: 'dev-6',
      project: 'Billing & Checkout',
      module: 'Payments',
      environment: 'Production',
      affectedVersion: 'v4.12.0',
      labels: ['billing', 'concurrency', 'redis'],
      createdHoursAgo: 3.1, // At risk (<1h remaining on 4h P0 SLA)
      updatedHoursAgo: 0.25,
      linkedPr: 'PR #1845',
      comments: [
        {
          authorId: 'dev-3',
          content: 'Switched to Postgres unique constraint upsert on `(provider, event_id)` + Redis fast path. Ready for review.',
          hoursAgo: 0.3,
        },
      ],
      extraActivity: [
        { actorId: 'dev-3', action: 'changed status', field: 'status', fromValue: 'In Progress', toValue: 'In Review', hoursAgo: 0.3 },
      ],
    },
    {
      num: 103,
      title: 'API Gateway rate limiter leaks memory on unauthenticated burst traffic',
      description:
        'Sliding-window token bucket map retains expired IP keys when Redis fallback mode activates during failover.',
      stepsToReproduce:
        '1. Trigger Redis fallback flag in staging.\n2. Send 15k requests across randomized source IPs.\n3. Inspect heap snapshot after 20 minutes.',
      expectedBehavior: 'Expired buckets are evicted every 60 seconds by TTL sweeper.',
      actualBehavior: 'In-memory `Map` grows monotonically until pod OOMKill at 2Gi.',
      status: 'Triaged',
      priority: 'P1',
      severity: 'Critical',
      assigneeId: 'dev-6',
      reporterId: 'dev-4',
      project: 'Core Platform',
      module: 'API Gateway',
      environment: 'Staging',
      affectedVersion: 'v4.12.1',
      labels: ['memory-leak', 'rate-limit', 'reliability'],
      createdHoursAgo: 18,
      updatedHoursAgo: 3,
      comments: [
        {
          authorId: 'dev-4',
          content: 'Attached heap diff from staging gateway pod-3 showing 1.4M retained IPBucket objects.',
          hoursAgo: 12,
        },
      ],
      extraActivity: [
        { actorId: 'dev-3', action: 'changed status', field: 'status', fromValue: 'Open', toValue: 'Triaged', hoursAgo: 15 },
      ],
    },
    {
      num: 104,
      title: 'Analytics CSV export omits Unicode quotes and breaks row alignment in Excel',
      description:
        'Bug titles containing commas or double quotes are not wrapped and escaped according to RFC 4180 when exporting filtered views.',
      stepsToReproduce:
        '1. Create a bug whose title contains `", verify"`. \n2. Click Export CSV in Issue Tracker.\n3. Open file in Microsoft Excel.',
      expectedBehavior: 'Fields with commas/quotes are RFC 4180 escaped and render in a single column.',
      actualBehavior: 'Columns shift rightward on affected rows.',
      status: 'Open',
      priority: 'P2',
      severity: 'Major',
      assigneeId: null,
      reporterId: 'dev-5',
      project: 'Web Dashboard',
      module: 'Dashboard UI',
      environment: 'QA',
      affectedVersion: 'v4.12.2',
      labels: ['export', 'csv', 'triage-needed'],
      createdHoursAgo: 9,
      updatedHoursAgo: 9,
      comments: [],
    },
    {
      num: 105,
      title: 'Mobile push notification digest sends stale unread counts after mark-all-read',
      description:
        'iOS and Android badge counts remain elevated because the unread counter cache is invalidated asynchronously after a 5-minute batch delay.',
      stepsToReproduce:
        '1. Accumulate 4 unread mentions.\n2. Tap "Mark all as read" in Mobile App.\n3. Receive next push notification.',
      expectedBehavior: 'Badge count resets to 1.',
      actualBehavior: 'Badge count shows 5 until cache TTL expires.',
      status: 'Open',
      priority: 'P1',
      severity: 'Major',
      assigneeId: null,
      reporterId: 'dev-2',
      project: 'Mobile API',
      module: 'Notifications',
      environment: 'Production',
      affectedVersion: 'v4.11.9',
      labels: ['mobile', 'notifications', 'cache'],
      createdHoursAgo: 26, // Breached 24h P1 SLA
      updatedHoursAgo: 14,
      comments: [
        {
          authorId: 'dev-4',
          content: 'Needs owner from Messaging/Notifications squad during morning triage.',
          hoursAgo: 14,
        },
      ],
    },
    {
      num: 106,
      title: 'Kanban column horizontal scroll hides sticky column headers on 1280px viewports',
      description:
        'When viewing all 6 workflow columns on a 13-inch laptop, horizontal scrolling pushes the top filter controls off-screen alongside the board.',
      stepsToReproduce:
        '1. Open Status Board at 1280x800 viewport.\n2. Scroll horizontally to Resolved/Closed columns.',
      expectedBehavior: 'Only the Kanban lane container scrolls horizontally while page header stays pinned.',
      actualBehavior: 'Entire main pane expands horizontally.',
      status: 'In Progress',
      priority: 'P2',
      severity: 'Major',
      assigneeId: 'dev-2',
      reporterId: 'dev-5',
      project: 'Web Dashboard',
      module: 'Dashboard UI',
      environment: 'QA',
      affectedVersion: 'v4.12.2',
      labels: ['ui', 'layout', 'responsive'],
      createdHoursAgo: 28,
      updatedHoursAgo: 2,
      linkedPr: 'PR #1840',
      comments: [
        {
          authorId: 'dev-2',
          content: 'Adding `min-w-0` on the flex main container fixes the overflow blowout.',
          hoursAgo: 2,
        },
      ],
      extraActivity: [
        { actorId: 'dev-2', action: 'changed status', field: 'status', fromValue: 'Triaged', toValue: 'In Progress', hoursAgo: 5 },
      ],
    },
    {
      num: 107,
      title: 'Elasticsearch query parser errors on hyphenated issue keys like BUG-101',
      description:
        'Standard analyzer tokenizes `BUG-101` into two tokens and treats `-` as negation in simple_query_string mode when combined with quotes.',
      stepsToReproduce:
        '1. Type `"BUG-101"` in global search.\n2. Press Enter.',
      expectedBehavior: 'Exact key match returns BUG-101 at top of results.',
      actualBehavior: 'Returns 0 hits or unrelated bugs mentioning 101.',
      status: 'In Review',
      priority: 'P1',
      severity: 'Major',
      assigneeId: 'dev-4',
      reporterId: 'dev-1',
      project: 'Core Platform',
      module: 'Search Engine',
      environment: 'Production',
      affectedVersion: 'v4.12.0',
      labels: ['search', 'elasticsearch'],
      createdHoursAgo: 21,
      updatedHoursAgo: 1.5,
      linkedPr: 'PR #1838',
      comments: [
        {
          authorId: 'dev-4',
          content: 'Added `keyword` subfield boost for exact issue key patterns.',
          hoursAgo: 1.5,
        },
      ],
      extraActivity: [
        { actorId: 'dev-4', action: 'changed status', field: 'status', fromValue: 'In Progress', toValue: 'In Review', hoursAgo: 1.5 },
      ],
    },
    {
      num: 108,
      title: 'Dark mode dropdown menu options render white text on light background on Windows Chrome',
      description:
        'Native `<select>` option popups inherit `text-slate-100` without an explicit dark background color on Windows Chromium.',
      stepsToReproduce:
        '1. Enable Dark Mode on Windows 11 Chrome.\n2. Open Priority filter dropdown.',
      expectedBehavior: 'Dropdown items display crisp dark background with light text.',
      actualBehavior: 'Options render nearly unreadable white-on-white.',
      status: 'Triaged',
      priority: 'P2',
      severity: 'Major',
      assigneeId: 'dev-2',
      reporterId: 'dev-3',
      project: 'Web Dashboard',
      module: 'Dashboard UI',
      environment: 'Development',
      affectedVersion: 'v4.12.2',
      labels: ['dark-mode', 'accessibility', 'windows'],
      createdHoursAgo: 40,
      updatedHoursAgo: 8,
      comments: [],
    },
    {
      num: 109,
      title: 'VAT tax rate lookup falls back to 0% when EU country code is lowercase',
      description:
        'Checkout API passes `billing.country` directly without normalizing case, causing `de` or `fr` to miss the EU VAT rate table.',
      stepsToReproduce:
        '1. Submit POST /api/checkout/preview with `country: "de"`.\n2. Inspect `taxAmount` in response.',
      expectedBehavior: 'Applies 19% German VAT regardless of input casing.',
      actualBehavior: 'Returns `taxAmount: 0`.',
      status: 'In Progress',
      priority: 'P1',
      severity: 'Critical',
      assigneeId: 'dev-3',
      reporterId: 'dev-5',
      project: 'Billing & Checkout',
      module: 'Payments',
      environment: 'Staging',
      affectedVersion: 'v4.12.1',
      labels: ['tax', 'checkout', 'compliance'],
      createdHoursAgo: 19,
      updatedHoursAgo: 4,
      reopenedCount: 1,
      linkedPr: 'PR #1835',
      comments: [
        {
          authorId: 'dev-5',
          content: 'Reopened: uppercase fix worked on `/checkout/session`, but `/checkout/preview` still bypasses the serializer.',
          hoursAgo: 6,
        },
      ],
      extraActivity: [
        { actorId: 'dev-5', action: 'reopened issue', field: 'status', fromValue: 'Resolved', toValue: 'Open', hoursAgo: 6 },
        { actorId: 'dev-3', action: 'changed status', field: 'status', fromValue: 'Open', toValue: 'In Progress', hoursAgo: 4 },
      ],
    },
    {
      num: 110,
      title: 'Tooltip clipping inside Activity Timeline card on narrow screens',
      description:
        'Timestamp hover title gets clipped by `overflow-hidden` parent container in mobile drawer view.',
      stepsToReproduce:
        '1. Open Bug Detail Drawer on 375px mobile width.\n2. Hover relative timestamp.',
      expectedBehavior: 'Tooltip remains visible above card bounds.',
      actualBehavior: 'Right edge is truncated.',
      status: 'Open',
      priority: 'P3',
      severity: 'Minor',
      assigneeId: null,
      reporterId: 'dev-2',
      project: 'Web Dashboard',
      module: 'Dashboard UI',
      environment: 'QA',
      affectedVersion: 'v4.12.2',
      labels: ['ui-polish', 'mobile'],
      createdHoursAgo: 32,
      updatedHoursAgo: 32,
      comments: [],
    },
    {
      num: 111,
      title: 'Refresh token rotation invalidates parallel browser tab requests',
      description:
        'Opening two tabs simultaneously triggers concurrent refresh calls; the second tab receives 401 and forces logout.',
      stepsToReproduce:
        '1. Allow access token to expire.\n2. Open two dashboard tabs simultaneously.',
      expectedBehavior: '5-second grace window permits parallel in-flight requests to exchange the previous refresh token.',
      actualBehavior: 'Second request fails immediately with `invalid_grant`.',
      status: 'In Progress',
      priority: 'P1',
      severity: 'Critical',
      assigneeId: 'dev-1',
      reporterId: 'dev-6',
      project: 'Core Platform',
      module: 'Auth & SSO',
      environment: 'Production',
      affectedVersion: 'v4.12.0',
      labels: ['oauth', 'tokens', 'multi-tab'],
      createdHoursAgo: 15,
      updatedHoursAgo: 1.2,
      comments: [
        {
          authorId: 'dev-1',
          content: 'Implementing 5s reuse grace window with family revocation detection.',
          hoursAgo: 1.2,
        },
      ],
    },
    {
      num: 112,
      title: 'Webhook signature verification rejects payloads with trailing newline in raw body',
      description:
        'Express JSON parser re-stringifies bodies on certain routes before HMAC SHA-256 verification.',
      stepsToReproduce:
        '1. Send signed webhook with formatted JSON containing trailing newline.\n2. Check `/api/webhooks/github` response.',
      expectedBehavior: 'HMAC uses raw Buffer bytes and validates signature.',
      actualBehavior: 'Returns 401 Invalid Signature.',
      status: 'Triaged',
      priority: 'P2',
      severity: 'Major',
      assigneeId: 'dev-6',
      reporterId: 'dev-1',
      project: 'Core Platform',
      module: 'API Gateway',
      environment: 'Staging',
      affectedVersion: 'v4.12.1',
      labels: ['webhooks', 'security'],
      createdHoursAgo: 52,
      updatedHoursAgo: 18,
      comments: [],
    },
    {
      num: 113,
      title: 'Slack alert formatter drops deep link when bug title includes square brackets',
      description:
        'Markdown link escaping fails on `[URGENT]` prefixes in bug titles posted to `#eng-triage`.',
      stepsToReproduce:
        '1. Report a P0 bug titled `[URGENT] Gateway timeout`.\n2. Inspect Slack payload.',
      expectedBehavior: 'Brackets are escaped so the clickable link renders properly.',
      actualBehavior: 'Link renders as raw markdown syntax.',
      status: 'Resolved',
      priority: 'P3',
      severity: 'Minor',
      assigneeId: 'dev-4',
      reporterId: 'dev-5',
      project: 'Core Platform',
      module: 'Notifications',
      environment: 'Production',
      affectedVersion: 'v4.11.8',
      labels: ['slack', 'integrations'],
      createdHoursAgo: 5 * 24,
      updatedHoursAgo: 3 * 24,
      resolvedHoursAgo: 3 * 24,
      linkedPr: 'PR #1812',
      comments: [
        {
          authorId: 'dev-4',
          content: 'Escaped `[` and `]` via Slack mrkdwn sanitizer and verified in `#eng-sandbox`.',
          hoursAgo: 3 * 24,
        },
      ],
    },
    {
      num: 114,
      title: 'GraphQL pagination cursor skips records created within identical millisecond',
      description:
        'Cursor encoded only `created_at` without tie-breaker `id`, causing sporadic duplicates or skipped rows under load.',
      stepsToReproduce:
        '1. Bulk-insert 50 issues in a single transaction.\n2. Paginate with `first: 10`.',
      expectedBehavior: 'Composite keyset `(created_at, id)` returns all 50 items cleanly.',
      actualBehavior: '2 items skipped between page 2 and 3.',
      status: 'Resolved',
      priority: 'P2',
      severity: 'Major',
      assigneeId: 'dev-1',
      reporterId: 'dev-2',
      project: 'Mobile API',
      module: 'API Gateway',
      environment: 'Staging',
      affectedVersion: 'v4.11.7',
      labels: ['pagination', 'sql'],
      createdHoursAgo: 8 * 24,
      updatedHoursAgo: 6 * 24,
      resolvedHoursAgo: 6 * 24,
      linkedPr: 'PR #1798',
      comments: [],
    },
    {
      num: 115,
      title: 'Invoice PDF generator times out for accounts exceeding 500 line items',
      description:
        'Synchronous Puppeteer render blocks Node event loop and hits 30s gateway timeout on enterprise annual invoices.',
      stepsToReproduce:
        '1. Generate PDF for Enterprise tenant with 640 seats.\n2. Request GET /api/invoices/:id/pdf.',
      expectedBehavior: 'PDF renders in under 4 seconds via streaming template.',
      actualBehavior: 'Gateway returns 504 after 30s.',
      status: 'Closed',
      priority: 'P1',
      severity: 'Critical',
      assigneeId: 'dev-3',
      reporterId: 'dev-4',
      project: 'Billing & Checkout',
      module: 'Payments',
      environment: 'Production',
      affectedVersion: 'v4.11.5',
      labels: ['pdf', 'performance', 'enterprise'],
      createdHoursAgo: 12 * 24,
      updatedHoursAgo: 10 * 24,
      resolvedHoursAgo: 11 * 24 + 8, // ~16h resolution -> met 24h P1 SLA
      linkedPr: 'PR #1780',
      comments: [
        {
          authorId: 'dev-5',
          content: 'Verified 1,000-line-item invoice renders in 1.8s on prod canary. Closing.',
          hoursAgo: 10 * 24,
        },
      ],
    },
    {
      num: 116,
      title: 'Keyboard shortcut `N` triggers Report Bug modal while typing in comment box',
      description:
        'Global keydown listener checked `INPUT` tagName but omitted `TEXTAREA` and `contentEditable` elements.',
      stepsToReproduce:
        '1. Focus comment textarea inside Bug Detail Drawer.\n2. Press `n`.',
      expectedBehavior: 'Types the letter `n` in the comment field.',
      actualBehavior: 'Opens Report Bug modal over the drawer.',
      status: 'Closed',
      priority: 'P2',
      severity: 'Major',
      assigneeId: 'dev-2',
      reporterId: 'dev-5',
      project: 'Web Dashboard',
      module: 'Dashboard UI',
      environment: 'QA',
      affectedVersion: 'v4.11.6',
      labels: ['keyboard-shortcuts', 'ux'],
      createdHoursAgo: 15 * 24,
      updatedHoursAgo: 13 * 24,
      resolvedHoursAgo: 14 * 24,
      linkedPr: 'PR #1765',
      comments: [],
    },
    {
      num: 117,
      title: 'Search autocomplete highlights wrong substring offset when diacritics are present',
      description:
        'String normalization changes character indices before highlight slicing.',
      stepsToReproduce:
        '1. Search `Elena` or `café` in global search.\n2. Observe bold highlight span.',
      expectedBehavior: 'Matched substring is accurately highlighted.',
      actualBehavior: 'Highlight shifts by 1 character.',
      status: 'Resolved',
      priority: 'P3',
      severity: 'Minor',
      assigneeId: 'dev-2',
      reporterId: 'dev-6',
      project: 'Web Dashboard',
      module: 'Search Engine',
      environment: 'Development',
      affectedVersion: 'v4.11.4',
      labels: ['i18n', 'search'],
      createdHoursAgo: 18 * 24,
      updatedHoursAgo: 16 * 24,
      resolvedHoursAgo: 16 * 24,
      linkedPr: 'PR #1749',
      comments: [],
    },
    {
      num: 118,
      title: 'Passwordless magic link tokens remain valid after user clicks Sign Out Everywhere',
      description:
        'Global session revocation clears JWT refresh tokens but does not purge pending `magic_link_tokens` rows.',
      stepsToReproduce:
        '1. Request magic login link.\n2. Trigger "Sign out of all devices".\n3. Click original magic link.',
      expectedBehavior: 'Magic link returns 401 Token Revoked.',
      actualBehavior: 'User is signed back in.',
      status: 'Closed',
      priority: 'P0',
      severity: 'Blocker',
      assigneeId: 'dev-6',
      reporterId: 'dev-1',
      project: 'Core Platform',
      module: 'Auth & SSO',
      environment: 'Production',
      affectedVersion: 'v4.11.2',
      labels: ['security', 'auth'],
      createdHoursAgo: 21 * 24,
      updatedHoursAgo: 20 * 24,
      resolvedHoursAgo: 20 * 24 + 21, // ~3h resolution -> met 4h P0 SLA
      linkedPr: 'PR #1721',
      comments: [
        {
          authorId: 'dev-6',
          content: 'Hotfix deployed in 2.8 hours; security audit confirmed clean revocation.',
          hoursAgo: 20 * 24 + 21,
        },
      ],
    },
    {
      num: 119,
      title: 'Email bounce webhook marks valid corporate addresses suppressed on soft 421 throttle',
      description:
        'SendGrid handler treats temporary 421 deferrals identically to permanent 550 hard bounces.',
      stepsToReproduce:
        '1. Simulate 421 SMTP deferral webhook.\n2. Check `email_suppressions` table.',
      expectedBehavior: 'Temporary deferrals schedule exponential backoff without suppressing recipient.',
      actualBehavior: 'Address is permanently flagged suppressed.',
      status: 'Resolved',
      priority: 'P1',
      severity: 'Major',
      assigneeId: 'dev-4',
      reporterId: 'dev-3',
      project: 'Core Platform',
      module: 'Notifications',
      environment: 'Production',
      affectedVersion: 'v4.11.1',
      labels: ['email', 'deliverability'],
      createdHoursAgo: 25 * 24,
      updatedHoursAgo: 23 * 24,
      resolvedHoursAgo: 24 * 24 + 10, // ~14h resolution
      reopenedCount: 1,
      linkedPr: 'PR #1704',
      comments: [],
    },
    {
      num: 120,
      title: 'QA smoke suite leaves orphaned test projects in staging database after failure',
      description:
        'Playwright `afterEach` hook skipped teardown when assertion failed before project ID assignment.',
      stepsToReproduce:
        '1. Force timeout during project creation spec.\n2. Inspect staging DB.',
      expectedBehavior: 'Teardown cleans up fixture projects deterministically.',
      actualBehavior: 'Orphaned projects accumulate in staging.',
      status: 'Closed',
      priority: 'P3',
      severity: 'Minor',
      assigneeId: 'dev-5',
      reporterId: 'dev-4',
      project: 'Mobile API',
      module: 'API Gateway',
      environment: 'QA',
      affectedVersion: 'v4.11.0',
      labels: ['qa', 'ci-cd'],
      createdHoursAgo: 27 * 24,
      updatedHoursAgo: 24 * 24,
      resolvedHoursAgo: 24 * 24,
      linkedPr: 'PR #1689',
      comments: [],
    },
  ];

  const bugs: Bug[] = specs.map((spec) => {
    const createdAt = hoursAgo(now, spec.createdHoursAgo);
    const updatedAt = hoursAgo(now, spec.updatedHoursAgo);
    const resolvedAt =
      spec.resolvedHoursAgo !== undefined ? hoursAgo(now, spec.resolvedHoursAgo) : null;
    const slaDueAt = hoursFrom(createdAt, slaHoursMap[spec.priority]);

    const comments: BugComment[] = (spec.comments ?? []).map((c, idx) => ({
      id: `cmt-${spec.num}-${idx + 1}`,
      authorId: c.authorId,
      content: c.content,
      createdAt: hoursAgo(now, c.hoursAgo),
    }));

    const activity: ActivityEntry[] = [
      {
        id: `act-${spec.num}-0`,
        actorId: spec.reporterId,
        action: 'reported issue',
        toValue: spec.priority,
        createdAt,
      },
      ...(spec.extraActivity ?? []).map((a, idx) => ({
        id: `act-${spec.num}-x-${idx + 1}`,
        actorId: a.actorId,
        action: a.action,
        field: a.field,
        fromValue: a.fromValue,
        toValue: a.toValue,
        createdAt: hoursAgo(now, a.hoursAgo),
      })),
      ...(resolvedAt
        ? [
            {
              id: `act-${spec.num}-res`,
              actorId: spec.assigneeId ?? spec.reporterId,
              action: 'resolved issue',
              field: 'status',
              fromValue: 'In Review',
              toValue: spec.status,
              createdAt: resolvedAt,
            },
          ]
        : []),
    ].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    return {
      id: `bug-${spec.num}`,
      key: `BUG-${spec.num}`,
      title: spec.title,
      description: spec.description,
      stepsToReproduce: spec.stepsToReproduce,
      expectedBehavior: spec.expectedBehavior,
      actualBehavior: spec.actualBehavior,
      status: spec.status,
      priority: spec.priority,
      severity: spec.severity,
      assigneeId: spec.assigneeId,
      reporterId: spec.reporterId,
      project: spec.project,
      module: spec.module,
      environment: spec.environment,
      affectedVersion: spec.affectedVersion,
      labels: spec.labels,
      slaDueAt,
      createdAt,
      updatedAt,
      resolvedAt,
      reopenedCount: spec.reopenedCount ?? 0,
      linkedPr: spec.linkedPr,
      comments,
      activity,
    };
  });

  // Ensure now-relative timestamps look clean
  void DAY_MS;

  return {
    developers,
    slaPolicies,
    bugs,
    nextBugNumber: 121,
  };
}
