export const normalise = (value) => String(value ?? "").trim().toLowerCase();

const FLOWN_VALUES = ["flown", "deployed"];
const LABOUR_DONE_VALUES = [
  "done",
  "approved",
  "attested",
  "completed",
  "cleared",
  "received",
];

export const isFlown = (candidate) =>
  FLOWN_VALUES.includes(normalise(candidate.flightStatus));

// A candidate joins the department pipeline only once selected. Flying them is
// the final step, so flown candidates leave the active workload.
export const isActive = (candidate) =>
  (candidate.interviewStatus
    ? normalise(candidate.interviewStatus) === "selected"
    : Boolean(candidate.isSelected)) && !isFlown(candidate);

// Every active candidate lands in exactly one bucket per stage, so the counters
// always add up to the active total. Unknown free-text values are treated as the
// furthest-progressed bucket rather than silently disappearing.
export const dofeStage = (candidate) => {
  const value = normalise(candidate.dofeStatus);
  if (!value || value === "not entered") return "Not entered";
  return value === "pending" ? "Pending" : "Entered";
};

export const labourStage = (candidate) => {
  const value = normalise(candidate.labourStatus);
  if (!value || value === "not entered") return "Not entered";
  if (["rejected", "refused", "declined"].includes(value)) return "Rejected";
  return LABOUR_DONE_VALUES.includes(value) ? "Approved" : "Pending";
};

const VISA_NOT_APPLIED = ["", "not applied", "not approved"];
const VISA_RECEIVED = ["received", "approved", "visa approved"];
const VISA_REJECTED = ["rejected", "refused", "declined"];

export const visaStage = (candidate) => {
  const value = normalise(candidate.visaStatus);
  if (VISA_RECEIVED.includes(value)) return "Received";
  if (VISA_REJECTED.includes(value)) return "Rejected";
  if (VISA_NOT_APPLIED.includes(value)) return "Not applied";
  return "Waiting";
};

const MOFA_ATTESTED = LABOUR_DONE_VALUES;
const MOFA_REJECTED = ["rejected", "refused", "declined"];
const MOFA_NOT_ENTERED = ["", "not entered"];

export const mofaStage = (candidate) => {
  const value = normalise(candidate.mofaStatus);
  if (MOFA_NOT_ENTERED.includes(value)) return "Not entered";
  if (MOFA_ATTESTED.includes(value)) return "Attested";
  if (MOFA_REJECTED.includes(value)) return "Rejected";
  return "Pending";
};

const QVC_CLEARED = ["cleared", "received", "done", "approved"];
const QVC_REVISIT = ["revisit required", "revisit", "revisit needed"];
const QVC_UNFIT = ["unfit", "rejected", "refused"];

export const qvcStage = (candidate) => {
  const value = normalise(candidate.qvcStatus);
  if (QVC_CLEARED.includes(value)) return "Cleared";
  if (QVC_REVISIT.includes(value)) return "Revisit Required";
  if (QVC_UNFIT.includes(value)) return "Unfit";
  return "Pending";
};

export const molStage = (candidate) => {
  const value = normalise(candidate.molStatus);
  if (MOFA_NOT_ENTERED.includes(value)) return "Not entered";
  if (MOFA_ATTESTED.includes(value)) return "Approved";
  if (MOFA_REJECTED.includes(value)) return "Rejected";
  return "Pending";
};

// QVC and MOL are Qatar-only requirements; the dashboard hides those cards for
// other destinations.
export const isQatar = (company) =>
  ["qa", "qatar"].includes(normalise(company?.country));

const ALL_STAGES = [
  {
    key: "dofe",
    field: "dofeStatus",
    label: "DOFE entry",
    helper: "Entry status for active applicants",
    options: ["Not entered", "Pending", "Entered"],
    group: dofeStage,
  },
  {
    key: "labour",
    field: "labourStatus",
    label: "Labour approval",
    helper: "Labour approval status",
    options: ["Not entered", "Pending", "Rejected", "Approved"],
    group: labourStage,
  },
  {
    key: "visa",
    field: "visaStatus",
    label: "Visa & deployment",
    helper: "Visa status for active applicants",
    options: ["Not applied", "Waiting", "Rejected", "Received"],
    group: visaStage,
  },
  {
    key: "mofa",
    field: "mofaStatus",
    label: "MOFA",
    helper: "Ministry attestation status",
    options: ["Not entered", "Pending", "Rejected", "Attested"],
    group: mofaStage,
  },
  {
    key: "qvc",
    field: "qvcStatus",
    label: "QVC",
    helper: "Qatar visa centre result",
    options: ["Pending", "Revisit Required", "Unfit", "Cleared"],
    group: qvcStage,
    qatarOnly: true,
  },
  {
    key: "mol",
    field: "molStatus",
    label: "MOL",
    helper: "Ministry of labour status",
    options: ["Not entered", "Pending", "Rejected", "Approved"],
    group: molStage,
    qatarOnly: true,
  },
];

export const stagesFor = (company) =>
  ALL_STAGES.filter((stage) => !stage.qatarOnly || isQatar(company));

// Kept for callers that only need the destination-independent stages.
export const STAGES = ALL_STAGES;
