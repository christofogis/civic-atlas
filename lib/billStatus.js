// Where a bill stands, in three plain groups, for the light background shading on bill rows and
// cards (Chris, Dec 17, 2026). Fixed rules from the record's milestone dates, the same for every bill:
// - law: it became law.
// - moving: it has passed at least one step beyond introduction (reported by a committee, passed a
//   chamber, or sent to the President) and hasn't stopped.
// - stopped: a chamber voted it down and hasn't passed it since; the President vetoed it (it stays
//   stopped unless both chambers override); or its Congress ended without it becoming law after it
//   had moved (bills that were only introduced get no shading).
// - null: introduced only, in the current Congress. Most bills; left unshaded.
// Colors mark status only, never party (no red or blue): src/styles.css .bs-*.
import { congressOn } from "./congress.js";

export const BILL_STATUS = {
  law: ["Became law", "Se convirtió en ley"],
  moving: ["Moving forward", "Avanzando"],
  stopped: ["Stopped", "Detenido"],
};

// override: for a vetoed bill, the override votes so far: 'both' when both chambers overrode (it becomes law;
// the record's own law date follows later), 'passed' when one has and none fell short, 'failed' when one fell
// short, undefined when none or unknown.
export function billStatus(b, today = new Date().toISOString().slice(0, 10), override) {
  if (!b) return null;
  if (b.became_law_date) return "law";
  const over = congressOn(today) > Number(b.congress);
  const failed = (b.failed_house_date && !(b.passed_house_date && b.passed_house_date > b.failed_house_date))
    || (b.failed_senate_date && !(b.passed_senate_date && b.passed_senate_date > b.failed_senate_date));
  const moved = Boolean(b.reported_date || b.passed_house_date || b.passed_senate_date || b.presented_date || b.vetoed_date);
  if (b.vetoed_date && override === "both") return "law";
  if (b.vetoed_date && override === "passed" && !over) return "moving";
  if (failed || b.vetoed_date) return "stopped";
  if (moved) return over ? "stopped" : "moving";
  return null;
}

// For one event on the timeline: what that step did.
export function eventStatus(kind) {
  return { law: "law", passed: "moving", sent: "moving", overridden: "moving", failed: "stopped", vetoed: "stopped", sustained: "stopped" }[kind] ?? null;
}

// The override value billStatus takes, from overrideVotes(...) results.
export function overrideState(ov) {
  if (!ov?.length) return undefined;
  if (ov.some((x) => !x.passed)) return "failed";
  return new Set(ov.map((x) => x.chamber)).size >= 2 ? "both" : "passed";
}
