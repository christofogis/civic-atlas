import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { tr } from "../lib/lang.js";
import { date, ordinal } from "../lib/format.js";
import { shortQuestion, resultWord, voteTally } from "../lib/voteMeaning.js";
import { POLICY_AREAS, areaName } from "../lib/policyAreas.js";
import { congressesSince118 } from "../lib/suggest.js";
import { congressOn } from "../../lib/congress.js";
import { readFilters, searchArgs, filterParams, voteListColumns, PAGE } from "../lib/voteSearch.js";
import { votePath } from "../lib/votePaths.js";
import BillLink from "../components/BillLink.jsx";
import DownloadCsv from "../components/DownloadCsv.jsx";
import LearnLink from "../components/LearnLink.jsx";

const chamberName = (c) => (c === "senate" ? tr("Senate", "Senado") : tr("House", "Cámara"));

// Every House and Senate roll call, newest first, searchable by chamber, Congress, dates, result,
// policy area and words in the clerk's question and description or the bill's title. One database
// function (search_votes) does the search, 50 at a time. Each row opens that vote's own page.
export default function Votes() {
  const [params, setParams] = useSearchParams();
  const f = useMemo(() => readFilters(params), [params]);
  const key = JSON.stringify(f);
  const [text, setText] = useState(f.q);
  const [state, setState] = useState({ status: "loading", rows: [], total: 0 });
  const timer = useRef(null);
  const congresses = useMemo(() => congressesSince118(congressOn()), []);

  const setFilter = (k, v) => {
    const next = filterParams({ ...f, [k]: v });
    setParams(next, { replace: true });
  };
  // The keyword box waits for a pause in typing before searching.
  useEffect(() => setText(f.q), [f.q]);
  const onText = (e) => {
    setText(e.target.value);
    clearTimeout(timer.current);
    const v = e.target.value;
    timer.current = setTimeout(() => setFilter("q", v.replace(/\s+/g, " ").trim()), 350);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    let live = true;
    setState({ status: "loading", rows: [], total: 0 });
    db.rpc("search_votes", searchArgs(f, 0)).then(({ data, error }) => {
      if (!live) return;
      if (error) setState({ status: "error", rows: [], total: 0 });
      else setState({ status: "done", rows: data, total: Number(data[0]?.total_count ?? 0) });
    });
    return () => { live = false; };
  }, [key]);

  const [more, setMore] = useState({ busy: false, error: false });
  async function showMore() {
    setMore({ busy: true, error: false });
    const { data, error } = await db.rpc("search_votes", searchArgs(f, Math.floor(state.rows.length / PAGE)));
    if (error) { setMore({ busy: false, error: true }); return; }
    setState((s) => ({ ...s, rows: [...s.rows, ...data] }));
    setMore({ busy: false, error: false });
  }

  const narrowed = Object.keys(filterParams(f)).length > 0;
  const { rows, total } = state;
  return (
    <main className="page wide">
      <h1>{tr("All roll call votes", "Todas las votaciones nominales")}</h1>
      <p className="lede">{tr("Every recorded House and Senate roll call since January 2023, newest first. Open a vote to see how every member voted.", "Todas las votaciones nominales registradas de la Cámara y el Senado desde enero de 2023, de la más reciente a la más antigua. Abra una votación para ver cómo votó cada miembro.")}</p>
      <LearnLink topic="how-to-read-a-vote" />

      <div className="filters">
        <label>{tr("Words", "Palabras")}{" "}
          <input type="search" value={text} onChange={onText} placeholder={tr("Clerk's wording or bill title", "Texto del secretario o título del proyecto")} />
        </label>
        <label>{tr("Chamber", "Cámara")}{" "}
          <select value={f.chamber} onChange={(e) => setFilter("chamber", e.target.value)}>
            <option value="">{tr("Both", "Ambas")}</option>
            <option value="house">{tr("House", "Cámara de Representantes")}</option>
            <option value="senate">{tr("Senate", "Senado")}</option>
          </select>
        </label>
        <label>{tr("Congress", "Congreso")}{" "}
          <select value={f.congress} onChange={(e) => setFilter("congress", e.target.value)}>
            <option value="">{tr("All", "Todos")}</option>
            {congresses.map((c) => <option key={c} value={c}>{ordinal(c)}</option>)}
          </select>
        </label>
        <label>{tr("From", "Desde")}{" "}
          <input type="date" value={f.from} max={f.to || undefined} onChange={(e) => setFilter("from", e.target.value)} />
        </label>
        <label>{tr("To", "Hasta")}{" "}
          <input type="date" value={f.to} min={f.from || undefined} onChange={(e) => setFilter("to", e.target.value)} />
        </label>
        <label>{tr("Result", "Resultado")}{" "}
          <select value={f.outcome} onChange={(e) => setFilter("outcome", e.target.value)}>
            <option value="">{tr("Any", "Cualquiera")}</option>
            <option value="passed">{tr("Passed, agreed to or confirmed", "Aprobada, acordada o confirmada")}</option>
            <option value="failed">{tr("Failed or rejected", "Rechazada o fallida")}</option>
          </select>
        </label>
        <label>{tr("Policy area", "Área de política")}{" "}
          <select value={f.area} onChange={(e) => setFilter("area", e.target.value)}>
            <option value="">{tr("All", "Todas")}</option>
            {POLICY_AREAS.map((a) => <option key={a} value={a}>{areaName(a)}</option>)}
          </select>
        </label>
        {narrowed && <button type="button" className="link" onClick={() => { setText(""); setParams({}, { replace: true }); }}>{tr("Clear filters", "Quitar filtros")}</button>}
      </div>
      <p className="fine">{tr("Dates are the day of the vote in Washington. Policy area is the Library of Congress's term for the bill a vote was on, so votes on nominations and other items with no bill have none. Result groups the clerk's words (Passed, Agreed to, Confirmed; Failed, Rejected).", "Las fechas son el día de la votación en Washington. El área de política es el término de la Biblioteca del Congreso para el proyecto votado, así que las votaciones sobre nominaciones y otros asuntos sin proyecto no tienen área. El resultado agrupa las palabras del secretario (Passed, Agreed to, Confirmed; Failed, Rejected).")}{" "}
        <Link to="/methods#votes-search">{tr("How this search works", "Cómo funciona esta búsqueda")}</Link></p>

      {state.status === "loading" && <p>{tr("Searching…", "Buscando…")}</p>}
      {state.status === "error" && <p className="notice">{tr("Couldn't search votes right now. Try again shortly.", "No se pudieron buscar las votaciones. Inténtelo de nuevo en un momento.")}</p>}
      {state.status === "done" && (
        <>
          <p aria-live="polite">{total === 0 ? tr("No roll calls match.", "Ninguna votación coincide.")
            : tr(`${total.toLocaleString()} roll call${total === 1 ? "" : "s"}${rows.length < total ? `; showing the newest ${rows.length.toLocaleString()}` : ""}.`, `${total.toLocaleString()} votaci${total === 1 ? "ón" : "ones"}${rows.length < total ? `; se muestran las ${rows.length.toLocaleString()} más recientes` : ""}.`)}</p>
          {rows.length > 0 && (
            <ul className="vote-list votes-list">
              {rows.map((v) => {
                const tally = voteTally(v);
                const short = shortQuestion(v);
                return (
                  <li key={v.vote_id}>
                    <Link to={votePath(v)} className="vote-row">
                      <span className="vr-date">{date(v.voted_at)}</span>
                      <span className="vr-chamber">{chamberName(v.chamber)}</span>
                      <span className="vr-q" lang="en">{short}</span>
                      <span className="vr-result"><strong lang="en">{resultWord(v)}</strong>{tally && <> <span className="vr-tally">{tally}</span></>}</span>
                      <span className="vr-caret" aria-hidden="true" />
                    </Link>
                    <div className="vote-extra fine">
                      {short !== String(v.question).trim() && <><span lang="en">{v.question}</span> · </>}
                      {v.bill_type
                        ? <><BillLink b={{ congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number }} />{v.bill_title && <> <span lang="en">· {v.bill_title}</span></>}</>
                        : v.description && <span lang="en">{v.description}</span>}
                      {v.policy_area && <> · {areaName(v.policy_area)}</>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {rows.length < total && (
            <p><button type="button" className="link" disabled={more.busy} onClick={showMore}>{tr(`Show ${Math.min(PAGE, total - rows.length)} more`, `Mostrar ${Math.min(PAGE, total - rows.length)} más`)}</button>
              {more.error && <span className="notice"> {tr("Couldn't load more.", "No se pudo cargar más.")}</span>}</p>
          )}
          <DownloadCsv rows={rows} filename="roll-call-votes" columns={voteListColumns(window.location.origin)}
            note={rows.length < total ? tr("the rows shown; narrow the filters or show more to include others", "las filas mostradas; afine los filtros o muestre más para incluir otras") : null} />
        </>
      )}
      <p className="fine">{tr("Source: House Clerk and Senate.gov roll-call records. Voice votes and committee votes are not roll calls and are not listed.", "Fuente: registros de votaciones nominales del Secretario de la Cámara y de Senate.gov. Las votaciones a viva voz y en comité no son votaciones nominales y no aparecen.")}</p>
    </main>
  );
}
