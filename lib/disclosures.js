// Annual financial disclosure reports (stage 1: links only, no figures).
//   House: the Clerk's {year}FD.xml index. Verified Dec 9, 2026 by opening real filings from the 2024 index:
//     FilingType O = Annual Report (Aderholt, 10067693), A = Amendment Report (Conaway, 10071974),
//     H = New Filer Report (McClain Delaney, 10066122), T = Terminated Filer Report (Gallagher, 10059196).
//     Other codes in the index are not annual-report filings and are not stored: C candidate report, P periodic
//     transaction report (the trades job), X extension request, W withdrawal, D duplicate.
//     PDF: https://disclosures-clerk.house.gov/public_disc/financial-pdfs/{Year}/{DocID}.pdf (the same folder as the index zip).
//   Senate: eFD search with report_types "[7]" (annual reports, amendments and terminations are listed under it).
//     Each row's link text says what the filing is ("Annual Report for CY 2024", "... (Amendment 1)").
// Everything here is plain logic with no network, so it can be tested.

export const FROM_YEAR = 2023; // 118th Congress, as for the rest of the site

const HOUSE_KIND = { O: "annual", A: "amendment", H: "new_filer", T: "termination" };
// What the Clerk's own report calls each type (as printed on the filing's first page).
const HOUSE_PRINTED = { O: "Annual Report", A: "Amendment Report", H: "New Filer Report", T: "Terminated Filer Report" };

export const FILING_KINDS = ["annual", "amendment", "new_filer", "termination"];

// A House index row's FilingType -> { kind, printed } or null when it isn't an annual-report filing.
export function houseFilingKind(code) {
  const c = String(code ?? "").trim().toUpperCase();
  return HOUSE_KIND[c] ? { kind: HOUSE_KIND[c], code: c, printed: HOUSE_PRINTED[c] } : null;
}

export const houseDisclosureUrl = (year, docId) =>
  `https://disclosures-clerk.house.gov/public_disc/financial-pdfs/${year}/${docId}.pdf`;

// A Senate eFD row's link text -> { kind, year, printed } or null when it isn't one of the four.
// Amendments are listed under the same search as the original ("Annual Report for CY 2023 (Amendment 1)").
export function senateReportKind(title) {
  const printed = String(title ?? "").replace(/\s+/g, " ").trim();
  if (!printed) return null;
  const year = printed.match(/\bCY\s*(\d{4})\b/i)?.[1];
  let kind = null;
  if (/amendment/i.test(printed)) kind = "amendment";
  else if (/terminat/i.test(printed)) kind = "termination";
  else if (/new filer/i.test(printed)) kind = "new_filer";
  else if (/annual/i.test(printed)) kind = "annual";
  return kind ? { kind, year: year ? Number(year) : null, printed } : null;
}

const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");

// The House index lists staff and others beside members. The surname/state/district matcher (shared with the
// trades job) can't tell a staff member who shares a member's surname from the member, so a House match also needs
// the Clerk's "Hon." prefix or a first name that starts like one of the member's names. Senate rows are already
// limited to senators by the eFD's office column.
export function plausibleHouseMember(row, member) {
  if (/^hon/i.test(String(row.prefix ?? "").trim())) return true;
  const first = norm(row.first).slice(0, 3);
  if (!first || !member) return false;
  return [member.first_name, member.middle_name, member.nickname].some((n) => n && norm(n).startsWith(first));
}

// The calendar year whose annual report is the latest one whose due date (May 15 of the next year) has passed.
// Extensions run up to 90 days past that, so the statement on a member page is only "none on file as of <date>".
export function dueYear(todayIso) {
  const [y, m, d] = String(todayIso).slice(0, 10).split("-").map(Number);
  return m > 5 || (m === 5 && d > 15) ? y - 1 : y - 2;
}

// Did the member hold a seat at any point in this calendar year? Term end dates are the first day not served.
export function servedInYear(terms, year) {
  const start = `${year}-01-01`, end = `${year + 1}-01-01`;
  return (terms ?? []).some((t) => t.start_date < end && t.end_date > start);
}

// What a member page shows: every stored filing newest first by filing date (amendments as their own rows,
// with their own dates), and, when the member held a seat in the latest year whose report has come due, whether
// an annual report for that year is on file. Same rule for every member of both chambers.
export function disclosureView(rows, terms, todayIso) {
  const listed = [...(rows ?? [])]
    .filter((r) => FILING_KINDS.includes(r.filing_kind))
    .sort((a, b) => String(b.filed_date).localeCompare(String(a.filed_date)) || String(a.filing_id).localeCompare(String(b.filing_id)));
  const year = dueYear(todayIso);
  const expected = servedInYear(terms, year);
  const have = listed.some((r) => r.filing_kind === "annual" && Number(r.report_year) === year);
  return { listed, year, missing: expected && !have };
}
