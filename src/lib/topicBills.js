// Where a topic's bills stand, by fixed rules from the milestone dates (Topics pages; Methods #topics).
import { isNaming, byName } from "../../lib/lawKind.js";
import { billName } from "../../lib/billTitles.js";

// The kinds that can become law. Simple and concurrent resolutions can't.
export const CAN_BE_LAW = ["hr", "s", "hjres", "sjres"];

// Laws in list order: newest first, same day alphabetical; laws that only name something, or make a coin or
// medal, after the others.
export function sortLaws(laws) {
  const name = byName(billName);
  return [...laws].sort((a, z) => isNaming(a) - isNaming(z) || z.became_law_date.localeCompare(a.became_law_date) || name(a, z));
}

// The law a topic's tile shows (first in that order), and how many others in its group share its day.
export function latestLaw(laws) {
  const [law] = sortLaws(laws);
  if (!law) return null;
  return { law, sameDay: laws.filter((b) => b !== law && b.became_law_date === law.became_law_date && isNaming(b) === isNaming(law)).length };
}

// Measures that passed a chamber and aren't law -> { both, one, resolutions }, newest passage first.
//   both: passed the House and the Senate (waiting, vetoed, or the two versions differ)
//   one: passed only one of them; resolutions: kinds that never become law
const passedOn = (b) => [b.passed_house_date, b.passed_senate_date].filter(Boolean).sort().at(-1) ?? "";
export function splitPassed(rows) {
  const out = { both: [], one: [], resolutions: [] };
  for (const b of rows) {
    if (!CAN_BE_LAW.includes(b.bill_type)) out.resolutions.push(b);
    else out[b.passed_house_date && b.passed_senate_date ? "both" : "one"].push(b);
  }
  const name = byName(billName);
  for (const k of Object.keys(out)) out[k].sort((a, z) => passedOn(z).localeCompare(passedOn(a)) || name(a, z));
  return out;
}

// Votes that a later vote in the other chamber overtook: that chamber agreed to the bill with changes of its
// own, by the clerk's wording ("as amended", "with an amendment"). lib/earlierText.js reads the same from
// GovInfo's text versions, but a second round of changes has no version there: on H.R. 6644 the Senate changed
// the House's May 20, 2026 text again on June 22. votes: final-passage roll calls; keyOf(v) names the bill.
const CHANGED = /\bas amended\b|\bwith (?:an )?amendments?\b/i;
const AGREED = /^(?:Passed|Agreed|Bill Passed|Joint Resolution Passed|Motion Agreed)/i;
export function overtaken(votes, keyOf) {
  const changes = votes.filter((v) => AGREED.test(v.result ?? "") && CHANGED.test(`${v.question ?? ""} ${v.description ?? ""}`));
  return new Set(votes.filter((v) => changes.some((c) => c.chamber !== v.chamber && keyOf(c) === keyOf(v) && c.voted_at > v.voted_at)).map((v) => v.vote_id));
}
