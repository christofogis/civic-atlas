// One member's record in one Congress (/member/:id/congress/:n). Pure; fixed rules, the same for every member.
import { changedAfter, concurrenceBill } from "./earlierText.js";
import { voteKind } from "../src/lib/voteKind.js";

const PASSED = /^(Passed|Agreed|Bill Passed|Joint Resolution Passed|Motion Agreed|Veto Overridden|Concurred)/i;
export const CAN_BECOME_LAW = ["hr", "s", "hjres", "sjres"];
export const side = (p) => (/^(Yea|Aye|Yes)$/i.test(p ?? "") ? "yes" : /^(Nay|No)$/i.test(p ?? "") ? "no" : /^Present$/i.test(p ?? "") ? "present" : "none");

// The laws this member has a recorded position on: their latest successful final vote on each, leaving out
// votes on text the other chamber later changed. laws: public/data/congress/<n>.json; votes: member_votes rows.
export function lawVotes(laws, votes, amended) {
  const byBill = new Map();
  for (const v of [...(votes ?? [])].sort((a, z) => String(z.voted_at).localeCompare(String(a.voted_at)))) {
    if (voteKind(v).kind !== "passage" || !PASSED.test(v.result ?? "") || changedAfter(v, amended)) continue;
    const c = concurrenceBill(v), k = c ? `${c.bill_type}${c.number}` : `${v.bill_type}${v.bill_number}`;
    if (!byBill.has(k)) byBill.set(k, v);
  }
  return (laws ?? []).flatMap((l) => { const v = byBill.get(`${l.t}${l.n}`); return v ? [{ law: l, vote: v, side: side(v.position) }] : []; });
}

// Bills the member introduced that could become law, by the furthest step in the record. Cumulative counts.
export const stepOf = (b) => (b.became_law_date ? 3 : b.passed_house_date && b.passed_senate_date ? 2 : b.passed_house_date || b.passed_senate_date ? 1 : 0);
export function sponsored(bills) {
  const main = (bills ?? []).filter((b) => CAN_BECOME_LAW.includes(b.bill_type)), n = (k) => main.filter((b) => stepOf(b) >= k).length;
  return { bills: [...main].sort((a, z) => stepOf(z) - stepOf(a) || String(z.introduced_date).localeCompare(String(a.introduced_date)) || a.number - z.number),
    resolutions: (bills ?? []).length - main.length, introduced: main.length, one: n(1), both: n(2), law: n(3) };
}
