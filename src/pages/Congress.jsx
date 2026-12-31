import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { date, billLabel, ordinal } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { areaName } from "../lib/policyAreas.js";
import SectionCard, { Empty } from "../components/SectionCard.jsx";
import { usePlainSummaries } from "../lib/plainSummaries.js";
import { PlainLead } from "../components/PlainSummary.jsx";
import TextReplaced from "../components/TextReplaced.jsx";
import LearnLink from "../components/LearnLink.jsx";
import { NEXT } from "../../lib/newCongress.js";

// What one Congress did (/congress/119): how many bills became law, how they passed, what they were about,
// and the full list, from public/data/congress/<n>.json (scripts/data/congress-summary.mjs). Counts only,
// by fixed rules in Methods; every bar filters the list of laws under it. No ranking of members or parties.
const N = (n) => Number(n).toLocaleString();
const AREA_NONE = "None assigned yet";
const area = (a) => (a === AREA_NONE ? tr("No subject assigned yet", "Sin tema asignado todavía") : areaName(a));
const HOW = {
  none: ["No recorded vote on passing it", "Sin votación registrada para aprobarlo", (l) => !l.house && !l.senate],
  both: ["Recorded votes in both chambers", "Votación registrada en ambas cámaras", (l) => l.house && l.senate],
  house: ["Recorded vote in the House only", "Votación registrada solo en la Cámara", (l) => l.house && !l.senate],
  senate: ["Recorded vote in the Senate only", "Votación registrada solo en el Senado", (l) => l.senate && !l.house],
};
const SHOW = 25;

function Bars({ rows, label }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="rp-bars cg-bars" aria-label={label}>
      {rows.map((r) => {
        const inner = <><span className="rp-name">{r.name}</span><span className="rp-track"><span className="rp-fill" style={{ width: `${Math.max((100 * r.value) / max, r.value ? 1 : 0)}%`, background: "var(--chart-1)" }} /></span><span className="rp-num">{N(r.value)}</span><span className="rp-go" aria-hidden="true">›</span></>;
        return <li key={r.key}><Link className={`rp-bar${r.on ? " on" : ""}`} to={r.to} aria-current={r.on || undefined}>{inner}</Link></li>;
      })}
    </ul>
  );
}

export default function Congress() {
  const { n } = useParams();
  const [params] = useSearchParams();
  const [d, setD] = useState(null);
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const pickArea = params.get("area"), how = HOW[params.get("how")] ? params.get("how") : null, naming = params.get("naming") === "1";
  useEffect(() => { setD(null); fetch(`/data/congress/${Number(n)}.json`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setD, () => setD(false)); }, [n]);
  useEffect(() => { document.title = tr(`What the ${ordinal(Number(n))} Congress did · Civic Atlas`, `Qué hizo el ${ordinal(Number(n))} Congreso · Civic Atlas`); }, [n]);
  useEffect(() => { setAll(false); }, [pickArea, how, naming, q]);
  const filtered = Boolean(pickArea || how || naming);
  useEffect(() => { if (d && filtered) document.getElementById("laws")?.scrollIntoView({ block: "start" }); }, [Boolean(d), pickArea, how, naming]); // eslint-disable-line react-hooks/exhaustive-deps
  const laws = useMemo(() => (d ? d.laws : []).filter((l) => (!pickArea || (!l.naming && (l.area ?? AREA_NONE) === pickArea)) && (!how || HOW[how][2](l)) && (!naming || l.naming)
    && (!q.trim() || `${billLabel({ bill_type: l.t, number: l.n })} ${l.name} ${l.law ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()))), [d, pickArea, how, naming, q]);
  const shown = all ? laws : laws.slice(0, SHOW);
  const plain = usePlainSummaries(shown.map((l) => ({ congress: Number(n), bill_type: l.t, number: l.n })));
  if (d === null) return <main className="page"><p>{tr("Loading…", "Cargando…")}</p></main>;
  // The new Congress has nothing to count until its first bills are in: show who is in it instead.
  if (!d && Number(n) === NEXT) return <Navigate to="/new-congress" replace />;
  if (!d) return <main className="page"><h1>{tr("Not found", "No encontrado")}</h1><p>{tr("This site's records start with the 118th Congress (2023).", "Los registros de este sitio empiezan con el 118.º Congreso (2023).")} <Link to="/congress/119">{tr("The 119th Congress", "El 119.º Congreso")}</Link></p></main>;
  const c = d.congress, y = 1787 + 2 * c, ord = ordinal(c), base = `/congress/${c}`;
  const rec = d.recorded, voted = d.law - rec.none, pct = (a, b) => `${Math.round((100 * a) / b)}%`;
  return (
    <main className="page wide congress-page">
      <h1>{tr(`What the ${ord} Congress did`, `Qué hizo el ${ord} Congreso`)}</h1>
      <p className="lede">{tr(`Congress passed ${N(d.law)} laws out of ${N(d.introduced)} bills introduced, from January 3, ${y}, to January 3, ${y + 2}.`,
        `El Congreso aprobó ${N(d.law)} leyes de ${N(d.introduced)} proyectos presentados, del 3 de enero de ${y} al 3 de enero de ${y + 2}.`)}{" "}
        {!d.over && tr(`This Congress isn't over; counts are as of ${date(d.as_of)}.`, `Este Congreso no ha terminado; los conteos son al ${date(d.as_of)}.`)}</p>
      <div className="cg-cols">
        <SectionCard title={tr(`${pct(d.law, d.introduced) === "0%" ? "<1%" : pct(d.law, d.introduced)} of bills became law`, `El ${pct(d.law, d.introduced)} de los proyectos se convirtió en ley`)}>
          <Bars label={tr("Bills by the furthest step reached", "Proyectos por el paso más avanzado")} rows={[
            { key: "i", name: tr("Introduced", "Presentados"), value: d.introduced, to: `/bills?congress=${c}` },
            { key: "1", name: tr("Passed at least one chamber", "Aprobados por al menos una cámara"), value: d.one, to: `/bills?congress=${c}&reached=chamber` },
            { key: "2", name: tr("Passed both chambers", "Aprobados por ambas cámaras"), value: d.both, to: `/bills?congress=${c}&reached=both` },
            { key: "l", name: tr("Became law", "Se convirtieron en ley"), value: d.law, to: `${base}#laws` }]} />
          <p className="fine">{tr("Only bills and joint resolutions, the kinds that can become law. A bill folded into a larger law counts as not enacted.", "Solo proyectos de ley y resoluciones conjuntas, los que pueden convertirse en ley. Un proyecto incorporado a una ley mayor cuenta como no promulgado.")}</p>
        </SectionCard>
        <SectionCard title={tr(`${N(voted)} of the ${N(d.law)} laws had a recorded vote on passing them`, `${N(voted)} de las ${N(d.law)} leyes tuvieron una votación registrada para aprobarlas`)}>
          <Bars label={tr("Laws by how they passed", "Leyes por cómo se aprobaron")} rows={Object.keys(HOW).map((k) => ({ key: k, name: tr(HOW[k][0], HOW[k][1]), value: rec[k], to: how === k ? base : `${base}?how=${k}`, on: how === k }))} />
          <p className="fine">{tr("Without a recorded vote, a bill passes by voice vote or because no one objects. There is no list of who was for or against it.", "Sin votación registrada, un proyecto se aprueba a viva voz o porque nadie se opone. No hay lista de quién estuvo a favor o en contra.")}</p>
        </SectionCard>
        <SectionCard title={tr("What the laws are about", "De qué tratan las leyes")} sub={tr("One subject per law, assigned by the Congressional Research Service.", "Un tema por ley, asignado por el Servicio de Investigación del Congreso.")}>
          <Bars label={tr("Laws by subject", "Leyes por tema")} rows={d.areas.slice(0, 8).map((a) => ({ key: a.area, name: area(a.area), value: a.count, to: pickArea === a.area ? base : `${base}?area=${encodeURIComponent(a.area)}`, on: pickArea === a.area }))} />
          <details className="tl-more"><summary>{tr(`${d.areas.length - 8} more subjects`, `${d.areas.length - 8} temas más`)}</summary>
            <Bars label={tr("More subjects", "Más temas")} rows={d.areas.slice(8).map((a) => ({ key: a.area, name: area(a.area), value: a.count, to: `${base}?area=${encodeURIComponent(a.area)}`, on: pickArea === a.area }))} /></details>
          <p className="fine"><Link to={`${base}?naming=1`}>{tr(`${N(d.naming)} laws`, `${N(d.naming)} leyes`)}</Link> {tr("that only name something or mint a coin or medal are counted apart.", "que solo dan un nombre o crean una moneda o medalla se cuentan aparte.")} <Link to="/methods#bill-groups">{tr("The rule", "La regla")}</Link></p>
        </SectionCard>
        <SectionCard title={tr(`The middle law took ${N(Math.round(d.days.median))} days`, `La ley del medio tardó ${N(Math.round(d.days.median))} días`)}>
          <p>{tr(`Half took longer, half less, from introduction to law. ${N(d.days.under30)} took 30 days or fewer; ${N(d.days.overYear)} took more than a year.`,
            `La mitad tardó más y la mitad menos, desde su presentación hasta ser ley. ${N(d.days.under30)} tardaron 30 días o menos; ${N(d.days.overYear)}, más de un año.`)}</p>
          <p>{d.vetoed > 0 && tr(`The President vetoed ${N(d.vetoed)} bills. `, `El Presidente vetó ${N(d.vetoed)} proyectos. `)}<Link to="/leadership">{tr("Who led this Congress", "Quién dirigió este Congreso")}</Link></p>
          <LearnLink topic="how-a-bill-becomes-law" />
        </SectionCard>
      </div>
      <SectionCard id="laws" title={tr(filtered || q ? `${N(laws.length)} of ${N(d.law)} laws` : `All ${N(d.law)} laws`, filtered || q ? `${N(laws.length)} de ${N(d.law)} leyes` : `Las ${N(d.law)} leyes`)}
        sub={[pickArea && area(pickArea), how && tr(HOW[how][0], HOW[how][1]), naming && tr("Names, coins and medals", "Nombres, monedas y medallas"), tr("newest first", "más recientes primero")].filter(Boolean).join(" · ")}>
        {filtered && <p><Link to={`${base}#laws`}>{tr("Show all laws", "Mostrar todas las leyes")}</Link></p>}
        <label className="desk-find">{tr("Find a law", "Buscar una ley")}
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Number or words in the title", "Número o palabras del título")} /></label>
        {!laws.length ? <Empty>{tr("No laws match.", "Ninguna ley coincide.")}</Empty> : (
          <ul className="bg-list">{shown.map((l) => {
            const b = { congress: c, bill_type: l.t, number: l.n };
            return (
              <li key={`${l.t}${l.n}`} className="bg-row">
                <Link className="bg-name" lang="en" to={`/bill/${c}/${l.t}/${l.n}`}>{l.name}</Link>
                {plain.size > 0 && <span className="bg-lead"><PlainLead map={plain} bill={b} /></span>}
                <TextReplaced bill={{ ...b, summary_text_replaced: l.replaced }} />
                <span className="bg-meta">{date(l.date)} · {billLabel(b)} · {l.law ?? tr("law number not yet assigned", "número de ley aún no asignado")}</span>
              </li>
            );
          })}</ul>
        )}
        {laws.length > shown.length && <button type="button" className="button-secondary" onClick={() => setAll(true)}>{tr(`Show all ${N(laws.length)}`, `Mostrar las ${N(laws.length)}`)}</button>}
      </SectionCard>
      <p className="fine sources">{tr("Source: ", "Fuente: ")}<a href="https://www.govinfo.gov/bulkdata/BILLSTATUS" rel="noopener">{tr("GovInfo bill status", "estado de proyectos, GovInfo")}</a>{tr(", House Clerk and Senate roll calls", ", votaciones de la Secretaría de la Cámara y del Senado")}. {tr("Lines marked AI are plain-language summaries of the official summary. ", "Las líneas marcadas IA son resúmenes en lenguaje sencillo del resumen oficial. ")}
        <Link to="/methods#congress-summary">{tr("How this is counted", "Cómo se cuenta")}</Link> · <Link to="/new-congress">{tr("Who is in the 120th Congress", "Quiénes integran el 120.º Congreso")}</Link> · {c === 119 ? <Link to="/congress/118">{tr("The 118th Congress", "El 118.º Congreso")}</Link> : <Link to="/congress/119">{tr("The 119th Congress", "El 119.º Congreso")}</Link>}</p>
    </main>
  );
}
