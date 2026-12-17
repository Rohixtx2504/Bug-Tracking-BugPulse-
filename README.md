# BugPulse — Enterprise Bug Tracking System

**BugPulse** is a full-stack issue and quality operations web application built with React 18, TypeScript, Tailwind CSS, Vite, and Express 4.

## Key Features

- **Bug Reporting & Assignment**: Report issues with project, module, environment, affected version, priority (with automatic SLA calculation), severity, assignee load visibility (`open/capacity`), labels, linked PRs, reproduction steps, and expected vs. actual behavior.
- **Priority & SLA Management**: Incoming triage queue for unassigned/open bugs, `P0`–`P3` priority lanes with 1-click escalation/de-escalation, an interactive Priority × Severity matrix, and configurable SLA response/resolution targets.
- **Developer Dashboards**: Persona switcher across engineers, **My Workbench** vs. **Team Overview** modes, personal KPIs, ordered priority queue with 1-click workflow transitions, team workload capacity bars, and live activity feeds.
- **Issue Status Tracking & Kanban Board**: Filterable and sortable issue table with inline status updates, multi-select bulk triage, RFC-4180 CSV export, and a 6-column drag-and-drop Kanban board (`Open`, `Triaged`, `In Progress`, `In Review`, `Resolved`, `Closed`).
- **Reports & Analytics**: Time-horizon selector (`7D`, `30D`, `90D`, `All Time`), executive KPIs (Backlog, MTTR, SLA Compliance, Resolution Velocity, Reopen Rate), interactive intake-vs-resolution trend chart, priority donut, status pipeline, module defect density, developer SLA leaderboard, and CSV/JSON/Print exports.

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, custom interactive SVG charts
- **Backend**: Express 4, TypeScript (`tsx`), CORS, atomic JSON file persistence (`server/data/db.json`)

## Getting Started

```bash
# Install dependencies
npm install

# Run API server (port 4000) and Vite dev server (port 5173)
npm run dev
```

### Production Build & Start

```bash
npm run build
npm start
```
