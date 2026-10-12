// src/app/dashboard/page.js
"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Loader2 } from "lucide-react";
import { AdminLayout, useGet } from "@/packages/admin";

// donut palette: deep, saturated tones
const PALETTE = [
  "#4f46e5", // indigo
  "#0d9488", // teal
  "#d97706", // amber
  "#e11d48", // rose
  "#7c3aed", // violet
  "#0284c7", // sky
  "#059669", // emerald
  "#c026d3", // fuchsia
  "#ea580c", // orange
];

// "Other" and "No position" stay gray so they never look like real positions
const NEUTRAL = "#9ca3af";
const sliceColor = (label, i) =>
  label === "Other" || label === "No position" ? NEUTRAL : PALETTE[i % PALETTE.length];

// visa status is the only status panel with meaning-based color
const VISA_COLORS = {
  received: "#059669",
  waiting: "#d97706",
  rejected: "#e11d48",
};
const visaColor = (label) => VISA_COLORS[String(label).toLowerCase()] ?? "#6b7280";

const tooltipStyle = {
  borderRadius: 4,
  border: "1px solid #e5e7eb",
  boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
  fontSize: 12,
};

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function DashboardPage() {
  const { data, isLoading } = useGet("/dashboard");
  const d = data?.item;

  if (isLoading || !d) {
    return (
      <AdminLayout title="Dashboard">
        <Loader2 size={18} className="animate-spin text-gray-400" />
        Loading…
      </AdminLayout>
    );
  }

  const { overview, companies, positionDistribution, pipeline, byCountry, monthlyTrend } = d;

  return (
    <div className="flex flex-col gap-6">
      {/* Headline numbers */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Candidates" value={overview.totalCandidates} />
        <StatCard label="Selected" value={overview.selectedCandidates} />
        <StatCard label="Deployed" value={overview.deployedCandidates} />
        <StatCard label="Companies" value={overview.totalCompanies} />
        <StatCard label="Open vacancies" value={overview.openVacancies} />
        <StatCard label="Total openings" value={overview.totalOpenings} />
        <StatCard label="Fulfilled vacancies" value={overview.fulfilledVacancies} />
        <StatCard
          label="Visas expiring (30d)"
          value={overview.visaExpiring30d}
          highlight={overview.visaExpiring30d > 0}
        />
      </div>

      {overview.unassignedCandidates > 0 && (
        <p className="text-sm text-gray-500">
          {overview.unassignedCandidates} candidate
          {overview.unassignedCandidates === 1 ? "" : "s"} not assigned to a vacancy yet.
        </p>
      )}

      {/* Position share + monthly trend */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Candidates by position">
          <DonutChart data={positionDistribution} />
        </Panel>
        <Panel title="New candidates, last 6 months">
          <TrendChart data={monthlyTrend} />
        </Panel>
      </div>

      {/* Company table */}
      <Panel title="Companies">
        <CompaniesTable rows={companies} />
      </Panel>

      {/* Pipeline breakdowns: visa status is the only colored one */}
      <div className="grid items-stretch gap-6 md:grid-cols-2 2xl:grid-cols-4">
        <Panel title="Visa status">
          <StatusBars data={pipeline.visa} colorFor={visaColor} />
        </Panel>
        <Panel title="Medical status">
          <StatusBars data={pipeline.medical} />
        </Panel>
        <Panel title="Flight status">
          <StatusBars data={pipeline.flight} />
        </Panel>
        <Panel title="Applied country">
          <StatusBars data={byCountry} />
        </Panel>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

function Panel({ title, children }) {
  return (
    <section className="flex h-full flex-col gap-4 rounded-sm border border-gray-200 bg-white p-6">
      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      {children}
    </section>
  );
}

function StatCard({ label, value, highlight = false }) {
  return (
    <div
      className={`flex flex-col gap-1 rounded-sm border p-4 ${
        highlight ? "border-black bg-black text-white" : "border-gray-200 bg-white"
      }`}
    >
      <span
        className={`text-xs font-medium uppercase tracking-wide ${
          highlight ? "text-gray-300" : "text-gray-400"
        }`}
      >
        {label}
      </span>
      <span className="text-2xl font-semibold">{value ?? 0}</span>
    </div>
  );
}

function Empty({ children = "No data yet" }) {
  return <p className="py-6 text-center text-sm text-gray-400">{children}</p>;
}

function DonutChart({ data = [] }) {
  const total = data.reduce((sum, s) => sum + s.count, 0);
  if (!total) return <Empty />;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative h-52 w-52 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="count"
              nameKey="label"
              innerRadius="62%"
              outerRadius="100%"
              paddingAngle={2}
              stroke="none"
              cornerRadius={3}
            >
              {data.map((slice, i) => (
                <Cell key={slice.label} fill={sliceColor(slice.label, i)} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value, name, item) => [
                `${value} (${item.payload.percent}%)`,
                name,
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold text-gray-900">{total}</span>
          <span className="text-xs text-gray-400">candidates</span>
        </div>
      </div>

      <ul className="flex min-w-0 flex-1 flex-col gap-2 self-stretch">
        {data.map((slice, i) => (
          <li key={slice.label} className="flex items-center gap-2 text-sm">
            <span
              className="h-3 w-3 shrink-0 rounded-sm"
              style={{ backgroundColor: sliceColor(slice.label, i) }}
            />
            <span className="min-w-0 flex-1 truncate text-gray-700">{slice.label}</span>
            <span className="text-gray-400">{slice.count}</span>
            <span className="w-12 text-right font-medium text-gray-900">{slice.percent}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// The API omits months with zero candidates, so rebuild a continuous
// 6-month axis here and fill the gaps with 0.
function TrendChart({ data = [] }) {
  const counts = new Map(data.map((m) => [m.month, m.count]));
  const now = new Date();

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return {
      key,
      label: d.toLocaleDateString("en-US", { month: "short" }),
      count: counts.get(key) ?? 0,
    };
  });

  if (!months.some((m) => m.count)) return <Empty />;

  return (
    <div className="h-52">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={months} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#4f46e5" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "#9ca3af" }}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "#9ca3af" }}
          />
          <Tooltip contentStyle={tooltipStyle} formatter={(v) => [v, "Candidates"]} />
          <Area
            type="monotone"
            dataKey="count"
            stroke="#4f46e5"
            strokeWidth={2.5}
            fill="url(#trendFill)"
            dot={{ r: 3, fill: "#4f46e5", strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// Aligned rows: label left, "count + percent" right, thin bar underneath.
// Every row has the same structure, so panels line up regardless of data.
function StatusBars({ data = [], colorFor }) {
  const total = data.reduce((sum, r) => sum + r.count, 0);
  if (!total) return <Empty />;

  const max = Math.max(...data.map((r) => r.count));

  return (
    <ul className="flex flex-col gap-4">
      {data.map((row) => (
        <li key={row.label} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-gray-700">{row.label}</span>
            <span className="shrink-0 tabular-nums">
              <span className="font-semibold text-gray-900">{row.count}</span>
              <span className="ml-1.5 text-xs text-gray-400">
                {Math.round((row.count / total) * 100)}%
              </span>
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-gray-100">
            <div
              className="h-1.5 rounded-full"
              style={{
                width: `${(row.count / max) * 100}%`,
                backgroundColor: colorFor ? colorFor(row.label) : "#111827",
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function CompaniesTable({ rows = [] }) {
  if (!rows.length) return <Empty>No companies yet</Empty>;

  const headers = ["Company", "Open", "Fulfilled", "Openings", "Applied", "Selected", "Fill rate"];

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left">
            {headers.map((h, i) => (
              <th
                key={h}
                className={`px-3 py-2 text-xs font-medium uppercase tracking-wide text-gray-400 ${
                  i > 0 ? "text-right" : ""
                }`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((c) => (
            <tr key={c.companyId} className="hover:bg-gray-50">
              <td className="px-3 py-2 font-medium text-gray-900">{c.companyName}</td>
              <td className="px-3 py-2 text-right text-gray-700">{c.openVacancies}</td>
              <td className="px-3 py-2 text-right text-gray-700">{c.fulfilledVacancies}</td>
              <td className="px-3 py-2 text-right text-gray-700">{c.totalOpenings}</td>
              <td className="px-3 py-2 text-right text-gray-700">{c.applied}</td>
              <td className="px-3 py-2 text-right text-gray-700">{c.selected}</td>
              <td className="px-3 py-2">
                <FillRate value={c.fillRate} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FillRate({ value }) {
  if (value === null || value === undefined) {
    return <span className="block text-right text-gray-400">—</span>;
  }
  return (
    <div className="ml-auto flex w-32 items-center gap-2">
      <div className="h-2 flex-1 rounded-sm bg-gray-100">
        <div
          className="h-2 rounded-sm bg-black"
          style={{ width: `${Math.min(value, 100)}%` }}
        />
      </div>
      <span className="w-10 text-right font-medium text-gray-900">{value}%</span>
    </div>
  );
}
