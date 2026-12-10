import { useEffect, useState } from "react";
import { db } from "./db.js";

// What the clerks print about an amendment on a roll call, shown the same way for both chambers.
// The House prints the author with the amendment's designation (no statement of purpose); the Senate
// prints a statement of purpose and the amendment(s) it is offered to (no author). Each is shown as
// printed, under one label, so neither chamber reads as more complete. See /methods#amendments.

// The printed pieces of one vote, in one order for both chambers, or null when the clerk printed none.
export function amendmentParts(d) {
  if (!d) return null;
  const parts = [d.amendment_author, d.amendment_purpose, d.amendment_to ? `to ${d.amendment_to}` : null]
    .map((x) => (x == null ? "" : String(x).trim())).filter(Boolean);
  return parts.length ? parts : null;
}

// Votes where amendment details can exist: a recorded amendment reference, or an amendment in the question.
const isAmendmentVote = (v) => !!v.amendment_ref || /amend|amdt/i.test(v.question ?? "");

const cache = new Map(); // vote_id -> {amendment_author, amendment_purpose, amendment_to} | null
const inflight = new Map();

// Details for the amendment votes in a list: Map(vote_id -> details), filled in after the list shows.
// Reads only the three columns, in chunks, and remembers what it has read. Until the columns exist
// (migration not applied) the query fails and nothing is shown.
export function useAmendmentDetails(votes) {
  const ids = [...new Set((votes ?? []).filter(isAmendmentVote).map((v) => v.vote_id))];
  const key = ids.join(",");
  const [, tick] = useState(0);
  useEffect(() => {
    const need = ids.filter((id) => !cache.has(id));
    if (!need.length) return;
    let live = true;
    const jobs = [];
    for (let i = 0; i < need.length; i += 100) {
      const chunk = need.slice(i, i + 100);
      const k = chunk.join(",");
      if (!inflight.has(k)) {
        inflight.set(k, db.from("votes").select("vote_id,amendment_author,amendment_purpose,amendment_to").in("vote_id", chunk)
          .then(({ data, error }) => {
            if (error) return;
            const got = new Map(data.map((r) => [r.vote_id, r]));
            for (const id of chunk) cache.set(id, got.get(id) ?? null);
          }).finally(() => inflight.delete(k)));
      }
      jobs.push(inflight.get(k));
    }
    Promise.all(jobs).then(() => live && tick((n) => n + 1));
    return () => { live = false; };
  }, [key]);
  return (id) => cache.get(id) ?? null;
}
