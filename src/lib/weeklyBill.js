// "This week's bill" for the home card and the story page: every week's pick, worked out once by
// the rule in lib/weeklyBill.js (scripts/data/weekly-bill.mjs, after each bills or votes ingest) and
// published as a static file, so no visitor's browser reads the whole bill and vote record.
import { tr } from "./lang.js";
import { weekEnd } from "../../lib/weeklyBill.js";

export const WEEKLY_BILL_URL = "/data/weekly-bill.json";

// { latest, picks, current }: latest is the last completed week when the file was built; picks are
// the weeks that have one, newest first ({ week, pick: { tier, outcome, rollCalls, vote_id, bill } }).
// Kept for the visit, so moving between pages doesn't fetch it again.
let cached = null;
export function loadWeeklyPicks() {
  if (cached) return cached;
  cached = fetch(WEEKLY_BILL_URL)
    .then((r) => { if (!r.ok) throw new Error(`weekly bill: HTTP ${r.status}`); return r.json(); })
    .then((f) => ({ latest: f.latest, picks: f.picks ?? [], current: (f.picks ?? []).find((x) => x.pick) ?? null }));
  cached.catch(() => { cached = null; });
  return cached;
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
