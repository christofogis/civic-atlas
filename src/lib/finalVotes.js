// "Latest final votes" on a member page: the member's last votes on final passage or adoption, newest first.
// The rule is fixed and the same for every member, party and chamber: a roll call counts when the clerk's own
// question wording makes voteKind() (src/lib/voteKind.js) call it "passage": passing a bill or resolution,
// agreeing to the other chamber's version, adopting a resolution, passing under suspension of the rules, or
// a veto override. Confirmations, cloture, amendments, House rules for debate, motions and Speaker elections
// don't count. Methods ("Vote types") says the same.
import { voteKind } from "./voteKind.js";

export const LATEST_FINAL_COUNT = 5;

export const isFinalPassage = (v) => voteKind(v).kind === "passage";

// Questions that can classify as "passage", as database LIKE patterns, so the page can ask for a short list
// instead of every vote. A superset on purpose: isFinalPassage() decides, and a test checks that no question
// it accepts is missed here. (PostgREST reads * as %.)
export const FINAL_QUESTION_PATTERNS = [
  "On Passage*", "Passage*", "On the Joint Resolution*", "On the Concurrent Resolution*", "On the Resolution*",
  "On Motion to Concur*", "On the Motion (Motion to Concur*", "On Agreeing to the Resolution*",
  "On Motion to Suspend the Rules*", "*Objections of the President*", "*Notwithstanding*",
];

// The value for a PostgREST .or() filter. Patterns are double-quoted because some contain parentheses.
export const finalQuestionFilter = () => FINAL_QUESTION_PATTERNS.map((p) => `question.ilike."${p}"`).join(",");

// The newest `n` final votes among rows (any order), optionally only those on or after `since` (YYYY-MM-DD).
export function latestFinalVotes(votes, { n = LATEST_FINAL_COUNT, since = null } = {}) {
  return (votes ?? [])
    .filter((v) => isFinalPassage(v) && (!since || String(v.voted_at).slice(0, 10) >= since))
    .sort((a, b) => String(b.voted_at).localeCompare(String(a.voted_at)) || String(b.vote_id).localeCompare(String(a.vote_id)))
    .slice(0, n);
}

// First day of a Congress (Jan 3 of its first year).
export const congressStart = (congress) => `${1787 + 2 * congress}-01-03`;
