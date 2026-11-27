import assert from "node:assert/strict";
import test from "node:test";

import {
  STAGES,
  dofeStage,
  isActive,
  isFlown,
  labourStage,
  molStage,
  mofaStage,
  qvcStage,
  stagesFor,
  visaStage,
} from "./stages.js";

test("only selected, non-flown candidates are active", () => {
  assert.equal(isActive({ isSelected: true, flightStatus: null }), true);
  assert.equal(isActive({ isSelected: false, flightStatus: null }), false);
  assert.equal(isActive({ interviewStatus: "Selected", flightStatus: null }), true);
  assert.equal(isActive({ interviewStatus: "Pending", isSelected: true }), false);
  assert.equal(isActive({ interviewStatus: "Not selected", isSelected: true }), false);
  assert.equal(isActive({ isSelected: true, flightStatus: "Flown" }), false);
  assert.equal(isActive({ isSelected: true, flightStatus: "deployed" }), false);
  assert.equal(isFlown({ flightStatus: "FLOWN" }), true);
  assert.equal(isFlown({ flightStatus: "Not flown" }), false);
});

test("every active candidate falls into exactly one bucket per stage", () => {
  const candidates = [
    { dofeStatus: null, labourStatus: null, visaStatus: null },
    { dofeStatus: "Not entered", labourStatus: "Pending", visaStatus: "Waiting" },
    { dofeStatus: "Pending", labourStatus: "Approved", visaStatus: "Received" },
    { dofeStatus: "Entered", labourStatus: "Rejected", visaStatus: "Rejected" },
    { dofeStatus: "Done", labourStatus: "approved", visaStatus: "received" },
  ];

  for (const stage of STAGES) {
    for (const candidate of candidates) {
      const matches = stage.options.filter(
        (option) => stage.group(candidate) === option,
      );
      assert.equal(matches.length, 1, `${stage.key} must have one bucket`);
    }

    const counted = stage.options.reduce(
      (total, option) =>
        total +
        candidates.filter((candidate) => stage.group(candidate) === option)
          .length,
      0,
    );
    assert.equal(counted, candidates.length, `${stage.key} counts must sum`);
  }
});

test("stage buckets normalise known and legacy values", () => {
  assert.equal(dofeStage({ dofeStatus: "" }), "Not entered");
  assert.equal(dofeStage({ dofeStatus: "pending" }), "Pending");
  assert.equal(dofeStage({ dofeStatus: "Entered" }), "Entered");
  assert.equal(dofeStage({ dofeStatus: "Done" }), "Entered");
  assert.equal(labourStage({ labourStatus: "" }), "Not entered");
  assert.equal(labourStage({ labourStatus: "Not entered" }), "Not entered");
  assert.equal(labourStage({ labourStatus: "Pending" }), "Pending");
  assert.equal(labourStage({ labourStatus: "Approved" }), "Approved");
  assert.equal(labourStage({ labourStatus: "Rejected" }), "Rejected");
  assert.equal(labourStage({ labourStatus: "Done" }), "Approved");
  assert.equal(visaStage({ visaStatus: "Received" }), "Received");
  assert.equal(visaStage({ visaStatus: "Not applied" }), "Not applied");
  assert.equal(visaStage({ visaStatus: "Waiting" }), "Waiting");
  assert.equal(visaStage({ visaStatus: "Rejected" }), "Rejected");
  assert.equal(visaStage({ visaStatus: null }), "Not applied");
  assert.equal(visaStage({ visaStatus: "Approved" }), "Received");
  assert.equal(visaStage({ visaStatus: "Under process" }), "Waiting");
  assert.equal(mofaStage({ mofaStatus: "" }), "Not entered");
  assert.equal(mofaStage({ mofaStatus: "Not entered" }), "Not entered");
  assert.equal(mofaStage({ mofaStatus: "Pending" }), "Pending");
  assert.equal(mofaStage({ mofaStatus: "Attested" }), "Attested");
  assert.equal(mofaStage({ mofaStatus: "Rejected" }), "Rejected");
  assert.equal(qvcStage({ qvcStatus: null }), "Pending");
  assert.equal(qvcStage({ qvcStatus: "Cleared" }), "Cleared");
  assert.equal(qvcStage({ qvcStatus: "Revisit Required" }), "Revisit Required");
  assert.equal(qvcStage({ qvcStatus: "Unfit" }), "Unfit");
  assert.equal(molStage({ molStatus: "" }), "Not entered");
  assert.equal(molStage({ molStatus: "Pending" }), "Pending");
  assert.equal(molStage({ molStatus: "Approved" }), "Approved");
  assert.equal(molStage({ molStatus: "Rejected" }), "Rejected");
});

test("QVC and MOL cards are Qatar-only", () => {
  const keys = (company) => stagesFor(company).map((stage) => stage.key);
  assert.deepEqual(keys({ country: "QA" }), [
    "dofe",
    "labour",
    "visa",
    "mofa",
    "qvc",
    "mol",
  ]);
  assert.deepEqual(keys({ country: "KW" }), ["dofe", "labour", "visa", "mofa"]);
  assert.deepEqual(keys(null), ["dofe", "labour", "visa", "mofa"]);
});

test("dashboard status options put positive results last", () => {
  const options = Object.fromEntries(STAGES.map(({ key, options }) => [key, options]));
  assert.deepEqual(options.visa, ["Not applied", "Waiting", "Rejected", "Received"]);
  assert.deepEqual(options.mofa, ["Not entered", "Pending", "Rejected", "Attested"]);
  assert.deepEqual(options.qvc, ["Pending", "Revisit Required", "Unfit", "Cleared"]);
  assert.deepEqual(options.mol, ["Not entered", "Pending", "Rejected", "Approved"]);
});
