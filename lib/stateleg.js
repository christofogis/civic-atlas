// Matching state legislative districts between Open States ("3rd Suffolk", "Windsor-3-2", "039")
// and Geocodio's OCD division IDs ("ocd-division/country:us/state:ma/sldl:3rd_suffolk").
// Lowercase, ordinal words as numbers ("Third Suffolk" = "3rd Suffolk"; Massachusetts uses both),
// letters and digits only, leading zeros dropped from each number.
const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth",
  "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"];
const SUFFIX = (n) => (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");
export const districtKey = (s) => {
  if (s == null) return null;
  return String(s).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
    .map((w) => { const i = ORDINALS.indexOf(w); return i < 0 ? w : `${i + 1}${SUFFIX(i + 1)}`; })
    .map((w) => w.replace(/^0+(\d)/, "$1"))
    .join("");
};

// Geocodio's `stateleg` field -> { upper: [keys], lower: [keys] }, current districts only,
// largest overlap first. Nebraska's single chamber comes back as "senate".
export function stateDistrictsFromGeocodio(json) {
  const f = json?.results?.[0]?.fields?.state_legislative_districts;
  if (!f) return { upper: [], lower: [] };
  const keys = (list) => [...new Set((list ?? [])
    .filter((d) => !d.is_upcoming_state_legislative_district)
    .sort((a, b) => (b.proportion ?? 1) - (a.proportion ?? 1))
    .map((d) => districtKey((d.ocd_id ?? "").split(":").pop() || d.district_number))
    .filter(Boolean))];
  return { upper: keys(f.senate), lower: keys(f.house) };
}

// Statewide offices shown for every state. Open States lists these consistently; other elected
// statewide offices (treasurer, controller, ...) appear for only a few states, so they're left
// out until every state has them.
export const STATEWIDE = ["governor", "lt_governor", "attorney general", "secretary of state", "chief election officer"];

// The address's legislative districts with nobody listed in them (a vacancy, or a new member Open
// States hasn't added yet), so the lookup can say so instead of leaving the seat out. Only districts
// with no one at all are reported; Nebraska's (and D.C.'s) single chamber is "legislature".
export function emptySeats(st, officials, districts) {
  const upperType = st === "NE" || st === "DC" ? "legislature" : "upper";
  const held = (types, key) => (officials ?? []).some((o) => types.includes(o.type) && districtKey(o.district) === key);
  return [
    ...(districts?.upper ?? []).filter((k) => !held(["upper", "legislature"], k)).map((key) => ({ type: upperType, key })),
    ...(districts?.lower ?? []).filter((k) => !held(["lower"], k)).map((key) => ({ type: "lower", key })),
  ];
}

// A state role covers a day from its start through the day before its end. Open States' end date
// for statewide offices is the day the next term begins (Newsom 2019 term: ends 2023-01-02, the
// day the 2023 term starts), and for legislators sometimes that day, sometimes the day before;
// treating it as the first day not served never shows someone past their term, at worst a day early.
export const isCurrentStateRole = (r, today) =>
  (!r.start_date || r.start_date <= today) && (!r.end_date || r.end_date > today);

// First Monday in December of a year, YYYY-MM-DD.
export function firstMondayOfDecember(year) {
  const dec1 = new Date(Date.UTC(year, 11, 1)).getUTCDay();
  return `${year}-12-${String(1 + ((8 - dec1) % 7)).padStart(2, "0")}`;
}

// ---- Dates for term rules. All UTC, YYYY-MM-DD. `y` is the year of the November general election.
const ymd = (d) => d.toISOString().slice(0, 10);
const plusDays = (s, n) => ymd(new Date(Date.parse(`${s}T00:00:00Z`) + n * 864e5));
// The nth given weekday (0 = Sunday) of a month (1-12).
export function nthWeekday(year, month, weekday, n) {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return ymd(new Date(Date.UTC(year, month - 1, 1 + ((weekday - first + 7) % 7) + 7 * (n - 1))));
}
// Election day: the Tuesday after the first Monday in November.
export const electionDay = (y) => plusDays(nthWeekday(y, 11, 1, 1), 1);
const firstMondayJan = (y) => nthWeekday(y + 1, 1, 1, 1);
const MON = 1, TUE = 2, WED = 3;
const R = {
  dayOfElection: (y) => electionDay(y),
  dayAfterElection: (y) => plusDays(electionDay(y), 1),
  mondayAfterElection: (y) => plusDays(electionDay(y), 6),
  fifteenthDayAfterElection: (y) => plusDays(electionDay(y), 15),
  dec1: (y) => `${y}-12-01`,
  firstWedDec: (y) => nthWeekday(y, 12, WED, 1),
  dayBeforeFirstWedDec: (y) => plusDays(nthWeekday(y, 12, WED, 1), -1),
  jan1: (y) => `${y + 1}-01-01`,
  firstMonJan: firstMondayJan,
  firstTueJan: (y) => nthWeekday(y + 1, 1, TUE, 1),
  firstWedJan: (y) => nthWeekday(y + 1, 1, WED, 1),
  wedAfterFirstMonJan: (y) => plusDays(firstMondayJan(y), 2),
  secondMonJan: (y) => nthWeekday(y + 1, 1, MON, 2),
  secondTueJan: (y) => nthWeekday(y + 1, 1, TUE, 2),
  secondWedJan: (y) => nthWeekday(y + 1, 1, WED, 2),
  thirdTueJan: (y) => nthWeekday(y + 1, 1, TUE, 3),
};

// ---- Which seats were on the ballot in a year.
const num = (d) => parseInt(String(d ?? "").replace(/^\D+/, ""), 10);   // "4a" (a subdistrict) -> 4
const every2 = (y) => y % 2 === 0;
const gubernatorial = (y) => y % 4 === 2;     // 2022, 2026, ...
const presidential = (y) => y % 4 === 0;      // 2024, 2028, ...
// Halves by district number: even-numbered districts in years where `evenWhen(y)`, odd in the others.
const evenOddBy = (evenWhen) => (d, y) => every2(y) && !Number.isNaN(num(d)) && (num(d) % 2 === 0) === evenWhen(y);

// A state's calendar from per-chamber rules: { lower: [up(d, y), start(y)], upper: [...] }.
const chambers = (rules, extra) => ({
  ...extra,
  up: (type, district, year) => !!rules[type] && rules[type][0](district, year),
  termStart: (year, type) => rules[type]?.[1](year) ?? null,
});
const all = (when = every2) => (d, y) => when(y);

// Legislative term calendars, for states whose Open States records give no end dates for the
// sitting members' terms (re-elected members keep one open-ended role; most departing members get
// an end date only once the repository is updated after the term starts). Only states listed here
// are checked against a calendar; everywhere else, end dates in the data decide. Add a state only
// with the constitutional or statutory rule cited, and only a chamber where the law says which seats
// are on each ballot (staggered senates divided by lot or by each redistricting plan are left out).
// Each start rule was also checked against the start dates Open States gave the 2022 and 2024
// terms (Dec 17, 2026), so a chamber Open States has updated is recognized as updated. Left out
// because the law and those dates disagree or the law is unclear: AR, AZ, SD. Not checked: CO and
// IL senates, and every senate divided by lot or by plan (AK, AR, CO, DE, HI, IA, IL, IN, KY, MT,
// NV, OH, OR, PA, TX, UT, WA, WV, WY). Roster links only where the page was opened and is the
// chamber's member list (Dec 17, 2026); a seat without one shows no roster link.
export const TERM_CALENDARS = {
  // California Constitution, Article IV, section 2(a): 80 Assembly members elected every two years;
  // 40 Senators for four-year terms, 20 beginning every two years (even-numbered districts in
  // gubernatorial years such as 2026, odd-numbered in presidential years such as 2024); terms
  // "commence on the first Monday in December next following" the election.
  CA: {
    source: "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=CONS&sectionNum=SEC.%202.&article=IV",
    roster: { lower: "https://www.assembly.ca.gov/assemblymembers", upper: "https://www.senate.ca.gov/senators" },
    up: (type, district, year) => year % 2 === 0 && (type === "lower" ||
      (type === "upper" && /^\d+$/.test(district ?? "") && Number(district) % 2 === (year % 4 === 2 ? 0 : 1))),
    termStart: firstMondayOfDecember,
  },
  AL: chambers({ lower: [all(gubernatorial), R.dayAfterElection], upper: [all(gubernatorial), R.dayAfterElection] }, {
    source: "https://alaleg.gov/files/pdf/lsa/proposed-constitution/2022-constitution-statewide.pdf",   // Ala. Const. 2022, § 46(a)
    roster: {} }),
  AK: chambers({ lower: [all(), R.thirdTueJan] }, {
    source: "https://akleg.gov/docs/pdf/Alaska_Constitution.pdf",   // Alaska Const. art. II, § 3; AS 24.05.080
    roster: {} }),
  // Earliest legal start, where the law and Open States' dates differ (#25). A seat then shows "new term
  // began; updating" from that date until Open States lists the new term, never the previous holder.
  // Ariz. Const. art. IV, pt. 2, § 21: two-year terms, the first ending "the first Monday in January,
  // 1913", so terms run from the first Monday in January; the session opens the second Monday
  // (A.R.S. § 41-1101), the date Open States gives. Both chambers are elected whole every two years.
  AZ: chambers({ lower: [all(), R.firstMonJan], upper: [all(), R.firstMonJan] }, {
    source: "https://www.azleg.gov/const/4/21.p2.htm",
    roster: {} }),
  // Arkansas stays off: Ark. Const. art. 8, § 6 dates senators' terms (January 1) but says nothing of the
  // House's, and the Senate's 2-4-4 terms are set by lot; its seats keep the end-date rule.
  // Colo. Const. art. V, § 7: terms begin when the first regular session convenes, "not later than the
  // second Wednesday of January"; 2027's convening (Jan 11) is in the General Assembly's deadline schedule.
  CO: chambers({ lower: [all(), (y) => ({ 2026: "2027-01-11" })[y] ?? R.secondWedJan(y)] }, {
    source: "https://content.leg.colorado.gov/sites/default/files/deadline-schedule2027-accessible.pdf",
    roster: { lower: "https://leg.colorado.gov/legislators" } }),
  CT: chambers({ lower: [all(), R.wedAfterFirstMonJan], upper: [all(), R.wedAfterFirstMonJan] }, {
    source: "https://portal.ct.gov/sots/register-manual/section-i/constitution-of-the-state-of-connecticut",   // art. III, § 10
    roster: {} }),
  DE: chambers({ lower: [all(), R.dayAfterElection] }, {
    source: "https://delcode.delaware.gov/constitution/constitution-03.html",   // art. II, § 3(e)
    roster: {} }),
  // § 100.041, Fla. Stat.: terms begin upon election; senators from odd-numbered districts are elected
  // in years that are multiples of 4, even-numbered ones in the other even years.
  FL: chambers({ lower: [all(), R.dayOfElection], upper: [evenOddBy((y) => !presidential(y)), R.dayOfElection] }, {
    source: "https://flsenate.gov/laws/statutes/2024/100.041",
    roster: { upper: "https://www.flsenate.gov/Senators/" } }),
  // Ga. Const. art. III, § II, ¶ V(a) and § IV, ¶ I: members serve until the next General Assembly
  // convenes, on the second Monday in January.
  GA: chambers({ lower: [all(), R.secondMonJan], upper: [all(), R.secondMonJan] }, {
    source: "https://sos.ga.gov/sites/default/files/2023-08/Georgia%20Constitution%20-%20Electronic%20Version%20-%20January%2C%202023.pdf",
    roster: {} }),
  HI: chambers({ lower: [all(), R.dayOfElection] }, {
    source: "https://data.capitol.hawaii.gov/hrscurrent/Vol01_Ch0001-0042F/05-CONST/CONST_0003-0004.htm",   // art. III, § 4
    roster: {} }),
  IA: chambers({ lower: [all(), R.jan1] }, {
    source: "https://www.legis.iowa.gov/docs/publications/icnst/402726.pdf",   // art. III, § 3
    roster: {} }),
  ID: chambers({ lower: [all(), R.dec1], upper: [all(), R.dec1] }, {
    source: "https://legislature.idaho.gov/statutesrules/idconst/ArtIII/Sect3",
    roster: {} }),
  // Ill. Const. art. IV, § 5(a): the General Assembly convenes on the second Wednesday of January;
  // the House's two-year term runs from one convening to the next.
  IL: chambers({ lower: [all(), R.secondWedJan] }, {
    source: "https://lrb.ilga.gov/Commission/lrb/con4.htm",
    roster: {} }),
  IN: chambers({ lower: [all(), R.dayAfterElection] }, {
    source: "https://www.in.gov/history/about-indiana-history-and-trivia/explore-indiana-history-by-topic/indiana-documents-leading-to-statehood/constitution-of-1851/article-4-legislative/",   // art. 4, § 3
    roster: {} }),
  // Kan. Const. art. 2, § 2: terms begin the second Monday of January; the whole Senate is elected in
  // presidential years.
  KS: chambers({ lower: [all(), R.secondMonJan], upper: [all(presidential), R.secondMonJan] }, {
    source: "https://ksrevisor.gov/kanconst/093_002_0002.html",
    roster: {} }),
  KY: chambers({ lower: [all(), R.jan1] }, {
    source: "https://apps.legislature.ky.gov/Law/Constitution/Constitution/ViewConstitution?rsn=34",   // §§ 30, 31
    roster: {} }),
  MA: chambers({ lower: [all(), R.firstWedJan], upper: [all(), R.firstWedJan] }, {
    source: "https://malegislature.gov/laws/constitution",   // amend. art. LXXXII
    roster: { upper: "https://malegislature.gov/Legislators/Members/Senate" } }),
  MD: chambers({ lower: [all(gubernatorial), R.secondWedJan], upper: [all(gubernatorial), R.secondWedJan] }, {
    source: "https://msa.maryland.gov/msa/mdmanual/43const/html/03art3.html",   // art. III, §§ 6, 7
    roster: {} }),
  // Me. Const. art. IV: two years "from the day next preceding the first Wednesday in December".
  ME: chambers({ lower: [all(), R.dayBeforeFirstWedDec], upper: [all(), R.dayBeforeFirstWedDec] }, {
    source: "https://lldc.mainelegislature.org/Open/Const/Versions/MeConst_2013.pdf",
    roster: { lower: "https://legislature.maine.gov/house/MemberProfiles/List" } }),
  MI: chambers({ lower: [all(), R.jan1], upper: [all(gubernatorial), R.jan1] }, {
    source: "https://legislature.mi.gov/documents/mcl/pdf/MCL-ARTICLE-XI-2.pdf",   // art. XI, § 2; art. IV, §§ 2, 3
    roster: {} }),
  // Minn. Stat. § 204D.02: terms begin the first Monday in January of the odd-numbered year. The Senate
  // is elected on a 4-4-2 cycle around each census: 2020 (2 years), 2022, 2026, 2030 (2 years), 2032.
  MN: chambers({ lower: [all(), R.firstMonJan], upper: [(d, y) => [2020, 2022, 2026, 2030, 2032].includes(y), R.firstMonJan] }, {
    source: "https://www.revisor.mn.gov/statutes/2024/cite/204D.02/pdf",
    roster: {} }),
  // Mo. Const. art. III, §§ 11, 20: members take office when the General Assembly meets, the first
  // Wednesday after the first Monday in January; even-numbered Senate districts in midterm years.
  MO: chambers({ lower: [all(), R.wedAfterFirstMonJan], upper: [evenOddBy(gubernatorial), R.wedAfterFirstMonJan] }, {
    source: "https://revisor.mo.gov/main/OneSection.aspx?section=III+++20",
    roster: {} }),
  // MCA 5-2-102: the first Monday of January. (In a year whose January 1 is a Monday the statute has an
  // exception not checked here, so no date is given for those years: 2028's election, for one.)
  MT: chambers({ lower: [all(), (y) => (R.firstMonJan(y).endsWith("-01-01") ? null : R.firstMonJan(y))] }, {
    source: "https://archive.legmt.gov/bills/mca/title_0050/chapter_0020/part_0010/section_0020/0050-0020-0010-0020.html",
    roster: {} }),
  NC: chambers({ lower: [all(), R.jan1], upper: [all(), R.jan1] }, {
    source: "https://ncleg.gov/Laws/Constitution/Article2",   // art. II, § 9
    roster: {} }),
  // N.D. Const. art. IV, § 7 (December 1) and N.D. Cent. Code § 54-03-01.15: odd-numbered districts
  // elect both chambers in 2022, 2026, ...; even-numbered ones in 2024, 2028, ...
  ND: chambers({ lower: [evenOddBy(presidential), R.dec1], upper: [evenOddBy(presidential), R.dec1] }, {
    source: "https://ndlegis.gov/api/constit/a04.pdf",
    roster: {} }),
  // Neb. Rev. Stat. § 32-508: even-numbered districts in 1994 and every four years after; members are
  // sworn in when the Legislature convenes (art. III, § 10), the first Wednesday after the first Monday.
  NE: chambers({ legislature: [evenOddBy(gubernatorial), R.wedAfterFirstMonJan] }, {
    source: "https://nebraskalegislature.gov/laws/statutes.php?statute=32-508",
    roster: { legislature: "https://nebraskalegislature.gov/senators/senator_list.php" } }),
  // N.H. Const. pt. II, art. 3; RSA 14:2-b: the General Court dissolves at 12:01 a.m. on the first
  // Wednesday of December in even years, and the new one assembles that day.
  NH: chambers({ lower: [all(), R.firstWedDec], upper: [all(), R.firstWedDec] }, {
    source: "https://gc.nh.gov/rsa/html/I/14/14-2-b.htm",
    roster: {} }),
  NM: chambers({ lower: [all(), R.jan1], upper: [all(presidential), R.jan1] }, {
    source: "https://www.nmlegis.gov/sessions/20%20Regular/Amendments_In_Context/HJR08.pdf",   // art. XX, § 3
    roster: {} }),
  NV: chambers({ lower: [all(), R.dayAfterElection] }, {
    source: "https://leg.state.nv.us/const/nvconst.html",   // art. 4, § 3
    roster: { lower: "https://www.leg.state.nv.us/App/Legislator/A/Assembly/Current" } }),
  NY: chambers({ lower: [all(), R.jan1], upper: [all(), R.jan1] }, {
    source: "https://www.nysenate.gov/legislation/laws/CNS/A13S4",   // art. XIII, § 4
    roster: {} }),
  OH: chambers({ lower: [all(), R.jan1] }, {
    source: "https://codes.ohio.gov/ohio-constitution/section-2.2",
    roster: {} }),
  // 14 O.S. §§ 145, 80.35.14: terms begin the fifteenth day after the general election; even-numbered
  // Senate districts in 2026, odd-numbered in 2024.
  OK: chambers({ lower: [all(), R.fifteenthDayAfterElection], upper: [evenOddBy(gubernatorial), R.fifteenthDayAfterElection] }, {
    source: "https://oklahoma.gov/content/dam/ok/en/elections/terms-of-office/2024-terms-of-office.pdf",
    roster: {} }),
  OR: chambers({ lower: [all(), R.secondMonJan] }, {
    source: "https://www.oregonlegislature.gov/bills_laws/Pages/ORConst.aspx",   // art. IV, § 4
    roster: {} }),
  PA: chambers({ lower: [all(), R.dec1] }, {
    source: "https://www.palegis.us/statutes/consolidated/view-statute?iFrame=true&ttl=0&txtType=HTM",   // art. II, § 2
    roster: {} }),
  RI: chambers({ lower: [all(), R.firstTueJan], upper: [all(), R.firstTueJan] }, {
    source: "https://rilegislature.gov/riconstitution/Constitution/ConstFull.aspx",   // art. IV, § 1
    roster: {} }),
  // S.C. Const. art. III, §§ 6, 10: terms begin the Monday after the election; the whole Senate is
  // elected in presidential years.
  SC: chambers({ lower: [all(), R.mondayAfterElection], upper: [all(presidential), R.mondayAfterElection] }, {
    source: "https://www.scstatehouse.gov/scconstitution/A03.pdf",
    roster: {} }),
  // SDCL § 3-1-2: state, district and county officers enter on their duties on the first Monday of January
  // after their election or within twenty days (a state officer may instead start the Saturday before the
  // second Tuesday); the earliest legal start is used. Open States gives the session's opening (second
  // Tuesday). Both chambers are elected whole every two years (S.D. Const. art. III, § 2).
  SD: chambers({ lower: [all(), R.firstMonJan], upper: [all(), R.firstMonJan] }, {
    source: "https://sdlegislature.gov/api/Statutes/3-1-2.html?all=true",
    roster: {} }),
  // Tenn. Const. art. II, § 3: terms run from the day of the general election; even-numbered Senate
  // districts in 1966 and every four years after.
  TN: chambers({ lower: [all(), R.dayOfElection], upper: [evenOddBy(gubernatorial), R.dayOfElection] }, {
    source: "https://www.tn.gov/content/dam/tn/attorneygeneral/documents/ops/2008/op08-173.pdf",
    roster: {} }),
  TX: chambers({ lower: [all(), R.secondTueJan] }, {
    source: "https://tlc.texas.gov/docs/legref/TxConst.pdf",   // art. III, § 4; Gov't Code § 301.001
    roster: {} }),
  UT: chambers({ lower: [all(), R.jan1] }, {
    source: "https://le.utah.gov/xcode/ArticleVI/UC_AVI_1800010118000101.pdf",   // art. VI, § 3
    roster: {} }),
  VT: chambers({ lower: [all(), R.wedAfterFirstMonJan], upper: [all(), R.wedAfterFirstMonJan] }, {
    source: "https://legislature.vermont.gov/statutes/constitution-of-the-state-of-vermont/",   // ch. II, § 46
    roster: {} }),
  WA: chambers({ lower: [all(), R.secondMonJan] }, {
    source: "https://app.leg.wa.gov/RCW/default.aspx?cite=44.04.021",
    roster: {} }),
  // Wis. Stat. § 13.02(1): the legislature convenes on the first Monday of January of odd-numbered years
  // (January 3 if that Monday is the 1st or 2nd); senators alternate between odd- and even-numbered
  // districts (art. IV, § 5), odd in 2024, even in 2026.
  WI: chambers({ lower: [all(), (y) => { const m = R.firstMonJan(y); return m <= `${y + 1}-01-02` ? `${y + 1}-01-03` : m; }],
    upper: [evenOddBy(gubernatorial), (y) => { const m = R.firstMonJan(y); return m <= `${y + 1}-01-02` ? `${y + 1}-01-03` : m; }] }, {
    source: "https://docs.legis.wisconsin.gov/statutes/statutes/13/_73?up=1",
    roster: {} }),
  WV: chambers({ lower: [all(), R.dec1] }, {
    source: "https://code.wvlegislature.gov/west-virginia-constitution",   // art. IV, § 7
    roster: {} }),
  WY: chambers({ lower: [all(), R.firstMonJan] }, {
    source: "https://sos.wyo.gov/Forms/Publications/WYConstitution.pdf",   // art. 3, § 5
    roster: {} }),
};

// The most recent day, on or before `today`, a new term began in this seat by the state's
// calendar; null for states without one.
export function calendarTermStart(state, type, district, today) {
  const cal = TERM_CALENDARS[state];
  if (!cal) return null;
  const key = districtKey(district);
  const y = Number(today.slice(0, 4));
  for (let year = y; year >= y - 4; year--) {
    if (!cal.up(type, key, year)) continue;
    const start = cal.termStart(year, type);
    if (start && start <= today) return start;
  }
  return null;
}

export const rosterFor = (state, type) => TERM_CALENDARS[state]?.roster?.[type] ?? null;

const daysBefore = (s, n) => new Date(Date.parse(`${s}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10);
// Open States sometimes dates a new term a day or two before its legal start (election day where the
// law says the day after). A role starting this many days before the term start counts as the new term.
export const TERM_SLACK_DAYS = 3;
export const termSince = (termStart) => daysBefore(termStart, TERM_SLACK_DAYS);

// Who to show in each legislative seat of an address on `today`, from Open States roles.
//   roles: [{ id, name, party, active, type, district, district_key, start_date, end_date }]
//          every role (past and present) in the address's districts
//   refreshed: Set of `${type}|${termStart}` for chambers where Open States lists anyone whose
//          role began on or after that term start (the repository has been updated for the new term)
// Returns holders (role rows) and, for a seat whose term has ended with no newer record,
// { updating: true, type, district, term_began | term_ended, roster }: never the previous holder.
// A seat on a term calendar whose new term has begun shows its listed holder only once that
// chamber has been updated in Open States; a re-elected member keeps their earlier role there.
export function resolveLegislativeSeats({ state, today, roles, refreshed = new Set() }) {
  const seats = new Map();
  for (const r of roles ?? []) {
    const k = `${r.type}|${r.district_key ?? districtKey(r.district)}`;
    if (!seats.has(k)) seats.set(k, []);
    seats.get(k).push(r);
  }
  const out = [];
  for (const list of seats.values()) {
    const { type, district } = list[0];
    const active = list.filter((r) => r.active !== false && isCurrentStateRole(r, today));
    const termBegan = calendarTermStart(state, type, district, today);
    if (termBegan) {
      // Once Open States lists the new term anywhere in the chamber, every active role is current:
      // re-elected members keep their earlier role. (This comes first: in a district with several
      // members, one newly listed member mustn't hide the re-elected ones.)
      if (active.length && refreshed.has(`${type}|${termBegan}`)) { out.push(...active); continue; }
      const fresh = active.filter((r) => r.start_date && r.start_date >= termSince(termBegan));
      if (fresh.length) { out.push(...fresh); continue; }
      // Nobody on record at all, long after the term began: leave it to the empty-seat notice.
      if (!active.length && !list.some((r) => r.end_date && r.end_date >= daysBefore(termBegan, 30))) continue;
      out.push({ id: null, name: "", party: null, type, district, updating: true, term_began: termBegan, roster: rosterFor(state, type) });
      continue;
    }
    out.push(...active);
    // A role that ended in the last 120 days with no one starting in the seat since: updating.
    // (Several members can share a district, as in New Hampshire, so this is per ended role.)
    const since = daysBefore(today, 120);
    for (const r of list) {
      if (!r.end_date || r.end_date > today || r.end_date < since) continue;
      if (active.some((a) => a.start_date && a.start_date >= daysBefore(r.end_date, 30))) continue;
      out.push({ id: null, name: "", party: null, type, district, updating: true, term_ended: r.end_date, roster: rosterFor(state, type) });
    }
  }
  return out;
}

// The chamber-and-term-start pairs to check for `refreshed`, for the seats of an address.
export function calendarChecks(state, seats, today) {
  const out = new Map();
  for (const { type, district } of seats) {
    const t = calendarTermStart(state, type, district, today);
    if (t) out.set(`${type}|${t}`, { type, termStart: t, since: termSince(t) });
  }
  return [...out.values()];
}

// A listed role whose seat began a new term by the state's calendar after the role started, in a
// chamber Open States hasn't updated since: the day the new term began, else null.
export function calendarStale(state, role, today, refreshed = new Set()) {
  const t = calendarTermStart(state, role.type, role.district, today);
  if (!t || (role.start_date && role.start_date >= termSince(t)) || refreshed.has(`${role.type}|${t}`)) return null;
  return t;
}
