import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { KINDS, recordedVotes, supervisorRecord, surname } from "../../lib/boardVotes.js";

// One supervisor's votes as recorded in the Clerk of the Board's summary action minutes: counts by
// kind out of every recorded vote, and a link to the Board-wide list of votes where supervisors
// didn't all vote the same (the items behind each count are in the Board table, under More on the
// agenda section). Same layout and wording for every supervisor. Counted only where a vote line names
// the supervisor; nothing is inferred.
export const KIND_LABEL = {
  Ayes: ["Aye", "A favor"], Noes: ["No", "En contra"], Abstained: ["Abstained", "Abstención"],
  Absent: ["Absent", "Ausente"], Excused: ["Excused", "Excusado"], Recused: ["Recused", "Se recusó"],
};
const label = (k) => tr(...(KIND_LABEL[k] ?? [k, k]));

export default function SupervisorRecord({ minutes, name }) {
  if (!minutes?.meetings?.length) return null;
  const r = supervisorRecord(minutes, name);
  const total = recordedVotes(minutes);
  const last = surname(name);
  const kinds = [...KINDS, ...(r.counts.Recused ? ["Recused"] : [])];
  return (
    <div className="supervisor-record">
      <h4>{tr("Recorded votes", "Votos registrados")}</h4>
      <p className="record-counts">{kinds.map((k, n) => <span key={k}>{n ? " · " : ""}{label(k)} <strong>{r.counts[k] ?? 0}</strong></span>)}</p>
      <p className="fine">
        {tr(`Of ${total} votes recorded in the Clerk of the Board's minutes of ${r.meetings} meetings, ${date(r.from)} to ${date(r.to)}.`, `De ${total} votos registrados en las actas de la Secretaría de la Junta de ${r.meetings} reuniones, del ${date(r.from)} al ${date(r.to)}.`)}
        {r.unnamed > 0 && " " + tr(`On ${r.unnamed}, the vote lines don't name ${last}.`, `En ${r.unnamed}, las líneas de votación no nombran a ${last}.`)}
        {" "}<a href="#board-votes">{tr("Votes where supervisors didn't all vote the same", "Votos en que los supervisores no votaron todos igual")}</a>
      </p>
    </div>
  );
}
