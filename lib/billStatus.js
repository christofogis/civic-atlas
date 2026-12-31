// Where a bill stands, in three plain groups, for the light background shading on bill rows and
// cards (Chris, Dec 17, 2026). Fixed rules from the record's milestone dates, the same for every bill:
// - law: it became law.
// - moving: it has passed at least one step beyond introduction (reported by a committee, passed a
//   chamber, or sent to the President) and hasn't stopped.
// - stopped: a chamber voted it down and hasn't passed it since; the President vetoed it (it stays
//   stopped unless both chambers override); or its Congress ended without it becoming law after it
//   had moved (bills that were only introduced get no shading).
// - adopted: a resolution or constitutional amendment that is finished without becoming a law (see below).
// - introduced: introduced only, no later step (most bills); a neutral pill, no shading.
// Colors mark status only, never party (no red or blue): src/styles.css .bs-*.
import { congressOn } from "./congress.js";
import { deskState } from "./whatNext.js";

export const BILL_STATUS = {
  law: ["Became law", "Se convirtió en ley"],
  adopted: ["Adopted", "Adoptado"],
  moving: ["Moving forward", "Avanzando"],
  stopped: ["Stopped", "Detenido"],
  introduced: ["Introduced", "Presentado"],
};

// Measures that are finished without becoming a law (Chris, Dec 17, 2026): a simple resolution once its own
// chamber agrees to it; a concurrent resolution once both chambers do; a constitutional amendment once both
// chambers pass it (it goes to the states, not the President). Constitutional amendments are joint resolutions
// whose official title begins "Proposing an amendment to the Constitution", the form both chambers use.
const SIMPLE = { hres: "house", sres: "senate" };
const isAmendment = (b) => ["hjres", "sjres"].includes(String(b.bill_type).toLowerCase())
  && /^proposing an amendment to the constitution/i.test(String(b.title ?? "").trim());

// override: for a vetoed bill, the override votes so far: 'both' when both chambers overrode (it becomes law;
// the record's own law date follows later), 'passed' when one has and none fell short, 'failed' when one fell
// short, undefined when none or unknown.
export function billStatus(b, today = new Date().toISOString().slice(0, 10), override) {
  if (!b) return null;
  if (b.became_law_date) return "law";
  const over = congressOn(today) > Number(b.congress);
  // Passed a chamber and not voted down there since.
  const passedIn = (ch) => Boolean(b[`passed_${ch}_date`] && !(b[`failed_${ch}_date`] && b[`failed_${ch}_date`] > b[`passed_${ch}_date`]));
  const type = String(b.bill_type ?? "").toLowerCase();
  if (SIMPLE[type] && passedIn(SIMPLE[type])) return "adopted";
  if ((type === "hconres" || type === "sconres" || isAmendment(b)) && passedIn("house") && passedIn("senate")) return "adopted";
  const failed = (b.failed_house_date && !(b.passed_house_date && b.passed_house_date > b.failed_house_date))
    || (b.failed_senate_date && !(b.passed_senate_date && b.passed_senate_date > b.failed_senate_date));
  const moved = Boolean(b.reported_date || b.passed_house_date || b.passed_senate_date || b.presented_date || b.vetoed_date);
  if (b.vetoed_date && override === "both") return "law";
  if (b.vetoed_date && override === "passed" && !over) return "moving";
  if (failed || b.vetoed_date) return "stopped";
  // Still with the President when its Congress ends: it can be signed until the deadline.
  const desk = over ? deskState(b, today) : null;
  if (desk) return desk === "open" ? "moving" : null;
  if (moved) return over ? "stopped" : "moving";
  return "introduced";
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
