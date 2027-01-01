import { useEffect, useMemo, useRef, useState } from "react";
import BranchTag from "../components/BranchTag.jsx";
import { Link, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { tr } from "../lib/lang.js";
import { date, ordinal } from "../lib/format.js";
import { usePlainSummaries, voteBill } from "../lib/plainSummaries.js";
import { Topic, WhatVoted, ClerkQuestion, Outcome } from "../components/VoteLine.jsx";
import { POLICY_AREAS, areaName } from "../lib/policyAreas.js";
import { congressesSince118 } from "../lib/suggest.js";
import { congressOn } from "../../lib/congress.js";
import { readFilters, searchArgs, filterParams, voteListColumns, PAGE } from "../lib/voteSearch.js";
import { votePath } from "../lib/votePaths.js";
import BillLink from "../components/BillLink.jsx";
import { TextChangedLine } from "../components/TextChangedNote.jsx";
import DownloadCsv from "../components/DownloadCsv.jsx";
import LearnLink from "../components/LearnLink.jsx";

const chamberName = (c) => (c === "senate" ? tr("Senate", "Senado") : tr("House", "Cámara"));

// Every House and Senate roll call, newest first, searchable by chamber, Congress, dates, result,
// policy area and words in the clerk's question and description or the bill's title. One database
// function (search_votes) does the search, 50 at a time. Each row opens that vote's own page.
// Until the search_votes() function exists in the database (migration 20261209000400), search the
// votes table directly: chamber, Congress, dates and words in the clerk's wording. The result and
// policy-area filters need the function, so the page says they are off.
async function searchDirect(f, page) {
  const esc = (w) => w.replace(/[%_\\,()*]/g, " ").trim();
  let q = db.from("votes").select("vote_id,chamber,congress,session,roll_number,voted_at,question,description,document_name,result,required,amendment_ref,yea_total,nay_total,present_total,not_voting_total,source_url,bill_congress,bill_type,bill_number", { count: "exact" });
  if (f.chamber) q = q.eq("chamber", f.chamber);
  if (f.congress) q = q.eq("congress", Number(f.congress));
  const day = (d, add) => new Date(new Date(`${d}T12:00:00Z`).getTime() + add * 864e5).toISOString().slice(0, 10);
  // Washington midnight is 04:00 or 05:00 UTC; the day before/after at noon UTC keeps the bounds on the right side.
  if (f.from) q = q.gte("voted_at", `${day(f.from, 0)}T05:00:00Z`);
  if (f.to) q = q.lt("voted_at", `${day(f.to, 1)}T04:00:00Z`);
  for (const w of f.q.split(" ").map(esc).filter(Boolean)) q = q.or(`question.ilike.*${w}*,description.ilike.*${w}*,document_name.ilike.*${w}*`);
  const { data, error, count } = await q.order("voted_at", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
  if (error) throw error;
  return data.map((r, i) => ({ ...r, total_count: count, bill_title: null, policy_area: null, _i: i }));
}
async function runSearch(f, page) {
  const { data, error } = await db.rpc("search_votes", searchArgs(f, page));
  if (!error) return { rows: data, direct: false };
  if (error.code === "PGRST202" || error.code === "42883") return { rows: await searchDirect(f, page), direct: true };
  throw error;
}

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
    runSearch(f, 0).then(({ rows, direct }) => live && setState({ status: "done", rows, direct, total: Number(rows[0]?.total_count ?? 0) }))
      .catch(() => live && setState({ status: "error", rows: [], total: 0 }));
    return () => { live = false; };
  }, [key]);

  const [more, setMore] = useState({ busy: false, error: false });
  async function showMore() {
    setMore({ busy: true, error: false });
    try {
      const { rows } = await runSearch(f, Math.floor(state.rows.length / PAGE));
      setState((s) => ({ ...s, rows: [...s.rows, ...rows] }));
      setMore({ busy: false, error: false });
    } catch { setMore({ busy: false, error: true }); }
  }

  const narrowed = Object.keys(filterParams(f)).length > 0;
  const { rows, total } = state;
  const plain = usePlainSummaries(rows.map(voteBill).filter(Boolean));
  return (
    <main className="page wide votes-page">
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
        {narrowed && <button type="button" className="link" onClick={() => { setText(""); setParams({}, { replace: true }); }}>{tr("Clear filters", "Quitar filtros")}</button>}
      </div>
      <details className="filters-fold" open={Boolean(f.congress || f.from || f.to || f.outcome || f.area) || undefined}>
        <summary>{tr("More filters: Congress, dates, result, policy area", "Más filtros: Congreso, fechas, resultado, área de política")}</summary>
        <div className="filters">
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
        </div>
        <p className="fine">{tr("Dates are the day of the vote in Washington. Policy area is the Library of Congress's term for the bill a vote was on, so votes on nominations and other items with no bill have none. Result groups the clerk's words (Passed, Agreed to, Confirmed; Failed, Rejected).", "Las fechas son el día de la votación en Washington. El área de política es el término de la Biblioteca del Congreso para el proyecto votado, así que las votaciones sobre nominaciones y otros asuntos sin proyecto no tienen área. El resultado agrupa las palabras del secretario (Passed, Agreed to, Confirmed; Failed, Rejected).")}{" "}
        <Link to="/methods#votes-search">{tr("How this search works", "Cómo funciona esta búsqueda")}</Link></p>
      </details>

      {state.status === "done" && state.direct && (f.outcome || f.area) && (
        <p className="notice">{tr("The result and policy-area filters aren't available right now, so they are not applied to the list below.", "Los filtros de resultado y área de política no están disponibles en este momento, así que no se aplican a la lista de abajo.")}</p>
      )}
      {state.status === "loading" && <p>{tr("Searching…", "Buscando…")}</p>}
      {state.status === "error" && <p className="notice">{tr("Couldn't search votes right now. Try again shortly.", "No se pudieron buscar las votaciones. Inténtelo de nuevo en un momento.")}</p>}
      {state.status === "done" && (
        <>
          <p aria-live="polite">{total === 0 ? tr("No roll calls match.", "Ninguna votación coincide.")
            : tr(`${total.toLocaleString()} roll call${total === 1 ? "" : "s"}${rows.length < total ? `; showing the newest ${rows.length.toLocaleString()}` : ""}.`, `${total.toLocaleString()} votaci${total === 1 ? "ón" : "ones"}${rows.length < total ? `; se muestran las ${rows.length.toLocaleString()} más recientes` : ""}.`)}</p>
          {rows.length > 0 && (
            <ul className="vote-list votes-list">
              {rows.map((v) => (
                <li key={v.vote_id}>
                  <Link to={votePath(v)} className="vote-row has-branch">
                    <BranchTag body={v.chamber} compact />
                    <span className="vr-topic"><Topic v={v} plain={plain} /><WhatVoted v={v} /></span>
                    <Outcome v={v} />
                    <span className="vr-caret" aria-hidden="true" />
                  </Link>
                  <TextChangedLine v={v} />
                  <div className="vote-extra fine">
                    {date(v.voted_at)} · {chamberName(v.chamber)} · <ClerkQuestion v={v} />
                    {v.bill_type && <> · <BillLink b={{ congress: v.bill_congress, bill_type: v.bill_type, number: v.bill_number }} /></>}
                    {!v.bill_type && v.description && <> · <span lang="en">{v.description}</span></>}
                    {v.policy_area && <> · {areaName(v.policy_area)}</>}
                    {" · "}<Link to={votePath(v)}>{tr("Vote page", "Página de la votación")}</Link>
                  </div>
                </li>
              ))}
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
