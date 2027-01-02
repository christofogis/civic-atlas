import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { date } from "../lib/format.js";
import { getLang, tr } from "../lib/lang.js";
import { Disclosure } from "../components/Fold.jsx";
import { NotesList, Ref } from "../components/Notes.jsx";
import {
  casePath, constitutionRefLabel, docketUrl, justicePath, justiceTitle, kindLabel, listUrl, positionLabel,
  rosterMap, splitLabel, splitNote, surname, termLabel,
} from "../lib/court.js";

// One Supreme Court case: the plain-language AI summary (checked against the syllabus), the
// official syllabus, who wrote and who joined each opinion with a short AI summary of each
// (attributed, same length for every opinion), each justice's position, and links to the PDF and
// docket. The Court's text stays in English as published.

async function loadCase(term, docket) {
  const k = (q) => q.eq("term", term).eq("docket", docket);
  const [c, ops, pos, cs, os] = await Promise.all([
    k(db.from("court_cases").select("*")).maybeSingle(),
    k(db.from("court_opinions").select("seq,kind,heading,authors,joined_by,word_count")).order("seq"),
    k(db.from("court_positions").select("justice,position,wrote_court_opinion,joined_court_opinion,detail")),
    k(db.from("court_case_summaries").select("source,question_en,decision_en,reasoning_en,next_en,question_es,decision_es,reasoning_es,next_es")).maybeSingle(),
    k(db.from("court_opinion_summaries").select("seq,summary_en,summary_es")),
  ]);
  if (c.error) throw c.error;
  return { kase: c.data, opinions: ops.data ?? [], positions: pos.data ?? [], summary: cs.error ? null : cs.data, opSummaries: new Map((os.data ?? []).map((r) => [r.seq, r])) };
}

function Names({ keys, roster }) {
  return keys.map((k, i) => (
    <span key={k}>{i > 0 && (i === keys.length - 1 ? tr(" and ", " y ") : ", ")}<Link to={justicePath(k)}>{justiceTitle(roster.get(k), k)}</Link></span>
  ));
}

function CaseSummary({ s, kase }) {
  const es = getLang() === "es";
  const part = (p) => s[`${p}_${es ? "es" : "en"}`];
  return (
    <section className="section" aria-labelledby="sum-h">
      <h2 id="sum-h">{tr("The decision in plain language", "La decisión en lenguaje sencillo")}</h2>
      <div className="plain-summary" lang={es ? "es" : "en"}>
        <h3 className="small">{tr("The question", "La pregunta")}</h3><p>{part("question")}</p>
        <h3 className="small">{tr("What the Court decided", "Lo que decidió la Corte")}</h3><p>{part("decision")}</p>
        <h3 className="small">{tr("The Court's reasoning, as its opinion states it", "El razonamiento de la Corte, según su opinión")}</h3><p>{part("reasoning")}</p>
        <h3 className="small">{tr("What happens next for the case", "Qué sigue para el caso")}</h3><p>{part("next")}</p>
        <p className="parts-ai-label">
          {s.source === "syllabus"
            ? tr("Summary by AI of the official syllabus, checked against it · ", "Resumen hecho por IA del syllabus oficial, verificado contra él · ")
            : tr("Summary by AI of the Court's unsigned opinion, checked against it · ", "Resumen hecho por IA de la opinión sin firma de la Corte, verificado contra ella · ")}
          <a href={kase.pdf_url}>{tr("Official text (PDF)", "Texto oficial (PDF, en inglés)")}</a>{" · "}<Link to="/methods#court">{tr("How it's made", "Cómo se hace")}</Link>
        </p>
      </div>
    </section>
  );
}

function Opinion({ op, sum, roster }) {
  const es = getLang() === "es";
  const joins = (op.joined_by ?? []);
  return (
    <li className="court-opinion">
      <h3 className="small">{kindLabel(op.kind)}</h3>
      <p>
        {op.kind === "per_curiam" ? tr("Unsigned; issued by the Court.", "Sin firma; emitida por la Corte.")
          : <>{tr("Written by ", "Escrita por ")}<Names keys={op.authors} roster={roster} /></>}
        {joins.length > 0 && <>{tr("; joined by ", "; se unieron ")}{joins.map((j, i) => (
          <span key={j.justice}>{i > 0 && ", "}<Link to={justicePath(j.justice)}>{justiceTitle(roster.get(j.justice), j.justice)}</Link>{j.limit && <span className="fine" lang="en"> ({j.limit})</span>}</span>
        ))}</>}.
      </p>
      <p className="fine">{tr("Heading as printed: ", "Encabezado tal como se imprimió: ")}“<span lang="en">{op.heading}</span>” · {tr(`${op.word_count.toLocaleString()} words`, `${op.word_count.toLocaleString("es-US")} palabras`)}</p>
      {sum && (
        <div className="parts-ai">
          <p lang={es ? "es" : "en"}>{es ? sum.summary_es : sum.summary_en}</p>
          <span className="parts-ai-label">{tr("Summary by AI of this opinion's own text, checked against it · ", "Resumen hecho por IA del texto de esta opinión, verificado contra él · ")}<Link to="/methods#court">{tr("How it's made", "Cómo se hace")}</Link></span>
        </div>
      )}
    </li>
  );
}

export default function CourtCase() {
  const { term: termParam, docket: docketParam } = useParams();
  const term = Number(termParam), docket = decodeURIComponent(docketParam);
  const [state, setState] = useState({ status: "loading" });
  const [roster, setRoster] = useState(new Map());
  useEffect(() => {
    let live = true;
    loadCase(term, docket).then((d) => live && setState({ status: "done", ...d })).catch(() => live && setState({ status: "error" }));
    fetch("/data/justices.json").then((r) => r.json()).then((f) => setRoster(rosterMap(f))).catch(() => {});
    return () => { live = false; };
  }, [term, docket]);
  useEffect(() => {
    if (state.kase) document.title = `${state.kase.case_name} · ${tr("Supreme Court", "Corte Suprema")} · Civic Atlas`;
  }, [state.kase]);

  if (state.status === "loading") return <main className="page"><p>{tr("Loading…", "Cargando…")}</p></main>;
  if (state.status === "error") return <main className="page"><p className="notice">{tr("Couldn't load this case right now.", "No se pudo cargar este caso en este momento.")}</p></main>;
  const { kase: c, opinions, positions, summary, opSummaries } = state;
  if (!c) return <main className="page"><h1>{tr("Case not found", "Caso no encontrado")}</h1><p><Link to="/court">{tr("All Supreme Court rulings", "Todos los fallos de la Corte Suprema")}</Link></p></main>;
  const split = splitLabel(c);
  // Opinion summaries are shown only when every opinion in the case has one that passed its check,
  // so one side's opinion is never summarized while another's is not.
  const allSummarized = opinions.length > 0 && opinions.every((o) => opSummaries.has(o.seq));
  const order = [...roster.keys()];
  const sortedPos = [...positions].sort((a, b) => order.indexOf(a.justice) - order.indexOf(b.justice));

  return (
    <main className="page court-case">
      <p className="fine"><Link to="/court">{tr("Supreme Court rulings", "Fallos de la Corte Suprema")}</Link> · <Link to={`/court?term=${c.term}`}>{termLabel(c.term)}</Link></p>
      <h1><span lang="en">{c.case_name}</span><Ref id="src" text={tr("Source: the Supreme Court's opinion list and the opinion PDF (supremecourt.gov). The case name, dates, syllabus and the line naming who wrote and who joined are the Court's own text.",
        "Fuente: la lista de opiniones de la Corte Suprema y el PDF de la opinión (supremecourt.gov). El nombre del caso, las fechas, el syllabus y la línea que nombra quién escribió y quién se unió son texto de la propia Corte.")} /></h1>
      <p className="fine">
        {tr("No.", "Núm.")} {c.docket}{c.citation && <> · {c.citation}</>}
        {c.argued && <> · {tr("argued", "argumentado el")} {date(c.argued)}</>} · {tr("decided", "decidido el")} {date(c.decided)}
        {c.proceeding && <><br /><span lang="en">{c.proceeding.charAt(0).toUpperCase() + c.proceeding.slice(1)}</span></>}
      </p>
      <p className="court-links">
        <a href={c.pdf_url}>{tr("Opinion (PDF, supremecourt.gov)", "Opinión (PDF, supremecourt.gov, en inglés)")}</a>{" · "}
        <a href={docketUrl(c.docket)}>{tr("Docket", "Expediente")}</a>{" · "}
        <a href={listUrl(c.term)}>{tr("The Court's opinion list", "La lista de opiniones de la Corte")}</a>
      </p>
      {(split || c.disposition) && (
        <p>
          {split && <><strong>{tr("Vote: ", "Votación: ")}{split}</strong>{splitNote(c) && <span className="fine"> ({splitNote(c)})</span>}</>}
          {c.disposition && <>{split && " · "}{tr("Disposition, as the syllabus states it: ", "Resolución, según el syllabus: ")}<span lang="en">“{c.disposition}”</span></>}
        </p>
      )}
      {c.list_summary && <p className="fine">{tr("The Court's one-sentence summary on its opinion list: ", "El resumen de una oración de la Corte en su lista de opiniones: ")}<span lang="en">“{c.list_summary}”</span></p>}

      {summary ? <CaseSummary s={summary} kase={c} />
        : <p className="fine">{tr("No plain-language summary for this case yet. The official syllabus and the opinion are below.", "Todavía no hay un resumen en lenguaje sencillo de este caso. El syllabus oficial y la opinión están abajo.")}</p>}

      {c.syllabus && (
        <Disclosure title={<>{tr("Official syllabus", "Syllabus oficial")}{getLang() === "es" && <span className="fine"> (en inglés)</span>}</>}
          summary={tr("Prepared by the Reporter of Decisions; not part of the opinion", "Preparado por el Relator de Decisiones; no forma parte de la opinión")}>
          <p className="fine">{tr("The syllabus is written by the Court's Reporter of Decisions for the reader's convenience. It is not part of the opinion of the Court.",
            "El syllabus lo escribe el Relator de Decisiones de la Corte para conveniencia del lector. No forma parte de la opinión de la Corte.")}</p>
          <div lang="en" className="court-syllabus">{c.syllabus.split(/\n\n+/).map((p, i) => <p key={i}>{p}</p>)}</div>
        </Disclosure>
      )}

      <section className="section" aria-labelledby="ops-h">
        <h2 id="ops-h">{tr("The opinions", "Las opiniones")}</h2>
        {c.opinion_line && <p className="fine">{c.per_curiam ? tr("Headings and noted votes as printed: ", "Encabezados y votos anotados, tal como se imprimieron: ") : tr("As the Court prints it: ", "Tal como lo imprime la Corte: ")}<span lang="en">“{c.opinion_line}”</span></p>}
        {opinions.length > 0 ? (
          <ol className="plain court-opinions">
            {opinions.map((o) => <Opinion key={o.seq} op={o} sum={allSummarized ? opSummaries.get(o.seq) : null} roster={roster} />)}
          </ol>
        ) : <p className="fine">{tr("The opinions could not be read from the PDF; see the PDF.", "No se pudieron leer las opiniones del PDF; vea el PDF.")}</p>}
        {opinions.length > 0 && !allSummarized && opSummaries.size > 0 && <p className="fine">{tr("Short summaries of the opinions are shown only when every opinion in the case has one that passed its check; not all do yet.", "Los resúmenes breves de las opiniones se muestran solo cuando cada opinión del caso tiene uno que pasó su verificación; todavía no todas lo tienen.")}</p>}
      </section>

      <section className="section" aria-labelledby="pos-h">
        <h2 id="pos-h">{tr("Each justice's position", "La posición de cada magistrado")}</h2>
        {c.parse_status === "ok" && sortedPos.length ? (
          <table>
            <thead><tr><th>{tr("Justice", "Magistrado")}</th><th>{tr("Position", "Posición")}</th></tr></thead>
            <tbody>
              {sortedPos.map((p) => (
                <tr key={p.justice}>
                  <td><Link to={justicePath(p.justice)}>{justiceTitle(roster.get(p.justice), p.justice)}</Link>
                    {roster.get(p.justice)?.nominated_by && <div className="fine">{tr(`nominated by ${roster.get(p.justice).nominated_by}`, `${/^la /.test(roster.get(p.justice).es_noun ?? "") ? "nominada" : "nominado"} por ${roster.get(p.justice).nominated_by}`)}</div>}</td>
                  <td>{positionLabel(p.position)}{p.wrote_court_opinion && <>{" · "}{tr("wrote the Court's opinion", "escribió la opinión de la Corte")}</>}
                    {p.detail && !p.wrote_court_opinion && <div className="fine" lang="en">{p.detail}</div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="fine">{tr("The line naming who joined could not be read completely by our fixed rules, so positions are not listed for this case. The line as printed is above; the PDF has the full text.",
          "Nuestras reglas fijas no pudieron leer por completo la línea que nombra quién se unió, así que no se listan posiciones para este caso. La línea tal como se imprimió está arriba; el PDF tiene el texto completo.")}</p>}
        <p className="fine"><Link to="/methods#court">{tr("How positions are read", "Cómo se leen las posiciones")}</Link></p>
      </section>

      {c.constitution_refs?.length > 0 && (
        <p className="fine">{tr("Parts of the Constitution the syllabus names: ", "Partes de la Constitución que nombra el syllabus: ")}
          {c.constitution_refs.map((id, i) => <span key={id}>{i > 0 && ", "}<Link to={`/constitution#${id}`}>{constitutionRefLabel(id)}</Link></span>)}
        </p>
      )}
      <p className="fine"><Link to={casePath(c)}>{tr("Link to this page", "Enlace a esta página")}</Link></p>
      <NotesList />
    </main>
  );
}
