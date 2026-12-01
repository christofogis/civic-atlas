import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { loadLocal } from "../lib/local.js";
import { savedDistricts } from "../lib/savedDistricts.js";
import { listedDates, ruleDates } from "../../lib/localMeetings.js";
import { byElection } from "../../lib/measures.js";
import SectionCard from "./SectionCard.jsx";

// "At a glance" on the home page: what's coming up in Congress, the visitor's next local meetings
// and ballot (from the districts saved by their last lookup, never an address), and the latest
// federal budget totals. Each tile is a count or a date with a link to the full page: no rankings,
// no arrows, no judgments.
const todayLA = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
const todayEastern = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const day = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(tr("en-US", "es-US"), { weekday: "short", month: "short", day: "numeric" });
const T = (n) => `$${(n / 1e12).toFixed(2)} ${tr("trillion", "billones")}`;

// One fact per row, read left to right: the figure or date big on the left, a few words on what
// it counts beside it, and any detail in grey under those words.
function Row({ big, what, sub }) {
  return (
    <li className="g-row">
      {big}
      <span className="g-what">{what}{sub && <span className="g-sub">{sub}</span>}</span>
    </li>
  );
}
const Num = ({ n }) => <span className="g-num">{n}</span>;
// A date as a small calendar page: month over the day, then the weekday (or the year when it isn't this year).
function Cal({ d }) {
  const t = new Date(`${d}T12:00:00`);
  const loc = tr("en-US", "es-US");
  const other = t.getFullYear() !== new Date().getFullYear();
  return (
    <span className="g-cal" aria-label={other ? date(d) : day(d)}>
      <span className="g-cal-m" aria-hidden="true">{t.toLocaleDateString(loc, { month: "short" }).replace(".", "")}</span>
      <span className="g-cal-d" aria-hidden="true">{t.getDate()}</span>
      <span className="g-cal-w" aria-hidden="true">{other ? t.getFullYear() : t.toLocaleDateString(loc, { weekday: "short" }).replace(".", "")}</span>
    </span>
  );
}
const isToday = (d, today) => d === today;

function Tile({ title, to, linkText, children }) {
  return (
    <section className="glance-tile">
      <h3>{title}</h3>
      {children}
      <p className="glance-link"><Link to={to}>{linkText}</Link></p>
    </section>
  );
}

function CongressTile() {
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
        const floorWeek = rows.filter((e) => e.kind === "floor").map((e) => e.event_date).sort()[0];
        setS({
          floorWeek,
          floor: rows.filter((e) => e.kind === "floor" && e.event_date === floorWeek).length,
          meetings: rows.filter((e) => !["floor", "convene"].includes(e.kind) && e.event_date >= today).length,
          convene: rows.filter((e) => e.kind === "convene" && e.event_date >= today).sort((a, z) => a.event_date.localeCompare(z.event_date))[0],
        });
      });
  }, []);
  return (
    <Tile title={tr("Coming up in Congress", "Próximamente en el Congreso")} to="/week" linkText={tr("This week in Congress", "Esta semana en el Congreso")}>
      {!s ? <p className="fine">{tr("Loading…", "Cargando…")}</p> : s.error ? <p className="fine">{tr("Couldn't load the schedule.", "No se pudo cargar la agenda.")}</p> : (
        <ul className="glance-figures">
          {s.floorWeek
            ? <Row big={<Num n={s.floor} />} what={tr(`House floor ${s.floor === 1 ? "item" : "items"}`, `${s.floor === 1 ? "asunto" : "asuntos"} en el pleno de la Cámara`)}
                sub={tr(`Week of ${day(s.floorWeek)}`, `Semana del ${day(s.floorWeek)}`)} />
            : <li className="g-sub">{tr("The House hasn't posted its next floor schedule yet.", "La Cámara aún no ha publicado su próxima agenda del pleno.")}</li>}
          <Row big={<Num n={s.meetings} />} what={tr(s.meetings === 1 ? "Committee hearing or meeting" : "Committee hearings and meetings", s.meetings === 1 ? "Audiencia o reunión de comité" : "Audiencias y reuniones de comité")}
            sub={tr("Next two weeks", "Próximas dos semanas")} />
          {s.convene && <Row big={<Cal d={s.convene.event_date} />}
            what={tr(`${s.convene.chamber === "senate" ? "Senate" : "House"} meets`, `Sesión ${s.convene.chamber === "senate" ? "del Senado" : "de la Cámara"}`)}
            sub={isToday(s.convene.event_date, todayEastern()) ? tr("Today", "Hoy") : tr("Next session", "Próxima sesión")} />}
        </ul>
      )}
    </Tile>
  );
}

function LocalTile({ params }) {
  const [data, setData] = useState(null);
  const co = params.get("co");
  useEffect(() => { loadLocal(co).then(setData).catch(() => setData(false)); }, [co]);
  if (!data) return null;
  const from = todayLA();
  const city = params.get("pt") === "c" ? data.cities?.find((c) => c.name === params.get("pl")) : null;
  const council = city?.meeting_rule ? ruleDates(city.meeting_rule, from, 1)[0] : null;
  const board = data.board_meetings ? listedDates(data.board_meetings.dates, from, 1)[0] : null;
  if (!council && !board) return null;
  return (
    <Tile title={tr("Your next local meetings", "Sus próximas reuniones locales")} to={`/local/${co}${city ? `#${city.id}` : ""}`} linkText={tr("Agendas and officials", "Agendas y funcionarios")}>
      <ul className="glance-figures">
        {/* Soonest first. */}
        {[
          council && { d: council.date, what: tr(`${city.name} City Council`, `Concejo Municipal de ${city.name}`) },
          board && { d: board.date, what: tr(`${data.county} Board of Supervisors`, `Junta de Supervisores del Condado de ${data.county.replace(/ County$/, "")}`) },
        ].filter(Boolean).sort((a, z) => a.d.localeCompare(z.d)).map((m) => (
          <Row key={m.what} big={<Cal d={m.d} />} what={m.what} sub={isToday(m.d, from) ? tr("Today", "Hoy") : null} />
        ))}
      </ul>
      <p className="g-note">{tr("Open to the public, with time for public comment.", "Abiertas al público, con tiempo para comentarios.")}</p>
    </Tile>
  );
}

function BallotTile() {
  const [m, setM] = useState(null);
  useEffect(() => { fetch("/data/measures/ca-2028.json").then((r) => r.json()).then(setM).catch(() => {}); }, []);
  if (!m) return null;
  const today = new Date().toISOString().slice(0, 10);
  const elections = byElection(m).filter((e) => e.date >= today);
  if (!elections.length) return null;
  const n = (e, s) => e.measures.filter((x) => x.status === s).length;
  // One line per election, the same wording for each: measures qualified, and eligible ones not yet certified.
  return (
    <Tile title={tr("On your next statewide ballots", "En sus próximas boletas estatales")} to="/measures" linkText={tr("California ballot measures", "Medidas en la boleta de California")}>
      <ul className="glance-figures">
        {elections.map((e) => (
          <Row key={e.date} big={<Cal d={e.date} />}
            what={tr(`${n(e, "qualified")} measure${n(e, "qualified") === 1 ? "" : "s"} qualified`, `${n(e, "qualified")} medida${n(e, "qualified") === 1 ? " calificada" : "s calificadas"}`)}
            sub={tr("So far", "Hasta ahora") + (n(e, "eligible") > 0 ? tr(` · ${n(e, "eligible")} more eligible, not yet certified`, ` · ${n(e, "eligible")} más elegible${n(e, "eligible") === 1 ? "" : "s"}, aún no certificada${n(e, "eligible") === 1 ? "" : "s"}`) : "")} />
        ))}
      </ul>
    </Tile>
  );
}

function BudgetTile() {
  const [b, setB] = useState(null);
  useEffect(() => { fetch("/data/budget.json").then((r) => r.json()).then(setB).catch(() => {}); }, []);
  if (!b) return null;
  const y = b.years.at(-1);
  const max = y.outlays_total;
  return (
    <Tile title={tr(`Federal budget, FY${y.fiscal_year}`, `Presupuesto federal, AF${y.fiscal_year}`)} to="/budget" linkText={tr("Where the money went", "En qué se gastó")}>
      <div className="glance-bars" role="img" aria-label={tr(`Spent ${T(y.outlays_total)}, took in ${T(y.receipts_total)}`, `Gastó ${T(y.outlays_total)}, recaudó ${T(y.receipts_total)}`)}>
        <div><span>{tr("Spent", "Gastó")}</span><span className="gb"><span style={{ width: "100%", background: "var(--chart-out)" }} /></span><span>{T(y.outlays_total)}</span></div>
        <div><span>{tr("Took in", "Recaudó")}</span><span className="gb"><span style={{ width: `${(100 * y.receipts_total) / max}%`, background: "var(--chart-in)" }} /></span><span>{T(y.receipts_total)}</span></div>
      </div>
      <p className="fine">{y.deficit >= 0 ? tr(`Deficit: ${T(y.deficit)}`, `Déficit: ${T(y.deficit)}`) : tr(`Surplus: ${T(-y.deficit)}`, `Superávit: ${T(-y.deficit)}`)}</p>
    </Tile>
  );
}

export default function HomeDashboard() {
  const saved = savedDistricts();
  const params = new URLSearchParams(saved ?? "");
  return (
    <SectionCard className="glance" title={tr("At a glance", "En resumen")}>
      <div className="glance-grid">
        {params.get("co") && <LocalTile params={params} />}
        <CongressTile />
        {params.get("st") === "CA" && <BallotTile />}
        <BudgetTile />
      </div>
    </SectionCard>
  );
}
