import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { date, ordinal } from "../lib/format.js";
import { congressOn } from "../../lib/congress.js";
import { tr } from "../lib/lang.js";
import { loadLocal } from "../lib/local.js";
import { savedDistricts } from "../lib/savedDistricts.js";
import { listedDates, ruleDates } from "../../lib/localMeetings.js";
import { byElection } from "../../lib/measures.js";

// "More ways to explore" on the home page, under the one hook: what's coming up in Congress, the
// visitor's next local meeting and ballot (from the districts saved by their last lookup, never an
// address), and the latest federal budget totals, one line each with a link to the full page.
const todayLA = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

// Each fact is one line: a short title, then what it says in a sentence, linked to the full page.
// Counts always come with what they count and the dates they cover. No rankings, no arrows.
function Line({ to, title, children }) {
  return (
    <li className="more-row">
      <Link to={to}><strong>{title}</strong>{children && <span>{children}</span>}</Link>
    </li>
  );
}

function LocalLine({ params }) {
  const [data, setData] = useState(null);
  const co = params.get("co");
  useEffect(() => { loadLocal(co).then(setData).catch(() => setData(false)); }, [co]);
  if (!data) return null;
  const from = todayLA();
  const city = params.get("pt") === "c" ? data.cities?.find((c) => c.name === params.get("pl")) : null;
  const council = city?.meeting_rule ? ruleDates(city.meeting_rule, from, 1)[0] : null;
  const board = data.board_meetings ? listedDates(data.board_meetings.dates, from, 1)[0] : null;
  const next = [
    council && { d: council.date, what: tr(`${city.name} City Council`, `Concejo Municipal de ${city.name}`) },
    board && { d: board.date, what: tr(`${data.county} Board of Supervisors`, `Junta de Supervisores del Condado de ${data.county.replace(/ County$/, "")}`) },
  ].filter(Boolean).sort((a, z) => a.d.localeCompare(z.d))[0];
  if (!next) return null;
  return (
    <Line to={`/local/${co}${city ? `#${city.id}` : ""}`} title={tr("Your next local meeting", "Su próxima reunión local")}>
      {tr(`${next.what}, ${next.d === from ? "today" : date(next.d)}. Open to the public.`, `${next.what}, ${next.d === from ? "hoy" : date(next.d)}. Abierta al público.`)}
    </Line>
  );
}

function BallotLine() {
  const [m, setM] = useState(null);
  useEffect(() => { fetch("/data/measures/ca-2028.json").then((r) => r.json()).then(setM).catch(() => {}); }, []);
  if (!m) return null;
  const today = new Date().toISOString().slice(0, 10);
  const e = byElection(m).filter((x) => x.date >= today)[0];
  if (!e) return null;
  const q = e.measures.filter((x) => x.status === "qualified").length;
  return (
    <Line to="/measures" title={tr("Your next statewide ballot", "Su próxima boleta estatal")}>
      {tr(`${date(e.date)}: ${q} California measure${q === 1 ? "" : "s"} qualified so far.`, `${date(e.date)}: ${q} medida${q === 1 ? "" : "s"} de California calificada${q === 1 ? "" : "s"} hasta ahora.`)}
    </Line>
  );
}

// The lines with live data.
function Live() {
  const saved = savedDistricts();
  const params = new URLSearchParams(saved ?? "");
  return (
    <>
      {params.get("co") && <LocalLine params={params} />}
      {params.get("st") === "CA" && <BallotLine />}
    </>
  );
}

// "More ways to explore": at most a handful of lines, in the same order for every visitor (Dec 30, 2026:
// the news is the page; everything else is in the menu). `first` depends on a remembered lookup.
export default function MoreWays({ first = null }) {
  // Until a new Congress has made law for two months, the finished one is the fuller record.
  const c = congressOn(new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10));
  return (
    <section className="more-ways" aria-labelledby="more-ways-h">
      <h2 id="more-ways-h">{tr("More ways to explore", "Más formas de explorar")}</h2>
      <ul className="more-list">
        {first}
        <Line to={`/congress/${c}`} title={tr(`What the ${ordinal(c)} Congress did`, `Qué hizo el ${ordinal(c)} Congreso`)}>{tr("Every law it passed, what they were about, and how many had a recorded vote.", "Cada ley que aprobó, de qué trataban y cuántas tuvieron votación registrada.")}</Line>
        <Live />
        <Line to="/first-time-voter" title={tr("First time voting?", "¿Va a votar por primera vez?")}>{tr("Three steps to get ready.", "Tres pasos para prepararse.")}</Line>
        <Line to="/learn" title={tr("New to this?", "¿Es nuevo en esto?")}>{tr("How government works, in short explainers.", "Cómo funciona el gobierno, en explicaciones cortas.")}</Line>
      </ul>
    </section>
  );
}

export { Line };
