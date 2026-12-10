import { test } from "node:test";
import assert from "node:assert/strict";
import { houseFilingKind, houseDisclosureUrl, senateReportKind, plausibleHouseMember, dueYear, servedInYear, disclosureView } from "../lib/disclosures.js";
import { memberMatcher } from "../scripts/ingest/trades.mjs";

test("House FilingType codes map to the four annual-report kinds, and nothing else does", () => {
  assert.deepEqual(houseFilingKind("O"), { kind: "annual", code: "O", printed: "Annual Report" });
  assert.equal(houseFilingKind("A").kind, "amendment");
  assert.equal(houseFilingKind("H").kind, "new_filer");
  assert.equal(houseFilingKind("T").kind, "termination");
  for (const c of ["C", "P", "X", "W", "D", "", null, undefined]) assert.equal(houseFilingKind(c), null, String(c));
});

test("House report PDFs sit in the year's folder under the DocID", () => {
  assert.equal(houseDisclosureUrl(2024, "10067693"), "https://disclosures-clerk.house.gov/public_disc/financial-pdfs/2024/10067693.pdf");
});

test("Senate report titles: kind and calendar year", () => {
  assert.deepEqual(senateReportKind("Annual Report for CY 2024"), { kind: "annual", year: 2024, printed: "Annual Report for CY 2024" });
  assert.deepEqual(senateReportKind("Annual Report for CY 2023 (Amendment 1)"), { kind: "amendment", year: 2023, printed: "Annual Report for CY 2023 (Amendment 1)" });
  assert.equal(senateReportKind("Termination Report for CY 2024").kind, "termination");
  assert.equal(senateReportKind("New Filer Report").kind, "new_filer");
  assert.equal(senateReportKind("New Filer Report").year, null);
  assert.equal(senateReportKind("  Annual  Report   for CY 2022 ").printed, "Annual Report for CY 2022");
  assert.equal(senateReportKind("Blind Trust Report"), null);
  assert.equal(senateReportKind(""), null);
});

test("a House match needs the Hon. prefix or a first name that fits (the index lists staff)", () => {
  const member = { first_name: "Robert", middle_name: "Brown", nickname: null };
  assert.equal(plausibleHouseMember({ prefix: "Hon.", first: "Whoever" }, member), true);
  assert.equal(plausibleHouseMember({ prefix: "", first: "Robert B." }, member), true);
  assert.equal(plausibleHouseMember({ prefix: "", first: "Bobby" }, { ...member, nickname: "Bobby" }), true);
  assert.equal(plausibleHouseMember({ prefix: "Ms.", first: "Dana" }, member), false);
  assert.equal(plausibleHouseMember({ prefix: "", first: "" }, member), false);
});

test("the year whose annual report has come due changes after May 15", () => {
  assert.equal(dueYear("2026-12-09"), 2025);
  assert.equal(dueYear("2026-05-16"), 2025);
  assert.equal(dueYear("2026-05-15"), 2024);
  assert.equal(dueYear("2027-01-04"), 2025);
  assert.equal(dueYear("2027-06-01"), 2026);
});

test("servedInYear: a seat held any part of the year counts; the end date is the first day not served", () => {
  const terms = [{ start_date: "2023-01-03", end_date: "2025-01-03" }];
  assert.equal(servedInYear(terms, 2024), true);
  assert.equal(servedInYear(terms, 2025), true);
  assert.equal(servedInYear(terms, 2026), false);
  assert.equal(servedInYear(terms, 2022), false);
});

const terms = [{ chamber: "house", start_date: "2025-01-03", end_date: "2027-01-03" }];
const annual = (year, filed, id) => ({ filing_id: id, report_year: year, filing_kind: "annual", filed_date: filed, source_url: "u" });

test("disclosureView: lists filings newest first, amendments as their own rows", () => {
  const rows = [annual(2025, "2026-05-10", "a"), { ...annual(2025, "2026-08-13", "b"), filing_kind: "amendment" }, annual(2024, "2025-05-12", "c")];
  const v = disclosureView(rows, terms, "2026-12-09");
  assert.deepEqual(v.listed.map((r) => r.filing_id), ["b", "a", "c"]);
  assert.equal(v.year, 2025);
  assert.equal(v.missing, false);
});

test("disclosureView: 'none on file' only for a member who served in the due year, and only an annual report fills it", () => {
  assert.equal(disclosureView([], terms, "2026-12-09").missing, true);
  assert.equal(disclosureView([{ ...annual(2025, "2026-06-01", "x"), filing_kind: "amendment" }], terms, "2026-12-09").missing, true);
  assert.equal(disclosureView([annual(2024, "2025-05-12", "y")], terms, "2026-12-09").missing, true);
  const left = [{ chamber: "house", start_date: "2021-01-03", end_date: "2025-01-03" }];
  assert.equal(disclosureView([], left, "2026-12-09").missing, true); // served early 2025
  const gone = [{ chamber: "house", start_date: "2021-01-03", end_date: "2024-06-01" }];
  assert.equal(disclosureView([], gone, "2026-12-09").missing, false);
  // same answer for either chamber and any party: nothing in the rule reads them
  assert.equal(disclosureView([], [{ chamber: "senate", start_date: "2025-01-03", end_date: "2031-01-03" }], "2026-12-09").missing, true);
});

test("disclosure matching: the same one-year-after-term window for both chambers", () => {
  const members = [{ bioguide_id: "H1", first_name: "Hana", last_name: "House" }, { bioguide_id: "S1", first_name: "Sam", last_name: "Senate" }];
  const t = [
    { bioguide_id: "H1", chamber: "house", state: "CA", district: 3, start_date: "2023-01-03", end_date: "2025-01-03" },
    { bioguide_id: "S1", chamber: "senate", state: "CA", district: null, start_date: "2019-01-03", end_date: "2025-01-03" },
  ];
  const m = memberMatcher(members, t);
  assert.equal(m.house("House", "CA03", "2025-12-31"), "H1");
  assert.equal(m.senate("Sam", "Senate", "2025-12-31"), "S1");
  assert.equal(m.house("House", "CA03", "2026-02-01"), null);
  assert.equal(m.senate("Sam", "Senate", "2026-02-01"), null);
});
