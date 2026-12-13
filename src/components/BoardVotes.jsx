import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { differingVotes, recordedVotes } from "../../lib/boardVotes.js";
import { KIND_LABEL } from "./SupervisorRecord.jsx";
import { Disclosure } from "./Fold.jsx";

// The Board's recorded votes where not every supervisor named in the vote lines voted Aye, chosen
// by one fixed rule (any No, Abstained or Recused) and listed by date. Each row: the item as printed
// in the minutes, then every named supervisor's position. No wording about who prevailed.
const SHOWN = 4;
const label = (k) => tr(...(KIND_LABEL[k] ?? [k, k]));

function Row({ v }) {
  return (
    <li>
      <p className="board-vote-positions">
        {v.positions.map(([k, names], n) => <span key={k}>{n ? " · " : ""}<strong>{label(k)}:</strong> {names.join(", ")}</span>)}
      </p>
      <div lang="en" className="clamp2-inline">{v.text}</div>
      <div className="fine">
        {date(v.date)}{v.special && <> · {tr("special meeting", "reunión especial")}</>} · {tr("item", "asunto")} {v.number}
        {" · "}<a href={v.url} rel="noopener">{tr("Minutes", "Acta")}</a>
        {v.video && <> · <a href={v.video} rel="noopener">{tr("Video", "Video")}</a></>}
      </div>
      {v.partial && <div className="fine">{tr("The vote lines for this motion list only part of the Board.", "Las líneas de votación de esta moción mencionan solo a parte de la Junta.")}</div>}
    </li>
  );
}

export default function BoardVotes({ minutes }) {
  const meetings = minutes?.meetings ?? [];
  if (!meetings.length) return null;
  const list = differingVotes(minutes);
  const total = recordedVotes(minutes);
  const from = date(meetings.at(-1).date), to = date(meetings[0].date);
  return (
    <section id="board-votes" className="board-votes">
      <h3>{tr("Votes where supervisors didn't all vote the same", "Votos en que los supervisores no votaron todos igual")}</h3>
      <p>{tr(`${list.length} of ${total} recorded votes, ${from} to ${to}. In the other ${total - list.length}, every supervisor named voted Aye.`, `${list.length} de ${total} votos registrados, del ${from} al ${to}. En los otros ${total - list.length}, todos los supervisores nombrados votaron a favor.`)}</p>
      <p className="fine">{tr("From the Clerk of the Board's minutes. A vote is listed when any supervisor voted No, abstained or recused; Absent and Excused alone don't list it. Items are shown as printed, in English.", "De las actas de la Secretaría de la Junta. Un voto aparece cuando algún supervisor votó en contra, se abstuvo o se recusó; ausente o excusado por sí solos no lo incluyen. Los asuntos se muestran tal como se imprimieron, en inglés.")}</p>
      {list.length > 0 && <ul className="bare record-items">{list.slice(0, SHOWN).map((v, k) => <Row key={k} v={v} />)}</ul>}
      {list.length > SHOWN && (
        <Disclosure title={tr("More", "Más")} count={list.length - SHOWN}>
          <ul className="bare record-items">{list.slice(SHOWN).map((v, k) => <Row key={k} v={v} />)}</ul>
        </Disclosure>
      )}
    </section>
  );
}
