import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { NotesList, Ref } from "../components/Notes.jsx";
import { casePath, justiceCounts, justiceTitle, kindLabel, positionLabel, POSITION_LABEL, rosterMap, termLabel } from "../lib/court.js";

// One justice's record in the cases on /court: opinions written and each position taken, as counts
// with links to the cases. Counts only; no scores, rankings or labels. The same page for every
// justice.
export default function CourtJustice() {
  const { key } = useParams();
  const [roster, setRoster] = useState(null);
  const [data, setData] = useState(null);
  useEffect(() => {
    fetch("/data/justices.json").then((r) => r.json()).then((f) => setRoster(rosterMap(f))).catch(() => setRoster(new Map()));
    Promise.all([
      db.from("court_positions").select("term,docket,position,wrote_court_opinion,detail").eq("justice", key).limit(5000),
      db.from("court_opinions").select("term,docket,seq,kind,authors,heading").contains("authors", [key]).limit(5000),
      db.from("court_cases").select("term,docket,case_name,decided,parse_status").limit(5000),
    ]).then(([p, o, c]) => {
      if (p.error || o.error || c.error) { setData(false); return; }
      setData({ positions: p.data, opinions: o.data, cases: new Map(c.data.map((x) => [`${x.term}|${x.docket}`, x])) });
    }).catch(() => setData(false));
  }, [key]);
  const j = roster?.get(key);
  useEffect(() => { if (j) document.title = `${justiceTitle(j, key)} · ${tr("Supreme Court record", "Historial en la Corte Suprema")} · Civic Atlas`; }, [j, key]);
  const counts = useMemo(() => (data ? justiceCounts(data.positions, data.opinions, key) : null), [data, key]);
  const [show, setShow] = useState(null);

  if (roster && !j) return <main className="page"><h1>{tr("Justice not found", "Magistrado no encontrado")}</h1><p><Link to="/court">{tr("Supreme Court rulings", "Fallos de la Corte Suprema")}</Link></p></main>;
  if (!roster || data === null) return <main className="page"><p>{tr("Loading…", "Cargando…")}</p></main>;
  if (data === false) return <main className="page"><p className="notice">{tr("Couldn't load this record right now.", "No se pudo cargar este historial en este momento.")}</p></main>;
  const reviewCount = [...data.cases.values()].filter((c) => c.parse_status !== "ok").length;
  const caseLink = (r) => {
    const c = data.cases.get(`${r.term}|${r.docket}`);
    return <Link to={casePath(r)} lang="en">{c?.case_name ?? r.docket}</Link>;
  };
  const byDate = (a, b) => String(data.cases.get(`${b.term}|${b.docket}`)?.decided).localeCompare(String(data.cases.get(`${a.term}|${a.docket}`)?.decided));
  const list = (rows, label) => (
    <ul className="plain items">
      {[...rows].sort(byDate).map((r) => <li key={`${r.term}|${r.docket}|${r.seq ?? ""}`}>{caseLink(r)} <span className="fine">{termLabel(r.term)} · {date(data.cases.get(`${r.term}|${r.docket}`)?.decided)}{label ? ` · ${label(r)}` : ""}</span></li>)}
    </ul>
  );
  const toggle = (id) => setShow(show === id ? null : id);
  const Row = ({ id, label, n, rows, sub }) => (
    <tr>
      <td>{label}</td>
      <td>{n > 0 ? <button type="button" className="link" aria-expanded={show === id} onClick={() => toggle(id)}>{n}</button> : n}
        {show === id && list(rows, sub)}</td>
    </tr>
  );
  const pos = (p) => data.positions.filter((x) => x.position === p);
  const wroteCourt = data.opinions.filter((o) => o.kind === "court");
  const separate = data.opinions.filter((o) => o.kind !== "court" && o.kind !== "per_curiam");

  return (
    <main className="page court-justice">
      <p className="fine"><Link to="/court">{tr("Supreme Court rulings", "Fallos de la Corte Suprema")}</Link></p>
      <h1>{justiceTitle(j, key)}<Ref id="src" text={tr("Source: the opinions on the Supreme Court's opinion lists (supremecourt.gov) from October Term 2023 on, read by the fixed rules on the Methods page.",
        "Fuente: las opiniones de las listas de opiniones de la Corte Suprema (supremecourt.gov) desde el período de octubre de 2023, leídas con las reglas fijas de la página de Métodos.")} /></h1>
      <p className="fine">{j.name}{j.title === "chief" && <>, {tr("Chief Justice", "Presidente de la Corte")}</>} · {tr(`since ${date(j.seated)}, nominated by ${j.nominated_by}`, `desde el ${date(j.seated)}, ${/^la /.test(j.es_noun ?? "") ? "nominada" : "nominado"} por ${j.nominated_by}`)}</p>
      <p>{tr(`In the ${counts.cases} decisions with readable positions since October 2023, ${justiceTitle(j, key)} took part in ${counts.participated} and was on the side of the Court's judgment in ${counts.majority_side} of them.`,
        `En las ${counts.cases} decisiones con posiciones legibles desde octubre de 2023, ${justiceTitle(j, key)} participó en ${counts.participated} y estuvo del lado del fallo de la Corte en ${counts.majority_side} de ellas.`)}
        {reviewCount > 0 && <span className="fine"> {tr(`(${reviewCount} more decisions are not counted because their line of who joined could not be read completely.)`, `(${reviewCount} decisiones más no se cuentan porque su línea de quién se unió no se pudo leer por completo.)`)}</span>}
      </p>
      <h2>{tr("Positions", "Posiciones")}</h2>
      <table>
        <thead><tr><th>{tr("Position", "Posición")}</th><th>{tr("Decisions", "Decisiones")}</th></tr></thead>
        <tbody>
          {Object.keys(POSITION_LABEL).map((p) => <Row key={p} id={p} label={positionLabel(p)} n={counts[p] ?? 0} rows={pos(p)} sub={(r) => (r.wrote_court_opinion ? tr("wrote the Court's opinion", "escribió la opinión de la Corte") : r.detail ?? "")} />)}
        </tbody>
      </table>
      <h2>{tr("Opinions written", "Opiniones escritas")}</h2>
      <table>
        <thead><tr><th>{tr("Kind", "Tipo")}</th><th>{tr("Opinions", "Opiniones")}</th></tr></thead>
        <tbody>
          <Row id="w-court" label={kindLabel("court")} n={wroteCourt.length} rows={wroteCourt} />
          {Object.keys(counts.wrote).sort().map((k) => <Row key={k} id={`w-${k}`} label={kindLabel(k)} n={counts.wrote[k]} rows={separate.filter((o) => o.kind === k)}
            sub={(o) => (o.authors.length > 1 ? tr("written jointly", "escrita en conjunto") : "")} />)}
        </tbody>
      </table>
      <p className="fine">{tr("Per curiam opinions are unsigned and are not counted as written by any justice. Tap a number to list the cases.", "Las opiniones per curiam no llevan firma y no se cuentan como escritas por ningún magistrado. Toque un número para ver los casos.")}{" "}
        <Link to="/methods#court">{tr("How positions are read", "Cómo se leen las posiciones")}</Link></p>
      <NotesList />
    </main>
  );
}
