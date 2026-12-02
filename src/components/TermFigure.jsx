import { Link } from "react-router-dom";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { seatElections } from "../../lib/yourSay.js";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

// The serving member's term at the top of the page: start and end, when it ends, and the seat's next
// general election, with a bar for how much of the term has passed. The same figure for every serving
// member (Chris, Dec 2, 2026: the term end should stand out).
export default function TermFigure({ seat }) {
  const now = today();
  const e = seatElections(seat, now);
  const start = Date.parse(seat.start_date), end = Date.parse(seat.end_date);
  const done = end > start ? Math.max(0, Math.min(1, (Date.parse(now) - start) / (end - start))) : 0;
  return (
    <div className="term-figure">
      <dl>
        <div>
          <dt>{tr("Term ends", "El período termina")}</dt>
          <dd className="tf-big">{date(seat.end_date)}</dd>
        </div>
        {e?.decides.held && (
          <div>
            <dt>{tr("Election for the next term", "Elección para el próximo período")}</dt>
            <dd className="tf-big">{tr("Held", "Celebrada el")} {date(e.decides.date)}</dd>
          </div>
        )}
        {e && (
          <div>
            <dt>{e.decides.held ? tr("Election after that", "La siguiente elección") : tr("Next election", "Próxima elección")}</dt>
            <dd className="tf-big"><Link to={`/on-the-ballot?year=${e.next.year}`}>{date(e.next.date)}</Link></dd>
          </div>
        )}
      </dl>
      <div className="tf-bar" role="img" aria-label={tr(`Current term ${date(seat.start_date)} to ${date(seat.end_date)}; ${Math.round(done * 100)}% has passed.`, `Período actual del ${date(seat.start_date)} al ${date(seat.end_date)}; ha transcurrido el ${Math.round(done * 100)}%.`)}>
        <span className="tf-track">
          <span className="tf-fill" style={{ width: `${done * 100}%` }} />
        </span>
        <span className="tf-ends" aria-hidden="true">
          <span>{tr("Term began", "Inicio del período")} {date(seat.start_date)}</span>
          <span>{date(seat.end_date)}</span>
        </span>
      </div>
    </div>
  );
}
