import { db } from "./db.js";
import { congressOn } from "../../lib/congress.js";

// Figures for the home-page variants (?v=a, ?v=b). Each loader runs once per visit and is shared by
// whatever on the page asks for it. Everything here is a count or a total from data the site already
// holds; nothing is estimated and nothing is ranked.
const once = (fn) => { let p; return () => (p ??= fn().catch((e) => { p = undefined; throw e; })); };
const json = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.json(); });

export const loadBudget = once(() => json("/data/budget.json"));
export const loadElectoralTiles = once(() => json("/maps/electoral-tiles.json"));
export const loadMapMeta = once(() => json("/maps/meta.json"));

const ci = () => congressOn();
const count = async (q) => { const { count: n, error } = await q; if (error) throw error; return n ?? 0; };
const NN = (c) => `${c}.not.is.null`;

// Bills and resolutions of the current Congress by the furthest milestone the record dates, using the
// same dates as lib/billStages.js: a bill is counted at every step it has reached.
export const loadBillFunnel = once(async () => {
  const congress = ci();
  const bills = () => db.from("bills").select("number", { count: "exact", head: true }).eq("congress", congress);
  const [introduced, oneChamber, bothChambers, law] = await Promise.all([
    count(bills()),
    count(bills().or([NN("passed_house_date"), NN("passed_senate_date"), NN("presented_date"), NN("became_law_date")].join(","))),
    count(bills().or([NN("became_law_date"), NN("vetoed_date"), NN("presented_date"), `and(${NN("passed_house_date")},${NN("passed_senate_date")})`].join(","))),
    count(bills().not("became_law_date", "is", null)),
  ]);
  return { congress, introduced, oneChamber, bothChambers, law };
});

// Roll-call votes held so far this calendar year (Pacific time, like the daily ingest schedule).
export const loadRollCalls = once(async () => {
  const year = Number(new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }).slice(0, 4));
  const votes = (chamber) => db.from("votes").select("vote_id", { count: "exact", head: true }).eq("chamber", chamber).gte("voted_at", `${year}-01-01T00:00:00-08:00`);
  const [house, senate] = await Promise.all([count(votes("house")), count(votes("senate"))]);
  return { year, house, senate };
});

export const trillions = (n, tr, digits = 2) => `$${(n / 1e12).toFixed(digits)} ${tr("trillion", "billones")}`;
