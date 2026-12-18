import { db } from "./db.js";

// Figures for the home-page variants (?v=a, ?v=b). Each loader runs once per visit and is shared by
// whatever on the page asks for it. Everything here is a count or a total from data the site already
// holds; nothing is estimated and nothing is ranked.
const once = (fn) => { let p; return () => (p ??= fn().catch((e) => { p = undefined; throw e; })); };
const json = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.json(); });

export const loadBudget = once(() => json("/data/budget.json"));
// The home "Land doesn't vote" card: the county circle map (src/components/CountyDots.jsx), latest election.
export const COUNTY_DOTS_YEAR = 2024;
export const loadCountyDots = once(() => Promise.all([json("/maps/electoral-geo.json"), json(`/maps/county-dots-${COUNTY_DOTS_YEAR}.json`)]));
export const loadMapMeta = once(() => json("/maps/meta.json"));

const count = async (q) => { const { count: n, error } = await q; if (error) throw error; return n ?? 0; };

// Bills and resolutions of the current Congress by the furthest milestone the record dates (same
// dates as lib/billStages.js; a bill counts at every step it has reached). Read from a file built by
// scripts/data/bill-funnel.mjs after the daily bills job: counting 20,000 bills by date on every page
// view would take longer than the database's 3-second limit for visitors.
export const loadBillFunnel = once(() => json("/data/bill-funnel.json"));

// Roll-call votes held so far this calendar year (Pacific time, like the daily ingest schedule).
export const loadRollCalls = once(async () => {
  const year = Number(new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }).slice(0, 4));
  const votes = (chamber) => db.from("votes").select("vote_id", { count: "exact", head: true }).eq("chamber", chamber).gte("voted_at", `${year}-01-01T00:00:00-08:00`);
  const [house, senate] = await Promise.all([count(votes("house")), count(votes("senate"))]);
  return { year, house, senate };
});

export const trillions = (n, tr, digits = 2) => `$${(n / 1e12).toFixed(digits)} ${tr("trillion", "billones")}`;
