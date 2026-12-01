// Loads what the weekly-bill rule (lib/weeklyBill.js) needs and applies it in the browser: bills
// with a milestone since coverage began and the roll calls on bills and joint resolutions. No table or job of its own:
// the picks follow from the bill and vote records, so every visitor computes the same ones.
import { db } from "./db.js";
import { TYPES, weekEnd, lastCompletedWeek, weeklyPicks } from "../../lib/weeklyBill.js";
import { tr } from "./lang.js";

// Coverage starts with the 118th Congress (Jan 3, 2023); the Saturday-to-Friday week holding it began Dec 31, 2022.
export const FIRST_WEEK = "2022-12-31";
const PAGE = 1000;
// Only what the rule, the archive list and the home card need.
export const BILL_COLS = "congress,bill_type,number,title,short_title,introduced_date,reported_date,passed_house_date,failed_house_date,passed_senate_date,failed_senate_date,presented_date,vetoed_date,became_law_date,law_number";
const VOTE_COLS = "vote_id,chamber,voted_at,question,result,bill_congress,bill_type,bill_number";
const MILESTONES = ["became_law_date", "vetoed_date", "passed_house_date", "passed_senate_date", "failed_house_date", "failed_senate_date"];

export const todayEastern = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

async function paged(build) {
  const out = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build().range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return out;
  }
}

// Every week's pick since coverage began, newest first. A bill picked once is skipped in later weeks,
// so each pick depends on the ones before it and the whole record is read (two small column sets,
// a few thousand rows each). Kept for the visit, so moving between pages doesn't read it again.
let cached = null;
export function loadWeeklyPicks({ today = todayEastern() } = {}) {
  if (cached?.today === today) return cached.p;
  const p = (async () => {
    const latest = lastCompletedWeek(today);
    const to = weekEnd(latest);
    const or = MILESTONES.map((k) => `and(${k}.gte.${FIRST_WEEK},${k}.lte.${to})`).join(",");
    const [bills, votes] = await Promise.all([
      paged(() => db.from("bills").select(BILL_COLS).in("bill_type", TYPES).or(or).order("congress").order("bill_type").order("number")),
      paged(() => db.from("votes").select(VOTE_COLS).in("bill_type", TYPES).lte("voted_at", `${to}T23:59:59-05:00`).order("vote_id")),
    ]);
    const picks = weeklyPicks(bills, votes, { from: FIRST_WEEK, to: latest });
    return { latest, picks, current: picks.find((x) => x.pick) ?? null };
  })();
  p.catch(() => { cached = null; });
  cached = { today, p };
  return p;
}
export const loadCurrentPick = loadWeeklyPicks;

export const storyPath = (b) => `/bill-of-the-week/${b.congress}/${b.bill_type}/${b.number}`;

// "Nov 16–22, 2026" (or "Nov 30 – Dec 6, 2026") for a week starting on a Monday.
export function weekSpan(mon) {
  const end = weekEnd(mon);
  const d1 = new Date(`${mon}T12:00:00Z`), d2 = new Date(`${end}T12:00:00Z`);
  const loc = tr("en-US", "es-US");
  const m = (d) => d.toLocaleDateString(loc, { month: "short", timeZone: "UTC" });
  const days = d1.getUTCMonth() === d2.getUTCMonth() ? `${m(d1)} ${d1.getUTCDate()}–${d2.getUTCDate()}` : `${m(d1)} ${d1.getUTCDate()} – ${m(d2)} ${d2.getUTCDate()}`;
  return `${days}, ${d2.getUTCFullYear()}`;
}

// Why the rule picked it, in the words of the rule (lib/weeklyBill.js).
export function tierText(pick) {
  switch (pick.outcome ?? pick.tier) {
    case "law": return tr("became law", "se convirtió en ley");
    case "vetoed": return tr("was vetoed", "fue vetado");
    case "second": return tr("passed its second chamber", "fue aprobado por su segunda cámara");
    case "first": return tr("passed its first chamber on a roll-call vote", "fue aprobado por su primera cámara en votación nominal");
    default: return tr("failed a passage vote", "fue rechazado en una votación de aprobación");
  }
}
