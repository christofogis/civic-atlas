// "What happens next" for a bill at the President's desk or vetoed: the possible paths from here,
// with dates, from the rules in Article I, Section 7 of the Constitution and the recorded votes.
// Nothing is predicted: each step says what the rules allow and, where the record has it, what
// happened. Used by src/components/WhatNext.jsx; /methods#what-next explains it.
//
// Rules used (Constitution, Art. I, § 7, cl. 2):
// - The President has ten days, Sundays excepted, to sign or return the bill. Counting starts the day
//   after it is presented. If he does neither, it becomes law without a signature, unless Congress by
//   adjourning prevents its return (a "pocket veto").
// - A vetoed bill goes back to the chamber where it started, which reconsiders it first. Two-thirds of
//   that chamber must agree; then the other chamber; if both agree it becomes law. Two-thirds means of
//   the members present and voting, a quorum being present (Missouri Pacific Ry. v. Kansas, 1919).
// - A bill not enacted when a Congress ends (noon Jan 3 of an odd year, 20th Amendment) dies.
import { congressOn } from "./congress.js";

const OVERRIDE = /objections of the president|overriding the veto|override/i;
const PASSED = /^passed|agreed|veto overridden/i;
const etDay = (ts) => (ts ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(ts)) : null);
const addDays = (ymd, n) => {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// The last day to act: the tenth day after presentment, not counting Sundays.
export function signDeadline(presented) {
  if (!presented) return null;
  let day = presented, counted = 0;
  while (counted < 10) {
    day = addDays(day, 1);
    if (new Date(`${day}T12:00:00Z`).getUTCDay() !== 0) counted++;
  }
  return day;
}

// The last day of a Congress (it ends at noon on Jan 3 of the odd year after it).
export const congressEnds = (congress) => `${1789 + 2 * Number(congress)}-01-03`;

// A bill sent to the President stays open until its deadline even if its Congress ends first: 50 laws of the
// 118th were signed after January 3, 2025. "open" until the deadline, then "unposted" for two weeks while
// the outcome reaches the record, then null.
export function deskState(b, today) {
  if (!b?.presented_date || b.became_law_date || b.vetoed_date) return null;
  const due = signDeadline(b.presented_date);
  return today <= due ? "open" : today <= addDays(due, 14) ? "unposted" : null;
}

// Override votes in the record, oldest first, with the two-thirds count needed.
export function overrideVotes(votes) {
  return (votes ?? []).filter((v) => OVERRIDE.test(String(v.question ?? "")))
    .sort((a, z) => String(a.voted_at).localeCompare(String(z.voted_at)))
    .map((v) => {
      const voting = (v.yea_total ?? 0) + (v.nay_total ?? 0);
      return {
        chamber: v.chamber, date: etDay(v.voted_at), vote_id: v.vote_id, source_url: v.source_url,
        yea: v.yea_total ?? null, nay: v.nay_total ?? null,
        needed: voting ? Math.ceil((2 * voting) / 3) : null,
        passed: PASSED.test(String(v.result ?? "")),
        result: v.result ?? null,
      };
    });
}

// Each step: { key, state: done|failed|now|next|later|skipped, date?, vote? }. Words are in the component.
export function whatNext(b, { votes = [], today = new Date() } = {}) {
  const t = String(b?.bill_type ?? "");
  if (!["hr", "s", "hjres", "sjres"].includes(t) || b.became_law_date && !b.vetoed_date) return null;
  if (!b.presented_date && !b.vetoed_date) return null;
  const todayYmd = typeof today === "string" ? today : etDay(today);
  const origin = t.startsWith("s") ? "senate" : "house";
  const other = origin === "house" ? "senate" : "house";
  const ends = congressEnds(b.congress);
  const over = congressOn(todayYmd) > Number(b.congress);
  const deadline = signDeadline(b.presented_date);

  if (!b.vetoed_date) {
    // At the President's desk.
    if (b.became_law_date) return null;
    return {
      stage: "desk", origin, other, deadline, ends, over,
      steps: [
        { key: "presented", state: "done", date: b.presented_date },
        { key: "decide", state: todayYmd <= deadline ? "now" : "unknown", date: deadline },
      ],
    };
  }

  const ov = overrideVotes(votes);
  const first = ov.find((v) => v.chamber === origin);
  const second = ov.find((v) => v.chamber === other);
  const steps = [
    { key: "vetoed", state: "done", date: b.vetoed_date },
    { key: "first", chamber: origin, state: first ? (first.passed ? "done" : "failed") : over ? "skipped" : "now", date: first?.date ?? null, vote: first ?? null },
    { key: "second", chamber: other, state: second ? (second.passed ? "done" : "failed") : first?.passed ? (over ? "skipped" : "now") : first ? "skipped" : "later", date: second?.date ?? null, vote: second ?? null },
    { key: "law", state: b.became_law_date ? "done" : first && second && first.passed && second.passed ? "done" : (first && !first.passed) || (second && !second.passed) || over ? "skipped" : "later", date: b.became_law_date ?? null },
  ];
  const outcome = b.became_law_date || steps[3].state === "done" ? "overridden"
    : (first && !first.passed) || (second && !second.passed) ? "sustained"
    : over ? "ended" : "open";
  return { stage: "vetoed", origin, other, deadline, ends, over, outcome, steps };
}
