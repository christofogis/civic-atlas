// Loads what the weekly-bill rule (lib/weeklyBill.js) needs and applies it in the browser: the
// bills with a milestone in the window and the roll calls on them. No table or job of its own:
// the picks follow from the bill and vote records, so every visitor computes the same ones.
import { db } from "./db.js";
import { TYPES, weekOf, weekEnd, lastCompletedWeek, weeklyPicks } from "../../lib/weeklyBill.js";
import { tr } from "./lang.js";

// Coverage starts with the 118th Congress (Jan 3, 2023); its first full week began Jan 2.
export const FIRST_WEEK = "2023-01-02";
const PAGE = 1000;
export const BILL_COLS = "congress,bill_type,number,title,short_title,introduced_date,reported_date,passed_house_date,failed_house_date,passed_senate_date,failed_senate_date,presented_date,vetoed_date,became_law_date,law_number,source_url";
const VOTE_COLS = "vote_id,chamber,voted_at,question,description,result,yea_total,nay_total,source_url,bill_congress,bill_type,bill_number";
const MILESTONES = ["became_law_date", "vetoed_date", "passed_house_date", "passed_senate_date", "failed_house_date", "failed_senate_date"];

export const todayEastern = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

async function paged(build) {
  const out = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build().range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return out;
  }
}

// Roll calls on these bills, any date: a bill that became law this week may have had its
// recorded vote long before.
async function votesFor(bills) {
  const groups = new Map();
  for (const b of bills) {
    const g = `${b.congress}|${b.bill_type}`;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(b.number);
  }
  const filters = [];
  for (const [g, ns] of groups) {
    const [c, t] = g.split("|");
    const sorted = [...new Set(ns)].sort((a, z) => a - z);
    for (let i = 0; i < sorted.length; i += 120) filters.push(`and(bill_congress.eq.${c},bill_type.eq.${t},bill_number.in.(${sorted.slice(i, i + 120).join(",")}))`);
  }
  const out = [];
  for (let i = 0; i < filters.length; i += 6) {
    out.push(...await paged(() => db.from("votes").select(VOTE_COLS).or(filters.slice(i, i + 6).join(",")).order("vote_id")));
  }
  return out;
}

// The picks for the `weeks` completed weeks up to the last one (newest first). weeks = "all" reads
// every week since coverage began.
export async function loadWeeklyPicks({ weeks = 8, today = todayEastern() } = {}) {
  const latest = lastCompletedWeek(today);
  const first = weeks === "all" ? FIRST_WEEK : addDays(latest, -7 * (weeks - 1));
  const from = weekOf(first), to = weekEnd(latest);
  const or = MILESTONES.map((k) => `and(${k}.gte.${from},${k}.lte.${to})`).join(",");
  const bills = await paged(() => db.from("bills").select(BILL_COLS).in("bill_type", TYPES).or(or).order("congress").order("bill_type").order("number"));
  const votes = weeks === "all"
    ? await paged(() => db.from("votes").select(VOTE_COLS).in("bill_type", TYPES).order("vote_id"))
    : await votesFor(bills);
  return { latest, from, picks: weeklyPicks(bills, votes, { from, to: latest }), votes };
}

// The current pick: the newest completed week that has one. Looks back two months first, then
// (after a long recess) through the whole record.
export async function loadCurrentPick(today = todayEastern()) {
  let r = await loadWeeklyPicks({ weeks: 8, today });
  if (!r.picks.some((p) => p.pick)) r = await loadWeeklyPicks({ weeks: "all", today });
  return { ...r, current: r.picks.find((p) => p.pick) ?? null };
}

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
  const b = pick.bill;
  switch (pick.tier) {
    case "law": return b.became_law_date && b.became_law_date >= pick.week && b.became_law_date <= weekEnd(pick.week)
      ? tr("became law", "se convirtió en ley") : tr("was vetoed", "fue vetado");
    case "second": return tr("passed its second chamber", "fue aprobado por su segunda cámara");
    case "first": return tr("passed its first chamber on a roll-call vote", "fue aprobado por su primera cámara en votación nominal");
    default: return tr("failed a passage vote", "fue rechazado en una votación de aprobación");
  }
}
