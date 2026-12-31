import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { NotesList, Ref } from "../components/Notes.jsx";
import { db } from "../lib/db.js";
import { ordinal, date } from "../lib/format.js";
import { areaName } from "../lib/policyAreas.js";
import { topicName, matchesTopic, sortTopics } from "../lib/topicNames.js";
import { latestLaw } from "../lib/topicBills.js";
import { areaPath, billPath, billsPath } from "../lib/paths.js";
import { congressOn, congressYears } from "../../lib/congress.js";
import { billName } from "../../lib/billTitles.js";
import { Explain } from "../components/Explain.jsx";
import { Empty } from "../components/SectionCard.jsx";
import { Fold, useFolds } from "../components/Fold.jsx";
import TextReplaced from "../components/TextReplaced.jsx";
import { tr } from "../lib/lang.js";
import { useLang } from "../lib/i18n.jsx";

const CURRENT = congressOn();
const LAW = "congress,bill_type,number,title,short_title,name,policy_area,became_law_date,summary_text_replaced";

// Every subject Congress worked on, as tiles in everyday words: how many laws, their share of all laws, and
// the newest one. Alphabetical unless the reader picks "Most laws first". The full table of counts stays one
// tap away. In a new Congress's first weeks, before any bill is law, the page opens on the one before it.
export default function Topics() {
  const { lang } = useLang();
  const [params, setParams] = useSearchParams();
  const asked = Number(params.get("congress")) || null;
  const [fallback, setFallback] = useState(false);
  const congress = asked ?? (fallback ? CURRENT - 1 : CURRENT);
  const order = params.get("order") === "laws" ? "laws" : "az";
  const [q, setQ] = useState("");
  const [data, setData] = useState(null);
  const [prior, setPrior] = useState(null);
  const [samePoint, setSamePoint] = useState(null);
  const folds = useFolds(["compare"], Boolean(data), null);
  // The prior Congress's totals, for comparison (coverage starts with the 118th).
  const prev = congress - 1 >= 118 ? congress - 1 : null;

  useEffect(() => {
    let live = true;
    setData(null); setPrior(null); setSamePoint(null);
    Promise.all([
      db.from("topic_stats").select("*").eq("congress", congress).order("bills", { ascending: false }),
      db.from("bills").select(LAW).eq("congress", congress).not("became_law_date", "is", null).limit(1000),
    ]).then(([stats, laws]) => {
      if (!live) return;
      if (stats.error || laws.error) { setData(false); return; }
      if (!asked && congress === CURRENT && laws.data.length === 0) { setFallback(true); return; }
      // Law counts come from the laws themselves, so a count always matches the law named beside it.
      const by = new Map();
      for (const b of laws.data) if (b.policy_area) by.set(b.policy_area, [...(by.get(b.policy_area) ?? []), b]);
      setData({ total: laws.data.length, none: laws.data.filter((b) => !b.policy_area),
        rows: stats.data.map((r) => ({ ...r, laws: by.get(r.policy_area)?.length ?? 0, latest: latestLaw(by.get(r.policy_area) ?? []) })) });
    }, () => live && setData(false));
    if (prev) db.from("topic_stats").select("bills,passed_any,laws").eq("congress", prev).then(({ data: d }) => live && setPrior(d ?? []));
    // While a Congress is in session, also the previous one as it stood the same number of days
    // into its term: bills pass and become law late in a Congress, so final totals aren't a fair
    // comparison until the current one ends.
    if (prev && congress === CURRENT) {
      const start = (c) => Date.UTC(1789 + 2 * (c - 1), 0, 3);
      const today = new Date();
      const days = Math.floor((Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - start(congress)) / 864e5);
      const through = new Date(start(prev) + days * 864e5).toISOString().slice(0, 10);
      db.rpc("topic_totals_at", { c: prev, through }).then(({ data: d }) => { if (live && d?.[0]) setSamePoint({ ...d[0], through }); });
    }
    return () => { live = false; };
  }, [congress]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k, v) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true }); };
  const rows = data ? data.rows : [];
  const tiles = useMemo(() => sortTopics(rows, order, lang).filter((r) => matchesTopic(r.policy_area, q, areaName(r.policy_area))), [rows, order, q, lang]);
  const total = (list) => list.reduce((t, r) => ({ bills: t.bills + r.bills, passed_any: t.passed_any + r.passed_any, laws: t.laws + r.laws }), { bills: 0, passed_any: 0, laws: 0 });
  // Share of bills and resolutions introduced that became law; one decimal so small shares don't read as 0%.
  const pctLaw = (r) => (r.bills ? `${((100 * r.laws) / r.bills).toFixed(1)}%` : "–");
  const inSession = congress === CURRENT;
  const endYear = 1789 + 2 * (congress - 1) + 2;

  return (
    <main className="page wide topics-page">
      <h1>{tr("What has Congress done on…", "¿Qué ha hecho el Congreso sobre…?")}<Ref id="src" text={<>{tr('Source: GovInfo Bill Status (Library of Congress). Bills and resolutions; "passed a chamber" includes resolutions agreed to.', 'Fuente: GovInfo Bill Status (Biblioteca del Congreso). Proyectos y resoluciones; "aprobados por una cámara" incluye resoluciones adoptadas.')}</>} /></h1>
      <p className="lede">{data ? tr(`The ${ordinal(congress)} Congress made ${data.total} laws${inSession ? " so far" : ""}. Pick a topic to see them, what stalled, and how your members voted.`,
        `El ${ordinal(congress)} Congreso hizo ${data.total} leyes${inSession ? " hasta ahora" : ""}. Elija un tema para verlas, lo que no avanzó y cómo votaron sus miembros.`)
        : tr("Pick a topic to see the laws, what stalled, and how your members voted.", "Elija un tema para ver las leyes, lo que no avanzó y cómo votaron sus miembros.")}</p>
      {fallback && !asked && <p className="notice">{tr(`The ${ordinal(CURRENT)} Congress has just begun and has no laws yet. This is the ${ordinal(congress)}.`, `El ${ordinal(CURRENT)} Congreso acaba de empezar y aún no tiene leyes. Este es el ${ordinal(congress)}.`)}</p>}
      <div className="tp-controls">
        <label className="desk-find">{tr("Find a topic", "Buscar un tema")}
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Health, guns, housing…", "Salud, armas, vivienda…")} /></label>
        <label>{tr("Congress", "Congreso")}
          <select value={congress} onChange={(e) => set("congress", e.target.value)}>
            {Array.from({ length: CURRENT - 117 }, (_, i) => CURRENT - i).map((c) => <option key={c} value={c}>{ordinal(c)} ({congressYears(c)})</option>)}
          </select>
        </label>
        <div className="seg-toggle" role="group" aria-label={tr("Order", "Orden")}>
          <button type="button" aria-pressed={order === "az"} onClick={() => set("order", "")}>A–Z</button>
          <button type="button" aria-pressed={order === "laws"} onClick={() => set("order", "laws")}>{tr("Most laws first", "Más leyes primero")}</button>
        </div>
        <button type="button" className="link tp-compare" onClick={() => folds.reveal("compare")}>{tr("Compare all topics", "Comparar todos los temas")}</button>
      </div>
      {data === false ? <p className="notice">{tr("Couldn't load topics right now.", "No se pudieron cargar los temas en este momento.")}</p> : !data ? <p>{tr("Loading…", "Cargando…")}</p> : (
        <>
          {tiles.length === 0 ? <Empty>{tr("No topics match.", "Ningún tema coincide.")} <Link to={`/search?q=${encodeURIComponent(q.trim())}`}>{tr("Search the whole site", "Buscar en todo el sitio")}</Link></Empty>
            : <ul className="tp-grid">{tiles.map((r) => <Tile key={r.policy_area} r={r} congress={congress} total={data.total} />)}</ul>}
          <p className="fine">{order === "az" ? tr("Topics are in alphabetical order.", "Los temas están en orden alfabético.") : tr("Topics with the most laws come first; ties are alphabetical.", "Primero los temas con más leyes; los empates, en orden alfabético.")}{" "}
            {data.total > 0 && tr(`A full bar would be all ${data.total} laws.`, `Una barra completa serían las ${data.total} leyes.`)}{" "}
            {tr("The law named is the newest that does more than name something or make a coin or medal, if there is one.", "La ley que se nombra es la más reciente que hace más que dar un nombre o crear una moneda o medalla, si la hay.")}{" "}
            {data.none.length > 0 && <>{tr(`Not in any topic yet: `, `Aún sin tema: `)}{data.none.map((b, i) => <span key={b.bill_type + b.number}>{i > 0 && "; "}<Link to={billPath(b)} lang="en">{billName(b)}</Link></span>)} · </>}
            <Link to="/methods#topics">{tr("How bills get a topic", "Cómo se asigna un tema")}</Link></p>
          <p className="tp-links"><Link to="/issues">{tr("Follow up to three issues, last 30 days", "Siga hasta tres temas, últimos 30 días")} →</Link>
            <Link to={`/congress/${congress}`}>{tr(`What the ${ordinal(congress)} Congress did`, `Qué hizo el ${ordinal(congress)} Congreso`)} →</Link>
            <Link to={billsPath({ congress, range: "congress" })}>{tr("Browse every bill", "Ver todos los proyectos")} →</Link></p>
          <div className="folds">
            <Fold id="compare" title={tr("Compare all topics", "Comparar todos los temas")} summary={tr("Bills introduced, passed and made law, topic by topic", "Proyectos presentados, aprobados y convertidos en ley, por tema")} open={folds.open.has("compare")} onToggle={folds.toggle}>
              <p className="fine">{tr("Topics with the most bills introduced come first. Each bill has one ", "Primero los temas con más proyectos presentados. Cada proyecto tiene un ")}<Explain id="policy-area">{tr("policy area", "área de política")}</Explain>.</p>
          <div className="table-scroll">
          <table className="topics-table">
            <thead><tr><th>{tr("Topic", "Tema")}</th><th>{tr("Bills introduced", "Proyectos presentados")}</th><th>{tr("Passed a chamber", "Aprobados por una cámara")}</th><th>{tr("Became law", "Se convirtieron en ley")}</th><th>{tr("% became law", "% se convirtió en ley")}<Ref id="pct" text={tr("Bills and resolutions that became law, divided by all bills and resolutions introduced on that topic. Many resolutions (such as simple resolutions of one chamber) can't become law, so this share is lower than the share of bills alone.", "Proyectos y resoluciones que se convirtieron en ley, divididos entre todos los presentados sobre ese tema. Muchas resoluciones (como las resoluciones simples de una cámara) no pueden convertirse en ley, así que esta proporción es menor que la de los proyectos solos.")} /></th></tr></thead>
            <tbody className="topics-totals">
              {prev && prior && (() => { const t = total(prior); return (
                <tr className="prior-row">
                  <th scope="row"><Link to={`/topics?congress=${prev}`}>{tr(`All topics, ${ordinal(prev)} Congress (${congressYears(prev)})${inSession ? ", final" : ""}`, `Todos los temas, ${ordinal(prev)} Congreso (${congressYears(prev)})${inSession ? ", final" : ""}`)}</Link></th>
                  <td>{t.bills.toLocaleString()}</td><td>{t.passed_any.toLocaleString()}</td><td>{t.laws.toLocaleString()}</td><td>{pctLaw(t)}</td>
                </tr>
              ); })()}
              {samePoint && (
                <tr className="prior-row">
                  <th scope="row">{tr(`${ordinal(prev)} Congress at the same point in its term (through ${date(samePoint.through)})`, `${ordinal(prev)} Congreso en el mismo punto de su período (hasta el ${date(samePoint.through)})`)}</th>
                  <td>{Number(samePoint.bills).toLocaleString()}</td><td>{Number(samePoint.passed_any).toLocaleString()}</td><td>{Number(samePoint.laws).toLocaleString()}</td>
                  <td>{pctLaw({ bills: Number(samePoint.bills), laws: Number(samePoint.laws) })}</td>
                </tr>
              )}
              {(() => { const t = total(rows); return (
                <tr className="total-row">
                  <th scope="row">{tr(`All topics, ${ordinal(congress)} Congress${inSession ? ", so far" : ""}`, `Todos los temas, ${ordinal(congress)} Congreso${inSession ? ", hasta ahora" : ""}`)}<Ref id="totals" text={tr("Totals add up the topics below. Bills not yet assigned a policy area by the Library of Congress (usually the newest) aren't in any topic, so they aren't counted here.", "Los totales suman los temas de abajo. Los proyectos a los que la Biblioteca del Congreso aún no asigna un área de política (normalmente los más recientes) no están en ningún tema, así que no se cuentan aquí.")} /></th>
                  <td>{t.bills.toLocaleString()}</td><td>{t.passed_any.toLocaleString()}</td><td>{t.laws.toLocaleString()}</td><td>{pctLaw(t)}</td>
                </tr>
              ); })()}
            </tbody>
            <tbody>
              {rows.map((r) => (
                <tr key={r.policy_area}>
                  <td><Link to={areaPath(r.policy_area, congress)}>{topicName(r.policy_area)}</Link>{topicName(r.policy_area) !== areaName(r.policy_area) && <span className="tp-official">{areaName(r.policy_area)}</span>}</td>
                  <td>{r.bills.toLocaleString()}</td>
                  <td>{r.passed_any.toLocaleString()}</td>
                  <td>{r.laws.toLocaleString()}</td>
                  <td>{pctLaw(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {inSession && prev && <p className="fine">{tr(`The ${ordinal(congress)} Congress runs through January 3, ${endYear}, so its counts are still growing. Bills often pass and become law late in a Congress, so the fairer comparison is the ${ordinal(prev)} Congress at the same point in its term.`, `El ${ordinal(congress)} Congreso dura hasta el 3 de enero de ${endYear}, así que sus cifras siguen creciendo. Los proyectos a menudo se aprueban y se convierten en ley al final de un Congreso, así que la comparación más justa es el ${ordinal(prev)} Congreso en el mismo punto de su período.`)}</p>}
            </Fold>
          </div>
        </>
      )}
      <NotesList />
    </main>
  );
}

// One topic: the whole tile opens its page; the law named on it opens that law.
function Tile({ r, congress, total }) {
  const { law, sameDay } = r.latest ?? {};
  return (
    <li className="tp-tile">
      <h2><Link to={areaPath(r.policy_area, congress)}>{topicName(r.policy_area)}</Link></h2>
      <p className="tp-count"><strong>{r.laws}</strong> {r.laws === 1 ? tr("law", "ley") : tr("laws", "leyes")}
        <span>{r.laws > 0 ? tr(`${share(r.laws, total)} of all ${total}`, `${share(r.laws, total)} de las ${total}`) : tr(`${r.passed_any} of ${r.bills.toLocaleString()} passed a chamber`, `${r.passed_any} de ${r.bills.toLocaleString()} aprobados por una cámara`)}</span></p>
      <span className="tp-track" aria-hidden="true">{r.laws > 0 && <span style={{ width: `${(100 * r.laws) / Math.max(total, 1)}%` }} />}</span>
      {law && <p className="tp-latest"><span>{tr("Newest", "Más reciente")}, {date(law.became_law_date)}{sameDay > 0 && tr(` (one of ${sameDay + 1} that day)`, ` (una de ${sameDay + 1} ese día)`)}</span>
        <Link to={billPath(law)} lang="en">{billName(law)}</Link><TextReplaced bill={law} className="tp-replaced" /></p>}
    </li>
  );
}
const share = (n, total) => { const p = (100 * n) / total; return p < 1 ? "<1%" : `${Math.round(p)}%`; };
