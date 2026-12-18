import { useEffect, useState } from "react";
import { db } from "./db.js";
import { plainFilter, plainKey } from "./plainSummaries.js";
import { overrideVotes } from "../../lib/whatNext.js";
import { billStatus, overrideState } from "../../lib/billStatus.js";

// Status (law / adopted / moving / stopped / introduced; null when unknown) for any list of bills, so every bill list on the site can show
// the same pill and shading (BillStatusPill; lib/billStatus.js). Input rows need congress, bill_type and
// number; the milestone dates are read in batches, plus override votes for the few vetoed bills.
// Returns a Map from plainKey(congress, bill_type, number) to status; empty until loaded.
export const STATUS_COLS = "congress,bill_type,number,title,reported_date,passed_house_date,failed_house_date,passed_senate_date,failed_senate_date,presented_date,vetoed_date,became_law_date";
const cache = new Map();
export const statusKey = (b) => plainKey(b.congress, b.bill_type ?? b.type, b.number);

async function load(bills) {
  const need = bills.filter((b) => !cache.has(statusKey(b)));
  if (need.length) {
    const groups = plainFilter(need.map((b) => ({ ...b, bill_type: b.bill_type ?? b.type })));
    const rows = [];
    for (let i = 0; i < groups.length; i += 8) {
      const { data } = await db.from("bills").select(STATUS_COLS).or(groups.slice(i, i + 8).join(","));
      rows.push(...(data ?? []));
    }
    const vetoed = rows.filter((r) => r.vetoed_date && !r.became_law_date);
    const ov = new Map();
    await Promise.all(vetoed.map(async (r) => {
      const { data } = await db.from("votes").select("chamber,voted_at,question,result,yea_total,nay_total")
        .eq("bill_congress", r.congress).eq("bill_type", r.bill_type).eq("bill_number", r.number).gte("voted_at", `${r.vetoed_date}T00:00:00Z`);
      ov.set(statusKey(r), overrideState(overrideVotes(data ?? [])));
    }));
    for (const r of rows) cache.set(statusKey(r), billStatus(r, undefined, ov.get(statusKey(r))));
    for (const b of need) if (!cache.has(statusKey(b))) cache.set(statusKey(b), null);
  }
  return new Map(bills.map((b) => [statusKey(b), cache.get(statusKey(b)) ?? null]));
}

export function useBillStatuses(bills) {
  const list = (bills ?? []).filter((b) => b?.congress && (b.bill_type ?? b.type) && b.number);
  const sig = list.map(statusKey).join(" ");
  const [m, setM] = useState(() => new Map());
  useEffect(() => {
    if (!list.length) return;
    let live = true;
    load(list).then((r) => live && setM(r), () => {});
    return () => { live = false; };
  }, [sig]);
  return m;
}
