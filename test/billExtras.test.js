import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseBillStatus } from "../scripts/ingest/bills.mjs";
import { entities, easternDate, reportRows, reportUrl, relatedRows, cboRows, congressBillUrl } from "../lib/billExtras.js";

// Excerpt of real Bill Status elements (see the comment at the top of the file).
const xml = readFileSync(new URL("./fixtures/billstatus/extras-excerpt.xml", import.meta.url), "utf8");

test("CBO estimates: every item, title as published, date, link", () => {
  const { extras } = parseBillStatus(xml);
  assert.equal(extras.cbo.length, 2);
  const [a, b] = extras.cbo;
  assert.deepEqual([a.congress, a.bill_type, a.number, a.seq], [118, "hr", 2882, 0]);
  assert.equal(a.title, "H.R. 2882, Udall Foundation Reauthorization Act of 2023");
  assert.equal(a.pub_date, "2024-01-10");
  assert.equal(a.url, "https://www.cbo.gov/publication/59871");
  assert.equal(a.description, "As ordered reported by the House Committee on Natural Resources on November 15, 2023");
  // CBO's own titles arrive escaped twice ("&amp;#039;"): decoded.
  assert.match(b.title, /Relative to CBO's January 2025 Baseline$/);
  assert.equal(b.seq, 1);
});

test("CBO dates are Washington dates: a late-evening UTC time is the day before", () => {
  assert.equal(easternDate("2025-06-29T03:29:00Z"), "2025-06-28");
  assert.equal(easternDate("2024-01-10T18:25:00Z"), "2024-01-10");
  assert.equal(easternDate("2024-01-10"), "2024-01-10");
  assert.equal(easternDate(null), null);
});

test("no CBO estimate, no report, no related bills: empty lists, never an error", () => {
  const empty = parseBillStatus(`<billStatus><bill><congress>119</congress><type>HR</type><number>7</number><cboCostEstimates/><relatedBills></relatedBills></bill></billStatus>`);
  assert.deepEqual(empty.extras, { cbo: [], reports: [], related: [] });
});

test("committee reports: citation as printed, link from chamber, Congress and number", () => {
  const { extras } = parseBillStatus(xml);
  assert.equal(extras.reports.length, 1);
  assert.equal(extras.reports[0].citation, "H. Rept. 118-364");
  assert.deepEqual([extras.reports[0].report_chamber, extras.reports[0].report_congress, extras.reports[0].report_number], ["house", 118, 364]);
  assert.equal(extras.reports[0].url, "https://www.congress.gov/congressional-report/118th-congress/house-report/364");
  // Books and parts stay in the citation; the link goes to the report's number. Identical citations once.
  const rows = reportRows([{ citation: "H. Rept. 119-106,Book 1" }, { citation: "H. Rept. 119-106,Book 2" }, { citation: "H. Rept. 119-106,Book 2" }, { citation: "S. Rept. 118-188" }, { citation: "Something else" }], { congress: 119, bill_type: "hr", number: 1 });
  assert.deepEqual(rows.map((r) => r.citation), ["H. Rept. 119-106,Book 1", "H. Rept. 119-106,Book 2", "S. Rept. 118-188", "Something else"]);
  assert.equal(rows[2].url, reportUrl("senate", 118, 188));
  assert.equal(rows[2].url, "https://www.congress.gov/congressional-report/118th-congress/senate-report/188");
  assert.equal(rows[3].url, null);
  assert.equal(rows[3].report_chamber, null);
});

test("related bills: labels exactly as printed, in file order, every identifier kept", () => {
  const { extras } = parseBillStatus(xml);
  assert.equal(extras.related.length, 3);
  const [udall, legbranch, hres] = extras.related;
  assert.deepEqual([udall.related_congress, udall.related_type, udall.related_number], [118, "hr", 7684]);
  assert.equal(udall.title, "Udall Foundation Reauthorization Act of 2024");
  assert.equal(udall.latest_action_date, "2024-03-15");
  assert.deepEqual(udall.relationships, [{ type: "Related bill", identified_by: "CRS" }]);
  assert.deepEqual(legbranch.relationships, [{ type: "Related bill", identified_by: "House" }, { type: "Related bill", identified_by: "CRS" }]);
  // Type codes are lower-cased to match bills.bill_type; the label keeps the file's spelling.
  assert.deepEqual([hres.related_congress, hres.related_type, hres.related_number], [119, "hres", 580]);
  assert.deepEqual(hres.relationships, [{ type: "Procedurally related", identified_by: "House" }]);
  assert.deepEqual(extras.related.map((r) => r.seq), [0, 1, 2]);
});

test("a related bill of an unknown type or without a number is skipped, not guessed", () => {
  const rows = relatedRows([{ congress: "119", number: "5", type: "XYZ" }, { congress: "119", type: "HR" }, { congress: "119", number: "5", type: "S", title: "A &amp;amp; B" }], { congress: 119, bill_type: "hr", number: 1 });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].related_type, "s");
  assert.deepEqual(rows[0].relationships, []);
});

test("entities decode once; unknown ones stay", () => {
  assert.equal(entities("CBO&#039;s &amp; &quot;x&quot;"), `CBO's & "x"`);
  assert.equal(entities("&bogus; &#x41;"), "&bogus; A");
  assert.equal(entities(null), null);
});

test("cboRows skips an item with no title or no link", () => {
  assert.equal(cboRows([{ title: "x" }, { url: "https://www.cbo.gov/publication/1" }], { congress: 119, bill_type: "s", number: 1 }).length, 0);
});

test("Congress.gov bill links for other Congresses", () => {
  assert.equal(congressBillUrl(117, "hr", 3684), "https://www.congress.gov/bill/117th-congress/house-bill/3684");
  assert.equal(congressBillUrl(112, "sjres", 5), "https://www.congress.gov/bill/112th-congress/senate-joint-resolution/5");
});
