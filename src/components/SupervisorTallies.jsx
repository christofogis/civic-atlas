import { useState } from "react";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { boardRecords, recordedVotes } from "../../lib/boardVotes.js";
import { Disclosure } from "./Fold.jsx";

// Each supervisor's recorded votes across the meetings whose minutes have been read: how many
// times the minutes list them under Ayes, Noes, Abstained or Absent, and the items behind every
// vote that wasn't Aye. Counted only where the minutes name a supervisor; nothing is inferred.
// Kept under More: the supervisor cards and the "didn't all vote the same" list lead.
const KINDS = [["Ayes", "Aye", "A favor"], ["Noes", "No", "En contra"], ["Abstained", "Abstained", "Abstención"], ["Absent", "Absent", "Ausente"], ["Excused", "Excused", "Excusado"]];

export default function SupervisorTallies({ minutes }) {
  const [who, setWho] = useState(null);
  const meetings = minutes?.meetings ?? [];
  if (!meetings.length) return null;
  const list = boardRecords(minutes);
  const inTextList = list[0]?.inText ?? [];
  const inText = inTextList.length;
  const total = recordedVotes(minutes);
  const ITEMS = (r) => <button type="button" className="link fine" aria-expanded={who === r.name} onClick={() => setWho(who === r.name ? null : r.name)}>{who === r.name ? tr("Hide", "Ocultar") : tr("Items", "Asuntos")}</button>;
  const sel = list.find((r) => r.name === who);
  return (
    <Disclosure id="board-tallies" className="supervisor-tallies" title={tr("More: each supervisor's counts and items", "Más: conteos y asuntos de cada supervisor")}>
      <p className="fine">{tr(`From the minutes of ${meetings.length} recent meetings (${date(meetings.at(-1).date)} to ${date(meetings[0].date)}), ${total} recorded votes. Each count is a vote line in the minutes that names the supervisor.`, `De las actas de ${meetings.length} reuniones recientes (${date(meetings.at(-1).date)} al ${date(meetings[0].date)}), ${total} votos registrados. Cada conteo es una línea de votación del acta que nombra al supervisor.`)}{inText > 0 && " " + tr(`${inText} ${inText === 1 ? "action describes" : "actions describe"} a vote in a sentence instead of vote lines and ${inText === 1 ? "isn't" : "aren't"} counted; ${inText === 1 ? "it is" : "they are"} listed below the table.`, `${inText} ${inText === 1 ? "acción describe" : "acciones describen"} una votación en una oración en lugar de líneas de votación y no se ${inText === 1 ? "cuenta" : "cuentan"}; ${inText === 1 ? "aparece" : "aparecen"} debajo de la tabla.`)}</p>
      <div className="table-scroll">
        <table>
          <thead><tr><th>{tr("Supervisor", "Supervisor")}</th>{KINDS.map(([k, en, es]) => <th key={k}>{tr(en, es)}</th>)}<th><span className="visually-hidden">{tr("Other items", "Otros asuntos")}</span></th></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.name}>
                <td>{r.name}{r.other.length > 0 && <span className="tally-items-inline"><br />{ITEMS(r)}</span>}</td>
                {KINDS.map(([k]) => <td key={k}>{r.counts[k] ?? 0}</td>)}
                <td className="tally-items-col">{r.other.length > 0 && ITEMS(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sel && (
        <ul className="bare agenda-items">
          {sel.other.map((o, k) => (
            <li key={k}>
              <span className="item-no">{o.number}</span>
              <div><strong>{tr(...(KINDS.find(([x]) => x === o.kind) ?? [o.kind, o.kind, o.kind]).slice(1))}</strong> · {date(o.date)} · <span lang="en" className="clamp2-inline">{o.text}</span> <a className="fine" href={o.url} rel="noopener">{tr("Minutes", "Acta")}</a></div>
            </li>
          ))}
        </ul>
      )}
      {inText > 0 && (
        <>
          <h4 className="small">{tr("Votes described in a sentence, not counted", "Votos descritos en una oración, no contados")}</h4>
          <ul className="bare record-items">
            {inTextList.map((o, k) => (
              <li key={k}>{date(o.date)}{o.special && <> · {tr("special meeting", "reunión especial")}</>} · {tr("item", "asunto")} {o.number} · <a href={o.url} rel="noopener">{tr("Minutes", "Acta")}</a><div lang="en" className="clamp2-inline">{o.text}</div></li>
            ))}
          </ul>
        </>
      )}
    </Disclosure>
  );
}
