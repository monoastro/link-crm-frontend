"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowUpRight,
  BriefcaseBusiness,
  Building2,
  Loader2,
  Plane,
  Users,
} from "lucide-react";
import { AdminLayout, useApi, useGet, useToast } from "@/packages/admin";
import { isQatar, normalise, stagesFor } from "./stages.js";

const PAGE_SIZE = 50;

const DONE_VALUES = [
  "entered",
  "done",
  "approved",
  "received",
  "flown",
  "deployed",
  "completed",
  "cleared",
  "attested",
  "fit",
];

const AMBER_VALUES = ["pending", "waiting", "revisit required", "revisit"];

export default function DashboardPage() {
  const router = useRouter();
  const { patch } = useApi();
  const toast = useToast();
  const [companyId, setCompanyId] = useState("");
  const [vacancyId, setVacancyId] = useState("");
  const [stageFilter, setStageFilter] = useState(null);
  const [view, setView] = useState("active");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkSaving, setBulkSaving] = useState(false);

  const { data: companiesData } = useGet("/companies?pageSize=1000");

  const companies = [...(companiesData?.items ?? [])].sort((a, b) =>
    String(a.name ?? "").localeCompare(String(b.name ?? "")),
  );
  const selectedCompany =
    companies.find((company) => company.id === companyId) ?? companies[0];

  const { data: companyDetails, isLoading: companyLoading } = useGet(
    selectedCompany?.id ? `/companies/${selectedCompany.id}` : null,
  );

  // Ignore the previous company's response while the next one is in flight.
  const company =
    companyDetails?.item && companyDetails.item.id === selectedCompany?.id
      ? companyDetails.item
      : null;
  const companyFailed = companyDetails?.success === false;
  const vacancies = [...(company?.vacancies ?? [])].sort(
    (a, b) =>
      (a.status === "open" ? 0 : 1) - (b.status === "open" ? 0 : 1) ||
      String(a.position ?? "").localeCompare(String(b.position ?? "")),
  );
  const selectedVacancy =
    vacancies.find((vacancy) => vacancy.id === vacancyId) ??
    vacancies.find((vacancy) => vacancy.status === "open") ??
    vacancies[0];

  // Counts come from a single server-side aggregate so they stay correct for
  // vacancies with thousands of candidates.
  const { data: pipelineData, mutate: pipelineMutate } = useGet(
    selectedVacancy?.id ? `/dashboard/vacancy/${selectedVacancy.id}` : null,
  );
  const pipeline = pipelineData?.item ?? null;

  // The list itself is filtered and paginated by the API, not in the browser.
  const candidateParams = new URLSearchParams({
    appliedCategory: selectedVacancy?.id ?? "",
    page: String(page),
    pageSize: String(PAGE_SIZE),
  });
  if (view === "flown") {
    candidateParams.set("pipeline", "flown");
  } else if (view === "databank") {
    candidateParams.set("pipeline", "databank");
  } else if (view === "pending") {
    candidateParams.set("pipeline", "pending");
  } else {
    candidateParams.set("pipeline", "active");
    if (stageFilter) {
      candidateParams.set("stage", stageFilter.stage);
      candidateParams.set("option", stageFilter.option);
    }
  }
  const candidatePath = selectedVacancy?.id
    ? `/candidates?${candidateParams.toString()}`
    : null;
  const { data: candidatesData, isLoading: candidatesLoading, mutate: candidatesMutate } =
    useGet(candidatePath);

  const candidates = candidatesData?.items ?? [];
  const candidateTotal = candidatesData?.total ?? 0;
  const candidatePages = candidatesData?.totalPages ?? 1;

  const openings = selectedVacancy?.openings ?? 0;
  const flown = pipeline?.flown ?? 0;
  const remaining = Math.max(0, openings - flown);

  const stages = stagesFor(selectedCompany);

  const activeStage = stageFilter
    ? stages.find((stage) => stage.key === stageFilter.stage)
    : null;

  const allSelected =
    candidates.length > 0 &&
    candidates.every((candidate) => selectedIds.includes(candidate.id));

  const toggleCandidate = (id) =>
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selected) => selected !== id)
        : [...current, id],
    );

  const toggleAll = () =>
    setSelectedIds(allSelected ? [] : candidates.map((candidate) => candidate.id));

  const bulkUpdate = async (value) => {
    const field =
      view === "databank" || view === "pending"
        ? "interviewStatus"
        : activeStage?.field;
    if (!field || !selectedIds.length) return;

    setBulkSaving(true);
    const result = await patch(
      "/candidates/bulk/status",
      { ids: selectedIds, field, value },
      { success: (data) => toast.success(data.message) },
    );
    setBulkSaving(false);

    if (result) {
      setSelectedIds([]);
      setPage(1);
      candidatesMutate();
      pipelineMutate();
    }
  };

  const selectCompany = (id) => {
    setCompanyId(id);
    setVacancyId("");
    setStageFilter(null);
    setView("active");
    setPage(1);
    setSelectedIds([]);
  };

  const selectVacancy = (id) => {
    setVacancyId(id);
    setStageFilter(null);
    setView("active");
    setPage(1);
    setSelectedIds([]);
  };

  const selectStage = (stage, option) => {
    const selected =
      stageFilter?.stage === stage.key && stageFilter?.option === option;
    setStageFilter(selected ? null : { stage: stage.key, option });
    setView("active");
    setPage(1);
    setSelectedIds([]);
  };

  const toggleDeployed = () => {
    setView((current) => (current === "flown" ? "active" : "flown"));
    setStageFilter(null);
    setPage(1);
    setSelectedIds([]);
  };

  const toggleDatabank = () => {
    setView((current) => (current === "databank" ? "active" : "databank"));
    setStageFilter(null);
    setPage(1);
    setSelectedIds([]);
  };

  const togglePending = () => {
    setView((current) => (current === "pending" ? "active" : "pending"));
    setStageFilter(null);
    setPage(1);
    setSelectedIds([]);
  };

  const clearFilter = () => {
    setStageFilter(null);
    setView("active");
    setPage(1);
    setSelectedIds([]);
  };

  if (!companiesData) {
    return (
      <AdminLayout title="Workflow dashboard">
        <Loading label="Loading companies…" />
      </AdminLayout>
    );
  }

  const listTitle =
    view === "flown"
      ? "Flown candidates"
      : view === "databank"
        ? "Not selected candidates"
        : view === "pending"
          ? "Pending interview candidates"
        : stageFilter
          ? `${activeStage.label}: ${stageFilter.option}`
          : "Active candidates";

  return (
    <AdminLayout title="Workflow dashboard">
      <div className="flex flex-col gap-5 pb-8">
        <section className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
          <div className="mb-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-400">
              Operations
            </p>
            <h2 className="mt-1 text-lg font-semibold text-gray-900">
              Vacancy pipeline
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Pick a client and vacancy to see quota, deployment, and the work
              left for each department.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-medium uppercase tracking-wide text-gray-500">
              Company
              <select
                value={selectedCompany?.id ?? ""}
                onChange={(event) => selectCompany(event.target.value)}
                disabled={!companies.length}
                className="h-11 rounded-lg border border-gray-200 bg-white px-3 text-sm font-medium normal-case tracking-normal text-gray-900 outline-none focus:border-gray-500 disabled:bg-gray-50"
                aria-label="Select company"
              >
                {companies.length ? (
                  companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name}
                    </option>
                  ))
                ) : (
                  <option value="">No companies available</option>
                )}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-medium uppercase tracking-wide text-gray-500">
              Vacancy
              <select
                value={selectedVacancy?.id ?? ""}
                onChange={(event) => selectVacancy(event.target.value)}
                disabled={!vacancies.length}
                className="h-11 rounded-lg border border-gray-200 bg-white px-3 text-sm font-medium normal-case tracking-normal text-gray-900 outline-none focus:border-gray-500 disabled:bg-gray-50"
                aria-label="Select vacancy"
              >
                {vacancies.length ? (
                  vacancies.map((vacancy) => (
                    <option key={vacancy.id} value={vacancy.id}>
                      {vacancy.position} · {vacancy.code}
                    </option>
                  ))
                ) : (
                  <option value="">
                    {companyLoading ? "Loading vacancies…" : "No vacancies for this company"}
                  </option>
                )}
              </select>
            </label>
          </div>
        </section>

        {!companies.length ? (
          <EmptyState
            icon={Building2}
            title="No companies yet"
            body="Create a company and its vacancies before documenting candidates."
            href="/companies/new"
            action="Add company / vacancy"
          />
        ) : !company && !companyFailed ? (
          <Loading label="Loading vacancies…" />
        ) : !company ? (
          <EmptyState
            icon={Building2}
            title="Could not load this company"
            body="Refresh the page, or open the company to check its vacancies."
            href={`/companies/${selectedCompany.id}`}
            action="Open company"
          />
        ) : !selectedVacancy ? (
          <EmptyState
            icon={BriefcaseBusiness}
            title="No vacancy for this company"
            body="Vacancies hold the quota and the candidate pipeline. Add one to get started."
            href={`/companies/${selectedCompany.id}/edit`}
            action="Manage vacancies"
          />
        ) : (
          <>
            <section className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-1.5 text-sm text-gray-500">
                    <Building2 size={15} />
                    {selectedCompany.name}
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-gray-900">
                    {selectedVacancy.position}
                  </h2>
                  <p className="mt-1 text-xs text-gray-400">
                    Vacancy {selectedVacancy.code} · {selectedVacancy.status}
                  </p>
                </div>
                <Link
                  href={`/companies/${selectedCompany.id}/edit`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-gray-600 hover:text-gray-900"
                >
                  Manage vacancies <ArrowUpRight size={15} />
                </Link>
              </div>

              {pipeline ? (
                <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                  <StatCard
                    icon={BriefcaseBusiness}
                    label="Quota available"
                    value={remaining}
                    note={`${openings} openings · ${flown} flown`}
                  />
                  <StatCard
                    icon={Plane}
                    label="Flown"
                    value={flown}
                    note="View deployed candidates"
                    onClick={toggleDeployed}
                    selected={view === "flown"}
                  />
                  <StatCard
                    icon={Users}
                    label="Selected"
                    value={pipeline.active}
                    note="Selected and not yet flown"
                    onClick={clearFilter}
                    selected={view === "active" && !stageFilter}
                  />
                  <StatCard
                    icon={Users}
                    label="Pending"
                    value={pipeline.pending}
                    note="Interview status pending"
                    onClick={togglePending}
                    selected={view === "pending"}
                  />
                  <StatCard
                    icon={Archive}
                    label="Not selected"
                    value={pipeline.databank}
                    note="Kept in the candidate databank"
                    onClick={toggleDatabank}
                    selected={view === "databank"}
                  />
                </div>
              ) : (
                <Loading label="Loading pipeline…" compact />
              )}
            </section>

            {pipeline && (
              <section>
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-gray-900">
                      Department workload
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      Counts cover the {pipeline.active} active applicant
                      {pipeline.active === 1 ? "" : "s"}. Pick a stage to filter
                      the list below.
                    </p>
                  </div>
                  {(stageFilter || view === "flown") && (
                    <button
                      type="button"
                      onClick={clearFilter}
                      className="text-sm font-medium text-gray-500 underline underline-offset-4 hover:text-gray-900"
                    >
                      Clear filter
                    </button>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {stages.map((stage) => (
                    <section
                      key={stage.key}
                      className="rounded-xl border border-gray-200 bg-white p-5"
                    >
                      <div className="mb-4">
                        <h3 className="text-base font-semibold text-gray-900">
                          {stage.label}
                        </h3>
                        <p className="mt-0.5 text-sm text-gray-400">
                          {stage.helper}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {stage.options.map((option) => {
                          const selected =
                            stageFilter?.stage === stage.key &&
                            stageFilter?.option === option;
                          const count = pipeline.stages[stage.key]?.[option] ?? 0;

                          return (
                            <button
                              key={option}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => selectStage(stage, option)}
                              className={`rounded-lg border px-3 py-4 text-left transition-colors ${
                                selected
                                  ? "border-gray-900 bg-gray-900 text-white"
                                  : "border-gray-200 bg-gray-50 text-gray-700 hover:border-gray-400"
                              }`}
                            >
                              <span
                                className={`block text-sm leading-5 ${
                                  selected ? "text-gray-300" : "text-gray-500"
                                }`}
                              >
                                {option}
                              </span>
                              <span className="mt-1 block text-2xl font-semibold tabular-nums">
                                {count}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              </section>
            )}

            <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-4 py-4 sm:px-5">
                <div>
                  <h2 className="font-semibold text-gray-900">{listTitle}</h2>
                  <p className="mt-1 text-sm text-gray-500">
                    {candidateTotal} candidate
                    {candidateTotal === 1 ? "" : "s"} ·{" "}
                    {selectedCompany.name} / {selectedVacancy.position}
                  </p>
                </div>
                <Link
                  href="/candidates/new"
                  className="text-sm font-medium text-gray-700 underline underline-offset-4"
                >
                  Document candidate
                </Link>
              </div>

              {(stageFilter || view === "databank" || view === "pending") && selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-gray-50 px-4 py-3 sm:px-5">
                  <p className="text-sm font-medium text-gray-700">
                    {selectedIds.length} selected
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs uppercase tracking-wide text-gray-400">
                      {view === "databank" || view === "pending"
                        ? "Set interview status to"
                        : `Set ${activeStage.label} to`}
                    </span>
                    {(view === "databank"
                      ? ["Selected"]
                      : view === "pending"
                        ? ["Selected", "Not selected"]
                        : activeStage.options.filter((option) => option !== stageFilter.option))
                      .map((option) => (
                <button
                  key={option}
                  type="button"
                  disabled={bulkSaving}
                          onClick={() => bulkUpdate(option)}
                          className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:border-gray-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {option}
                        </button>
                      ))}
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="text-sm text-gray-500 underline underline-offset-4 hover:text-gray-900"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              {candidatesLoading || !candidatesData ? (
                <Loading label="Loading candidates…" compact />
              ) : candidates.length ? (
                <CandidateTable
                  candidates={candidates}
                  qatar={isQatar(selectedCompany)}
                  selectable={Boolean(stageFilter) || view === "databank" || view === "pending"}
                  selectedIds={selectedIds}
                  allSelected={allSelected}
                  onToggle={toggleCandidate}
                  onToggleAll={toggleAll}
                  onOpen={(id) => router.push(`/candidates/${id}`)}
                />
              ) : (
                <div className="px-5 py-12 text-center">
                  <p className="font-medium text-gray-700">
                    {view === "flown"
                      ? "No candidates have flown against this vacancy yet."
                      : view === "databank"
                        ? "No assigned candidates are waiting in the databank."
                        : view === "pending"
                          ? "No candidates are pending an interview decision."
                        : stageFilter
                          ? `No active candidates at “${stageFilter.option}”.`
                          : "No active candidates in this vacancy yet."}
                  </p>
                  <p className="mt-1 text-sm text-gray-400">
                    Document a candidate, select them, and assign this vacancy to
                    start the workflow.
                  </p>
                </div>
              )}

              {candidatePages > 1 && (
                <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3 text-sm sm:px-5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIds([]);
                      setPage((current) => Math.max(1, current - 1));
                    }}
                    disabled={page <= 1}
                    className="rounded-md border border-gray-200 px-3 py-1.5 font-medium text-gray-700 hover:border-gray-400 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-gray-500">
                    Page {page} of {candidatePages}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIds([]);
                      setPage((current) => Math.min(candidatePages, current + 1));
                    }}
                    disabled={page >= candidatePages}
                    className="rounded-md border border-gray-200 px-3 py-1.5 font-medium text-gray-700 hover:border-gray-400 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AdminLayout>
  );
}

function Loading({ label, compact = false }) {
  return (
    <div
      className={`flex items-center gap-2 text-sm text-gray-500 ${
        compact ? "px-5 py-10" : "py-10"
      }`}
    >
      <Loader2 size={17} className="animate-spin" />
      {label}
    </div>
  );
}

function EmptyState({ icon: Icon, title, body, href, action }) {
  return (
    <section className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
      <Icon className="mx-auto text-gray-300" size={28} />
      <h3 className="mt-3 font-semibold text-gray-900">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-gray-500">{body}</p>
      <Link
        href={href}
        className="mt-4 inline-flex text-sm font-medium text-gray-900 underline underline-offset-4"
      >
        {action}
      </Link>
    </section>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  note,
  onClick,
  selected = false,
}) {
  const inner = (
    <>
      <span className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-gray-400">
        <Icon size={15} />
        {label}
      </span>
      <span className="mt-2 block text-3xl font-semibold tracking-tight text-gray-900 tabular-nums">
        {value}
      </span>
      <span className="mt-1 block text-xs text-gray-500">{note}</span>
    </>
  );

  const className = `rounded-lg border p-4 text-left transition-colors ${
    selected
      ? "border-gray-900 bg-gray-50 ring-1 ring-gray-900"
      : "border-gray-100 bg-gray-50/80"
  } ${onClick ? "hover:border-gray-400" : ""}`;

  if (onClick) {
    return (
      <button
        type="button"
        aria-pressed={selected}
        onClick={onClick}
        className={className}
      >
        {inner}
      </button>
    );
  }

  return <div className={className}>{inner}</div>;
}

function CandidateTable({
  candidates,
  qatar,
  selectable,
  selectedIds,
  allSelected,
  onToggle,
  onToggleAll,
  onOpen,
}) {
  const columns = [
    "Candidate",
    "Passport",
    "Country",
    "DOFE entry",
    "Labour approval",
    "Visa / expiry",
    "MOFA",
    ...(qatar ? ["QVC", "MOL"] : []),
    "Flight",
    "Deployed",
  ];

  return (
    <>
      {/* Mobile: cards */}
      <div className="flex flex-col gap-2 p-3 md:hidden">
        {candidates.map((candidate) => {
          return (
            <div
              key={candidate.id}
              onClick={() => onOpen(candidate.id)}
              className="cursor-pointer rounded-lg border border-gray-200 p-3 active:bg-gray-50"
            >
              <div className="flex items-start gap-2">
                {selectable && (
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(candidate.id)}
                    onChange={() => onToggle(candidate.id)}
                    onClick={(event) => event.stopPropagation()}
                    aria-label={`Select ${candidate.name}`}
                    className="mt-1 h-4 w-4 shrink-0 rounded border-gray-300"
                  />
                )}
                <div className="flex min-w-0 flex-1 items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-gray-900">
                      {candidate.name}
                    </p>
                    <p className="text-xs text-gray-400">
                      {candidate.passportNumber || "No passport"} ·{" "}
                      {candidate.appliedCountry || "No country"} ·{" "}
                      {candidate.phone || "No phone"}
                    </p>
                  </div>
                  <VisaSummary
                    status={candidate.visaStatus}
                    expiry={candidate.visaExpiryDate}
                  />
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <MobileField label="DOFE entry">
                  <StatusPill value={candidate.dofeStatus} fallback="Not entered" />
                </MobileField>
                <MobileField label="Labour">
                  <StatusPill value={candidate.labourStatus} fallback="Not entered" />
                </MobileField>
                <MobileField label="MOFA">
                  <StatusPill value={candidate.mofaStatus} fallback="Not entered" />
                </MobileField>
                {qatar && (
                  <>
                    <MobileField label="QVC">
                      <StatusPill value={candidate.qvcStatus} fallback="Pending" />
                    </MobileField>
                    <MobileField label="MOL">
                      <StatusPill value={candidate.molStatus} fallback="Not entered" />
                    </MobileField>
                  </>
                )}
                <MobileField label="Flight">
                  <StatusPill value={candidate.flightStatus} fallback="Not flown" />
                </MobileField>
              </div>

              <div className="mt-3 border-t border-gray-100 pt-2 text-xs text-gray-400">
                Deployed: {formatDate(candidate.deploymentOn)}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop: table */}
      <div className="hidden overflow-x-auto md:block">
        <table
          className={`w-full text-left text-sm ${
            qatar ? "min-w-[1320px]" : "min-w-[1040px]"
          }`}
        >
          <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-400">
            <tr>
              {selectable && (
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={onToggleAll}
                    aria-label="Select all candidates on this page"
                    className="h-4 w-4 rounded border-gray-300"
                  />
                </th>
              )}
              {columns.map((heading) => (
                <th key={heading} className="whitespace-nowrap px-4 py-3 font-medium">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {candidates.map((candidate) => (
              <tr
                key={candidate.id}
                onClick={() => onOpen(candidate.id)}
                className="cursor-pointer hover:bg-gray-50"
              >
                {selectable && (
                  <td className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(candidate.id)}
                      onChange={() => onToggle(candidate.id)}
                      onClick={(event) => event.stopPropagation()}
                      aria-label={`Select ${candidate.name}`}
                      className="h-4 w-4 rounded border-gray-300"
                    />
                  </td>
                )}
                <td className="px-4 py-3">
                  <span className="block font-medium text-gray-900">
                    {candidate.name}
                  </span>
                  <span className="text-xs text-gray-400">
                    {candidate.phone || "No phone"}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                  {candidate.passportNumber || "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                  {candidate.appliedCountry || "—"}
                </td>
                <td className="px-4 py-3">
                  <StatusPill value={candidate.dofeStatus} fallback="Not entered" />
                </td>
                <td className="px-4 py-3">
                  <StatusPill value={candidate.labourStatus} fallback="Not entered" />
                </td>
                <td className="px-4 py-3">
                  <VisaSummary
                    status={candidate.visaStatus}
                    expiry={candidate.visaExpiryDate}
                  />
                </td>
                <td className="px-4 py-3">
                  <StatusPill value={candidate.mofaStatus} fallback="Not entered" />
                </td>
                {qatar && (
                  <>
                    <td className="px-4 py-3">
                      <StatusPill value={candidate.qvcStatus} fallback="Pending" />
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill value={candidate.molStatus} fallback="Not entered" />
                    </td>
                  </>
                )}
                <td className="px-4 py-3">
                  <StatusPill value={candidate.flightStatus} fallback="Not flown" />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                  {formatDate(candidate.deploymentOn)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function MobileField({ label, children }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-medium uppercase tracking-wide text-gray-400">
        {label}
      </p>
      <div className="mt-0.5">{children}</div>
    </div>
  );
}

function StatusPill({ value, fallback }) {
  const label = value || fallback;
  const key = normalise(label);

  if (!key) {
    return <span className="text-gray-400">—</span>;
  }

  const tone = DONE_VALUES.includes(key)
    ? "bg-emerald-50 text-emerald-700"
    : ["rejected", "unfit", "cancelled"].includes(key)
      ? "bg-rose-50 text-rose-700"
      : AMBER_VALUES.includes(key)
        ? "bg-amber-50 text-amber-700"
        : "bg-gray-100 text-gray-500";

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}
    >
      {label}
    </span>
  );
}

function VisaSummary({ status, expiry }) {
  const label = status || "Not applied";
  const info = visaExpiry(expiry);

  return (
    <span className="whitespace-nowrap">
      <StatusPill value={label} fallback="Not applied" />
      {info && (
        <span className={`ml-1 text-xs ${info.expired ? "font-medium text-red-600" : "text-gray-500"}`}>
          ({info.label})
        </span>
      )}
    </span>
  );
}



// Date-only strings are read as local dates so display and day counts don't
// drift by one in timezones behind UTC.
function parseDate(value) {
  if (!value) return null;
  const match = typeof value === "string" && value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = parseDate(value);
  if (!date) return "—";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function daysUntil(value) {
  const target = parseDate(value);
  if (!target) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400000);
}

function visaExpiry(value) {
  const days = daysUntil(value);
  if (days == null) return null;

  return {
    expired: days < 0,
    label: days < 0 ? "expired" : days === 0 ? "today" : `${days}d left`,
  };
}
