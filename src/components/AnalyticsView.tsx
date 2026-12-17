import { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Download,
  FileJson,
  Printer,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type { AnalyticsSummary } from '../types/bug';
import { getCsvExportUrl } from '../api/client';
import { PRIORITY_META, STATUS_META, triggerJsonDownload } from '../utils/format';

interface AnalyticsViewProps {
  analytics: AnalyticsSummary | null;
  range: 7 | 30 | 90 | 'all';
  onChangeRange: (range: 7 | 30 | 90 | 'all') => void;
  selectedProject: string;
}

export function AnalyticsView({
  analytics,
  range,
  onChangeRange,
  selectedProject,
}: AnalyticsViewProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!analytics) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        Loading analytics...
      </div>
    );
  }

  const { kpis, trend, byPriority, byStatus, byModule, byDeveloper } = analytics;

  // Trend SVG geometry
  const chartW = 680;
  const chartH = 220;
  const padL = 32;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const maxVal = Math.max(
    4,
    ...trend.map((t) => Math.max(t.opened, t.resolved)),
  );

  const xFor = (i: number) =>
    trend.length <= 1 ? padL + innerW / 2 : padL + (i / (trend.length - 1)) * innerW;
  const yFor = (val: number) => padT + innerH - (val / maxVal) * innerH;

  const openedPath = trend
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(pt.opened).toFixed(1)}`)
    .join(' ');
  const resolvedPath = trend
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(pt.resolved).toFixed(1)}`)
    .join(' ');

  const openedArea =
    trend.length > 0
      ? `${openedPath} L ${xFor(trend.length - 1).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

  // Priority Donut geometry
  const totalPrio = byPriority.reduce((sum, p) => sum + p.count, 0) || 1;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  const maxModuleTotal = Math.max(1, ...byModule.map((m) => m.total));

  const ranges: Array<{ value: 7 | 30 | 90 | 'all'; label: string }> = [
    { value: 7, label: '7D' },
    { value: 30, label: '30D' },
    { value: 90, label: '90D' },
    { value: 'all', label: 'All Time' },
  ];

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Time Horizon:
          </span>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-950">
            {ranges.map((r) => (
              <button
                key={String(r.value)}
                type="button"
                onClick={() => onChangeRange(r.value)}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  range === r.value
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={getCsvExportUrl({ project: selectedProject })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
          <button
            type="button"
            onClick={() =>
              triggerJsonDownload(analytics, `bugpulse-analytics-${range}d.json`)
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FileJson className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Report
          </button>
        </div>
      </div>

      {/* Executive KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Open Backlog</span>
            <Activity className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {kpis.openBugs}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {kpis.criticalOpen} urgent · {kpis.unassignedCount} unassigned
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Mean Time to Resolve</span>
            <Clock className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {kpis.avgResolutionHours}h
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across resolved defects
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>SLA Compliance</span>
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {kpis.slaComplianceRate}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {kpis.slaBreachedCount} total breached
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Resolved in Period</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {kpis.resolvedInRange}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Out of {kpis.totalBugs} total issues
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Reopen Rate</span>
            <RotateCcw className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {kpis.reopenRate}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Target &lt; 10% regression
          </div>
        </div>
      </div>

      {/* Charts Row 1: Trend + Priority Donut */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Opened vs Resolved Trend */}
        <div className="xl:col-span-2 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Bug Intake vs. Resolution Trend
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hover over any interval to inspect exact opened and resolved counts
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                Opened
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Resolved
              </span>
            </div>
          </div>

          <div className="relative">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full overflow-visible">
              <defs>
                <linearGradient id="openedFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Gridlines */}
              {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
                const y = padT + innerH * (1 - pct);
                const label = Math.round(maxVal * pct);
                return (
                  <g key={pct}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      className="stroke-slate-200 dark:stroke-slate-800"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padL - 8}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-slate-400 font-mono text-[10px]"
                    >
                      {label}
                    </text>
                  </g>
                );
              })}

              {openedArea && <path d={openedArea} fill="url(#openedFill)" />}
              {openedPath && (
                <path
                  d={openedPath}
                  fill="none"
                  stroke="#F43F5E"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}
              {resolvedPath && (
                <path
                  d={resolvedPath}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {/* Hover targets & X-axis labels */}
              {trend.map((pt, i) => {
                const x = xFor(i);
                const showTick =
                  trend.length <= 10 || i === 0 || i === trend.length - 1 || i % Math.ceil(trend.length / 6) === 0;
                const isHovered = hoveredIdx === i;
                return (
                  <g key={pt.date}>
                    {showTick && (
                      <text
                        x={x}
                        y={chartH - 6}
                        textAnchor="middle"
                        className="fill-slate-400 text-[10px]"
                      >
                        {pt.label}
                      </text>
                    )}
                    {isHovered && (
                      <>
                        <line
                          x1={x}
                          y1={padT}
                          x2={x}
                          y2={padT + innerH}
                          className="stroke-indigo-400"
                          strokeDasharray="2 2"
                        />
                        <circle cx={x} cy={yFor(pt.opened)} r="4" fill="#F43F5E" />
                        <circle cx={x} cy={yFor(pt.resolved)} r="4" fill="#10B981" />
                      </>
                    )}
                    <rect
                      x={x - innerW / Math.max(2, trend.length * 2)}
                      y={padT}
                      width={innerW / Math.max(1, trend.length)}
                      height={innerH}
                      fill="transparent"
                      onMouseEnter={() => setHoveredIdx(i)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    />
                  </g>
                );
              })}
            </svg>

            {hoveredIdx !== null && trend[hoveredIdx] && (
              <div className="mt-2 inline-flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {trend[hoveredIdx].label}
                </span>
                <span className="font-mono text-rose-600 dark:text-rose-400">
                  Opened: {trend[hoveredIdx].opened}
                </span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                  Resolved: {trend[hoveredIdx].resolved}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Priority Distribution Donut */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Priority Breakdown
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Total volume, open load, and SLA breaches
          </p>

          <div className="my-5 flex items-center justify-center">
            <div className="relative h-36 w-36">
              <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
                {byPriority.map((item) => {
                  const pct = item.count / totalPrio;
                  const dash = pct * circumference;
                  const offset = -cumulativePct * circumference;
                  cumulativePct += pct;
                  return (
                    <circle
                      key={item.priority}
                      cx="72"
                      cy="72"
                      r={radius}
                      fill="transparent"
                      stroke={PRIORITY_META[item.priority].hex}
                      strokeWidth="18"
                      strokeDasharray={`${dash} ${circumference}`}
                      strokeDashoffset={offset}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {kpis.totalBugs}
                </span>
                <span className="text-[11px] text-slate-400">Total Bugs</span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {byPriority.map((item) => (
              <div key={item.priority} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: PRIORITY_META[item.priority].hex }}
                  />
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {PRIORITY_META[item.priority].label}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono tabular-nums">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {item.count}
                  </span>
                  <span className="text-slate-400">({item.open} open)</span>
                  {item.breached > 0 && (
                    <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                      {item.breached} breached
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Row 2: Status Pipeline + Defect Density by Module */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Status Pipeline */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Issue Status Pipeline
          </h3>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Current distribution across workflow stages
          </p>

          <div className="space-y-3">
            {byStatus.map((item) => {
              const pct = kpis.totalBugs > 0 ? Math.round((item.count / kpis.totalBugs) * 100) : 0;
              return (
                <div key={item.status}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {item.status}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: STATUS_META[item.status].barColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Module Defect Density */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Defect Density by Module
          </h3>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Total reported issues vs. currently open & urgent defects
          </p>

          <div className="space-y-3">
            {byModule.map((mod) => {
              const totalPct = Math.round((mod.total / maxModuleTotal) * 100);
              const openPct = mod.total > 0 ? Math.round((mod.open / mod.total) * 100) : 0;
              return (
                <div key={mod.module}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {mod.module}
                    </span>
                    <div className="flex items-center gap-2 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <span>{mod.total} total</span>
                      <span>·</span>
                      <span className="text-indigo-600 dark:text-indigo-400">{mod.open} open</span>
                      {mod.critical > 0 && (
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                          {mod.critical} urgent
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="flex h-full overflow-hidden rounded-full bg-slate-300 dark:bg-slate-700"
                      style={{ width: `${totalPct}%` }}
                    >
                      <div className="h-full bg-indigo-600" style={{ width: `${openPct}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Developer Performance Leaderboard */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Developer Resolution & SLA Leaderboard
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Workload utilization, resolution speed, and SLA compliance per engineer
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-5 py-3">Engineer</th>
                <th className="px-4 py-3">Active Load</th>
                <th className="px-4 py-3">Urgent Open</th>
                <th className="px-4 py-3">Resolved</th>
                <th className="px-4 py-3">Avg MTTR</th>
                <th className="px-5 py-3 text-right">SLA Compliance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {byDeveloper.map((dev) => {
                const loadPct = Math.min(100, Math.round((dev.assignedOpen / dev.capacity) * 100));
                return (
                  <tr key={dev.developerId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                          style={{ backgroundColor: dev.avatarColor }}
                        >
                          {dev.initials}
                        </span>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {dev.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {dev.role}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              loadPct >= 90 ? 'bg-rose-500' : 'bg-indigo-600'
                            }`}
                            style={{ width: `${loadPct}%` }}
                          />
                        </div>
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {dev.assignedOpen}/{dev.capacity}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      {dev.criticalOpen > 0 ? (
                        <span className="rounded bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                          {dev.criticalOpen}
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                      {dev.resolvedCount}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {dev.avgResolutionHours > 0 ? `${dev.avgResolutionHours}h` : '—'}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 font-mono font-semibold tabular-nums ${
                          dev.slaComplianceRate >= 90
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : dev.slaComplianceRate >= 75
                              ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        {dev.slaComplianceRate}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
