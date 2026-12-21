import { useState } from "react";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { splitVotes } from "../../lib/boardVotes.js";
import { KIND_LABEL } from "./SupervisorRecord.jsx";

// The Board's votes where supervisors didn't all vote the same (#16), newest first: the item as printed
// in the minutes, then every supervisor's position on one line, alphabetical, with the minutes linked.
// Fixed rule (lib/boardVotes.js splitVotes): a No, Abstained or Recused line.
const SHOWN = 4;
export default function SplitVotes({ minutes }) {
  const [all, setAll] = useState(false);
  if (!minutes?.meetings?.length) return null;
  const rows = splitVotes(minutes);
  const label = (k) => tr(...(KIND_LABEL[k] ?? [k, k]));
  const shown = all ? rows : rows.slice(0, SHOWN);
  return (
    <section className="split-votes" id="split-votes" aria-labelledby="split-votes-h">
      <h3 id="split-votes-h">{tr("Votes where supervisors didn't all vote the same", "Votaciones en que los supervisores no votaron todos igual")}</h3>
      <p className="fine">{tr(`${rows.length} of the votes in the Clerk of the Board's minutes had a No, an abstention or a recusal. Newest first.`, `${rows.length} de las votaciones en las actas de la Secretaría de la Junta tuvieron un voto en contra, una abstención o una recusación. Las más recientes primero.`)}</p>
      {rows.length === 0 ? <p>{tr("None in the minutes we have.", "Ninguna en las actas que tenemos.")}</p> : (
        <ul className="bare record-items">
          {shown.map((r, k) => (
            <li key={k}>
              <strong>{date(r.date)}</strong> · {tr("item", "asunto")} {r.number} · <a href={r.url} rel="noopener">{tr("Minutes", "Acta")}</a>
              <div lang="en" className="clamp2-inline">{r.text}</div>
              <div className="fine">{r.lines.map(([kind, names], i) => <span key={kind}>{i ? " · " : ""}<strong>{label(kind)}</strong>: {names.join(", ")}</span>)}</div>
              {r.partial && <div className="fine">{tr("The vote lines for this motion list only part of the Board.", "Las líneas de votación de esta moción mencionan solo a parte de la Junta.")}</div>}
            </li>
          ))}
        </ul>
      )}
      {rows.length > SHOWN && <button type="button" className="link" onClick={() => setAll(!all)}>{all ? tr("Show fewer", "Mostrar menos") : tr(`Show all ${rows.length}`, `Mostrar las ${rows.length}`)}</button>}
    </section>
  );
}
