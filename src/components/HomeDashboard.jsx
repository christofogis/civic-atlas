import { floorWeekLive } from "../../lib/floorWeek.js";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { date, weekdayDate } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { loadLocal } from "../lib/local.js";
import IssuesCard from "./IssuesCard.jsx";
import RecordPictures from "./home/RecordPictures.jsx";
import { savedDistricts } from "../lib/savedDistricts.js";
import { listedDates, ruleDates } from "../../lib/localMeetings.js";
import { byElection } from "../../lib/measures.js";

// "More ways to explore" on the home page, under the one hook: what's coming up in Congress, the
// visitor's next local meeting and ballot (from the districts saved by their last lookup, never an
// address), and the latest federal budget totals, one line each with a link to the full page.
const todayLA = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const todayEastern = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const day = (d) => weekdayDate(d, "short");

// Each fact is one line: a short title, then what it says in a sentence, linked to the full page.
// Counts always come with what they count and the dates they cover. No rankings, no arrows.
function Line({ to, title, children }) {
  return (
    <li className="more-row">
      <Link to={to}><strong>{title}</strong>{children && <span>{children}</span>}</Link>
    </li>
  );
}

function CongressLine() {
  const [s, setS] = useState(null);
  useEffect(() => {
    const today = todayEastern();
    const start = new Date(`${today}T12:00:00Z`);
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7)); // Monday of this week
    const end = new Date(`${today}T12:00:00Z`); end.setUTCDate(end.getUTCDate() + 14);
    db.from("upcoming_events").select("kind,event_date,chamber")
      .gte("event_date", start.toISOString().slice(0, 10)).lte("event_date", end.toISOString().slice(0, 10)).limit(500)
      .then(({ data, error }) => {
        if (error) { setS({ error: true }); return; }
        const rows = data ?? [];
        // House floor items are dated by the week they're scheduled for (its Monday).
        const floorWeek = rows.filter((e) => e.kind === "floor" && floorWeekLive(e.event_date, today)).map((e) => e.event_date).sort()[0];
        setS({
          floorWeek,
          floor: rows.filter((e) => e.kind === "floor" && e.event_date === floorWeek).length,
          meetings: rows.filter((e) => !["floor", "convene"].includes(e.kind) && e.event_date >= today).length,
        });
      });
  }, []);
  const n = (k, one, many) => `${k.toLocaleString()} ${k === 1 ? one : many}`;
  let line = null;
  if (s && !s.error) {
    const floor = s.floorWeek
      ? tr(`The House has ${n(s.floor, "item", "items")} on its floor schedule for the week of ${day(s.floorWeek)}`, `La Cámara tiene ${n(s.floor, "asunto", "asuntos")} en la agenda de su pleno para la semana del ${day(s.floorWeek)}`)
      : tr("The House hasn't posted its next floor schedule yet", "La Cámara aún no ha publicado la agenda de su pleno");
    const meetings = tr(`Committees have ${n(s.meetings, "hearing or meeting", "hearings and meetings")} in the next two weeks`, `Los comités tienen ${n(s.meetings, "audiencia o reunión", "audiencias y reuniones")} en las próximas dos semanas`);
    line = `${floor}. ${meetings}.`;
  }
  return (
    <Line to="/week" title={tr("This week in Congress", "Esta semana en el Congreso")}>
      {!s ? tr("Loading…", "Cargando…") : s.error ? tr("Couldn't load the schedule.", "No se pudo cargar la agenda.") : line}
    </Line>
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
      <CongressLine />
      {params.get("co") && <LocalLine params={params} />}
      {params.get("st") === "CA" && <BallotLine />}
    </>
  );
}

// "More ways to explore": everything that isn't the one main action or the hook, one line each,
// in the same order for every visitor. `first` holds lines that depend on a remembered lookup.
export default function MoreWays({ first = null }) {
  return (
    <section className="more-ways" aria-labelledby="more-ways-h">
      <h2 id="more-ways-h">{tr("More ways to explore", "Más formas de explorar")}</h2>
      <RecordPictures row />
      <ul className="more-list">
        {first}
        <Live />
        <IssuesCard />
        <Line to="/map" title={tr("Explore the map", "Explore el mapa")}>{tr("Districts down to your street.", "Distritos hasta su calle.")}</Line>
        <Line to="/my-government" title={tr("Your government, level by level", "Su gobierno, nivel por nivel")}>{tr("Every office from the President to your school board, as a family tree.", "Cada cargo, del Presidente a su junta escolar, como un árbol.")}</Line>
        <Line to="/state/ca/new-laws" title={tr("New California laws", "Nuevas leyes de California")}>{tr("Every law signed in 2026, and when each takes effect.", "Cada ley firmada en 2026 y cuándo entra en vigor.")}</Line>
        <Line to="/government" title={tr("The three branches", "Los tres poderes")}>{tr("Who does what, and who serves now.", "Quién hace qué y quién sirve ahora.")}</Line>
        <Line to="/learn" title={tr("New to this?", "¿Es nuevo en esto?")}>{tr("How government works, in short explainers.", "Cómo funciona el gobierno, en explicaciones cortas.")}</Line>
      </ul>
    </section>
  );
}

export { Line };
