import { tr } from "../lib/lang.js";

// Where in government an event happened, as a slim header line on a card or row: a colored mark, the
// body that acted, and its branch. Colors mark the branch only (never party).
const BODIES = {
  house: { name: ["House", "Cámara"], branch: "legislative" },
  senate: { name: ["Senate", "Senado"], branch: "legislative" },
  congress: { name: ["Congress", "Congreso"], branch: "legislative" },
  president: { name: ["President", "Presidente"], branch: "executive" },
  court: { name: ["Supreme Court", "Corte Suprema"], branch: "judicial" },
};
const BRANCH = { legislative: ["Congress", "Congreso"], executive: ["Executive", "Ejecutivo"], judicial: ["Courts", "Tribunales"] };

export default function BranchTag({ body, compact = false }) {
  const b = BODIES[body];
  if (!b) return null;
  // "Congress" under "House" says which branch; under "Congress" itself it would repeat, so it's left out.
  const under = body === "congress" ? null : BRANCH[b.branch];
  return (
    <span className={`branch-tag ${b.branch}${compact ? " compact" : ""}`}>
      <span className="branch-mark" aria-hidden="true" />
      <span className="branch-body">{tr(...b.name)}</span>
      {under && <span className="branch-of"> · {tr(...under)}</span>}
    </span>
  );
}
