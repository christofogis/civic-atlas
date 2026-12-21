import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { supervisorRecord } from "../../lib/boardVotes.js";

// One supervisor's votes as recorded in the Clerk of the Board's summary action minutes. Same layout and
// wording for every supervisor. Counted only where a vote line names the supervisor; nothing is inferred.
export const KIND_LABEL = {
  Ayes: ["Aye", "A favor"], Noes: ["No", "En contra"], Abstained: ["Abstained", "Abstención"],
  Absent: ["Absent", "Ausente"], Excused: ["Excused", "Excusado"], Recused: ["Recused", "Se recusó"],
};
const label = (k) => tr(...(KIND_LABEL[k] ?? [k, k]));

// One line per supervisor (#16): how many recorded votes were Aye, the rest by kind, and a link to the
// Board's list of votes where supervisors differed. The full tally table is under the meetings list.
export default function SupervisorRecord({ minutes, name }) {
  if (!minutes?.meetings?.length) return null;
  const r = supervisorRecord(minutes, name);
  const total = Object.values(r.counts).reduce((x, y) => x + y, 0) - (r.counts.Absent ?? 0) - (r.counts.Excused ?? 0);
  const rest = ["Noes", "Abstained", "Recused", "Absent", "Excused"].filter((k) => r.counts[k]);
  return (
    <p className="supervisor-record fine">
      {tr(`Voted Aye on ${r.counts.Ayes ?? 0} of ${total} recorded votes`, `Votó a favor en ${r.counts.Ayes ?? 0} de ${total} votaciones registradas`)}
      {rest.length > 0 && <> ({rest.map((k, n) => <span key={k}>{n ? ", " : ""}{label(k)} {r.counts[k]}</span>)})</>}
      {", "}{date(r.from)}–{date(r.to)} · <a href="#split-votes">{tr("Votes where supervisors differed", "Votaciones en que difirieron")}</a>
    </p>
  );
}
