import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { NotesList, Ref } from "../components/Notes.jsx";
import { casePath, justicePath, listUrl, rosterMap, splitLabel, surname, termLabel, termSpan, uniqueDecisions } from "../lib/court.js";

// Supreme Court rulings, by term, newest first: every opinion on the Court's opinion lists from
// October Term 2023 on. Filter by vote split. Each row links to its case page and the Court's PDF.
// (No topic filter: the Court publishes no subject tags, and we don't assign our own.)
export default function Court() {
  const [params, setParams] = useSearchParams();
  const split = params.get("split") ?? "";
  const termParam = params.get("term") ?? "";
  const [rows, setRows] = useState(null);
  const [roster, setRoster] = useState(new Map());
  const set = (k, v) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true }); };

  useEffect(() => {
    document.title = tr("Supreme Court rulings · Civic Atlas", "Fallos de la Corte Suprema · Civic Atlas");
    db.from("court_cases").select("term,docket,case_name,decided,argued,per_curiam,citation,pdf_url,vote_majority,vote_dissent,vote_partial,parse_status,list_summary")
      .order("decided", { ascending: false }).order("list_number", { ascending: false }).limit(2000)
      .then(({ data, error }) => setRows(error ? false : uniqueDecisions(data ?? [])));
    fetch("/data/justices.json").then((r) => r.json()).then((f) => setRoster(rosterMap(f))).catch(() => {});
  }, []);

  const [authors, setAuthors] = useState(new Map());
  useEffect(() => {
    db.from("court_opinions").select("term,docket,authors").eq("seq", 1).limit(2000)
      .then(({ data }) => setAuthors(new Map((data ?? []).map((o) => [`${o.term}|${o.docket}`, o.authors]))));
  }, []);

  const terms = useMemo(() => [...new Set((rows || []).map((r) => r.listTerm))].sort((a, b) => b - a), [rows]);
  const splits = useMemo(() => {
    const s = new Set((rows || []).map(splitLabel).filter(Boolean));
    return [...s].sort((a, b) => Number(b.split("–")[0]) - Number(a.split("–")[0]) || a.localeCompare(b));
  }, [rows]);
  const shown = useMemo(() => (rows || []).filter((r) => (!split || splitLabel(r) === split) && (!termParam || String(r.listTerm) === termParam)), [rows, split, termParam]);

  return (
    <main className="page wide court">
      <h1>{tr("Supreme Court rulings", "Fallos de la Corte Suprema")}<Ref id="src" text={tr(
        "Source: the Supreme Court's opinion lists and opinion PDFs (supremecourt.gov). Who wrote and who joined each opinion is read from the line the Court prints with each opinion; the vote split counts the justices who agreed with the Court's judgment and those who dissented in whole or in part.",
        "Fuente: las listas de opiniones y los PDF de las opiniones de la Corte Suprema (supremecourt.gov). Quién escribió y quién se unió a cada opinión se lee de la línea que la Corte imprime con cada opinión; la división del voto cuenta a los magistrados que estuvieron de acuerdo con el fallo de la Corte y a los que disintieron en todo o en parte.")} /></h1>
      <p className="lede">
        {tr("Every decision the Supreme Court has issued with an opinion since October 2023, newest first. Each case page has the Court's official summary (the syllabus), a plain-language summary checked against it, and who wrote and who joined each opinion.",
          "Cada decisión que la Corte Suprema ha emitido con una opinión desde octubre de 2023, de la más reciente a la más antigua. Cada página de caso tiene el resumen oficial de la Corte (el syllabus), un resumen en lenguaje sencillo verificado contra él, y quién escribió y quién se unió a cada opinión.")}{" "}
        <Link to="/methods#court">{tr("How this works", "Cómo funciona")}</Link>
      </p>
      <p className="fine">{tr("Each justice's record: ", "El historial de cada magistrado: ")}
        {[...roster.entries()].map(([k, j], i) => <span key={k}>{i > 0 && " · "}<Link to={justicePath(k)}>{surname(j, k)}</Link></span>)}
      </p>
      <div className="filters">
        <label>{tr("Term", "Período")}{" "}
          <select value={termParam} onChange={(e) => set("term", e.target.value)}>
            <option value="">{tr("All terms", "Todos los períodos")}</option>
            {terms.map((t) => <option key={t} value={t}>{termLabel(t)} ({termSpan(t)})</option>)}
          </select>
        </label>
        <label>{tr("Vote", "Votación")}{" "}
          <select value={split} onChange={(e) => set("split", e.target.value)}>
            <option value="">{tr("Any split", "Cualquier división")}</option>
            {splits.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      </div>
      {rows === false ? <p className="notice">{tr("Couldn't load the rulings right now.", "No se pudieron cargar los fallos en este momento.")}</p>
        : !rows ? <p>{tr("Loading…", "Cargando…")}</p> : (
          <>
            <p role="status">{tr(`${shown.length} decision${shown.length === 1 ? "" : "s"}.`, `${shown.length} decisi${shown.length === 1 ? "ón" : "ones"}.`)}</p>
            {terms.filter((t) => !termParam || String(t) === termParam).map((t) => {
              const list = shown.filter((r) => r.listTerm === t);
              if (!list.length) return null;
              return (
                <section key={t} aria-labelledby={`term-${t}`}>
                  <h2 id={`term-${t}`}>{termLabel(t)} <span className="fine">({termSpan(t)}) · <a href={listUrl(t)}>{tr("the Court's list", "la lista de la Corte")}</a></span></h2>
                  <table className="court-list">
                    <thead><tr><th>{tr("Case", "Caso")}</th><th>{tr("Decided", "Decidido")}</th><th>{tr("Vote", "Votación")}</th><th>{tr("Opinion of the Court", "Opinión de la Corte")}</th></tr></thead>
                    <tbody>
                      {list.map((r) => {
                        const a = authors.get(`${r.term}|${r.docket}`) ?? [];
                        return (
                          <tr key={r.docket}>
                            <td><Link to={casePath(r)} lang="en"><strong>{r.case_name}</strong></Link><div className="fine">{tr("No.", "Núm.")} {r.docket}{r.citation ? ` · ${r.citation}` : ""} · <a href={r.pdf_url}>PDF</a></div></td>
                            <td className="fine" data-label={tr("Decided", "Decidido")}>{date(r.decided)}{!r.argued && <div>{tr("not argued", "sin argumentos orales")}</div>}</td>
                            <td className="cl-vote fine" data-label={tr("Vote", "Votación")}>{splitLabel(r) ?? <span className="fine">{tr("see case", "ver caso")}</span>}</td>
                            <td className="fine" data-label={tr("Opinion of the Court", "Opinión de la Corte")}>{r.per_curiam ? tr("Per curiam (unsigned)", "Per curiam (sin firma)") : a.map((k) => <Link key={k} to={justicePath(k)}>{surname(roster.get(k), k)}</Link>)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </section>
              );
            })}
          </>
        )}
      <p className="fine">{tr("Orders (the Court's lists of cases it agreed or declined to hear, and most emergency orders without an opinion) are not included.", "No se incluyen las órdenes (las listas de casos que la Corte aceptó o rechazó escuchar, y la mayoría de las órdenes de emergencia sin opinión).")}</p>
      <NotesList />
    </main>
  );
}
