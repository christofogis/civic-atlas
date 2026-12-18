import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { tr } from "../../lib/lang.js";
import { ordinal } from "../../lib/format.js";
import { loadBillFunnel, loadBudget, loadCountyDots, COUNTY_DOTS_YEAR, trillions } from "../../lib/homeData.js";
import CountyDots from "../CountyDots.jsx";

// Home variant A, "The record in pictures": three small drawings from the site's own data, each with
// the answer in a sentence first, its source on the same line, and a link one step deeper. Bars start
// at zero and share one scale; no colors by party; the same drawings for every visitor.
const N = (n) => n.toLocaleString(getLocale());
const getLocale = () => (tr("en", "es") === "es" ? "es-US" : "en-US");

function Bars({ rows, label }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    // A plain list of links (an image role would hide the links and orphan the items); each link's
    // name is its visible text, the hint added after it for screen readers.
    <ul className="rp-bars" aria-label={label}>
      {rows.map((r) => {
        const inner = (<>
          <span className="rp-name">{r.name}</span>
          <span className="rp-track"><span className="rp-fill" style={{ width: `${Math.max((100 * r.value) / max, r.value > 0 ? 1.5 : 0)}%`, background: r.color }} /></span>
          <span className="rp-num">{r.shown}</span>
          {r.to && r.hint && <span className="visually-hidden"> {r.hint}</span>}
          {r.to && <span className="rp-go" aria-hidden="true">›</span>}
        </>);
        return <li key={r.key}>{r.to ? <Link className="rp-bar" to={r.to}>{inner}</Link> : <div className="rp-bar">{inner}</div>}</li>;
      })}
    </ul>
  );
}

function Funnel() {
  const [f, setF] = useState(null);
  const [bad, setBad] = useState(false);
  useEffect(() => { loadBillFunnel().then(setF).catch(() => setBad(true)); }, []);
  if (bad) return <article className="rp"><h2>{tr("How many bills become law", "Cuántos proyectos se vuelven ley")}</h2><p className="note">{tr("Couldn't load the counts right now.", "No se pudieron cargar los conteos.")}</p></article>;
  const rows = f && [
    { key: "i", name: tr("Introduced", "Presentados"), value: f.introduced, shown: N(f.introduced), to: "/bills?range=congress" },
    { key: "1", name: tr("Passed a chamber", "Aprobados por una cámara"), value: f.oneChamber, shown: N(f.oneChamber), to: "/bills?range=congress&reached=chamber" },
    { key: "2", name: tr("Passed both", "Aprobados por ambas"), value: f.bothChambers, shown: N(f.bothChambers), to: "/bills?range=congress&reached=both" },
    { key: "l", name: tr("Became law", "Se hicieron ley"), value: f.law, shown: N(f.law), to: "/bills?range=congress&stage=law" },
  ].map((r) => ({ ...r, color: "var(--chart-1)" }));
  return (
    <article className="rp" aria-busy={!f}>
      <h2><Link to="/bills" className="tile-cover">
        {f ? tr(`Of ${N(f.introduced)} bills and resolutions introduced in the ${ordinal(f.congress)} Congress, ${N(f.law)} became law.`,
          `De ${N(f.introduced)} proyectos y resoluciones presentados en el ${ordinal(f.congress)} Congreso, ${N(f.law)} se hicieron ley.`)
          : tr("How many bills become law", "Cuántos proyectos se vuelven ley")}
      </Link></h2>
      {rows ? <Bars rows={rows} label={tr(`Bars from ${N(f.introduced)} introduced to ${N(f.law)} became law`, `Barras de ${N(f.introduced)} presentados a ${N(f.law)} hechos ley`)} /> : <p className="note">{tr("Loading…", "Cargando…")}</p>}
      <p className="rp-tap">{tr("Tap a bar to see those records.", "Toque una barra para ver esos registros.")}</p>
      <p className="rp-src">
        {tr("Source: ", "Fuente: ")}<a href="https://www.govinfo.gov/bulkdata/BILLSTATUS" rel="noopener">{tr("GovInfo bill status", "estado de proyectos, GovInfo")}</a>.{" "}
        {tr("Counts include resolutions, which only need one chamber.", "Los conteos incluyen resoluciones, que solo necesitan una cámara.")}
      </p>
      <p className="rp-links"><Link to="/bills">{tr("Browse the bills", "Ver los proyectos")}</Link> <Link to="/learn/how-a-bill-becomes-law">{tr("How a bill becomes law", "Cómo un proyecto se vuelve ley")}</Link></p>
    </article>
  );
}

function Budget() {
  const [b, setB] = useState(null);
  const [bad, setBad] = useState(false);
  useEffect(() => { loadBudget().then(setB).catch(() => setBad(true)); }, []);
  const y = b?.years.at(-1);
  if (bad) return <article className="rp"><h2>{tr("Federal budget", "Presupuesto federal")}</h2><p className="note">{tr("Couldn't load the budget right now.", "No se pudo cargar el presupuesto.")}</p></article>;
  return (
    <article className="rp" aria-busy={!y}>
      <h2><Link to="/budget" className="tile-cover">
        {y ? tr(`In fiscal year ${y.fiscal_year} the government spent ${trillions(y.outlays_total, tr)} and took in ${trillions(y.receipts_total, tr)}.`,
          `En el año fiscal ${y.fiscal_year} el gobierno gastó ${trillions(y.outlays_total, tr)} y recaudó ${trillions(y.receipts_total, tr)}.`)
          : tr("Federal budget", "Presupuesto federal")}
      </Link></h2>
      {y ? <Bars label={tr("Spent and took in, drawn to the same scale", "Gastó y recaudó, a la misma escala")} rows={[
        { key: "s", name: tr("Spent", "Gastó"), value: y.outlays_total, shown: trillions(y.outlays_total, tr), color: "var(--chart-out)", to: "/budget#spent" },
        { key: "t", name: tr("Took in", "Recaudó"), value: y.receipts_total, shown: trillions(y.receipts_total, tr), color: "var(--chart-in)", to: "/budget#took-in" },
      ]} /> : <p className="note">{tr("Loading…", "Cargando…")}</p>}
      <p className="rp-tap">{tr("Tap a bar to see those records.", "Toque una barra para ver esos registros.")}</p>
      <p className="rp-src">{tr("Source: ", "Fuente: ")}<a href={b?.sources?.mts ?? "https://fiscaldata.treasury.gov/"} rel="noopener">{tr("Treasury Monthly Statement", "Estado mensual del Tesoro")}</a>.</p>
      <p className="rp-links"><Link to="/budget">{tr("Where the money went", "En qué se gastó")}</Link></p>
    </article>
  );
}

// "Land doesn't vote. People do.": one circle per county, its area in proportion to the ballots cast there for
// President (CountyDots, the same map as the Electoral College page), replacing the hexagon map (Chris, Dec 17,
// 2026). Neutral grey: coloring by the county's winner stays opt-in on the Electoral College page (CLAUDE.md).
function People() {
  const [d, setD] = useState(null);
  const [bad, setBad] = useState(false);
  useEffect(() => { loadCountyDots().then(([geo, dots]) => setD({ geo, dots })).catch(() => setBad(true)); }, []);
  const noop = useMemo(() => () => {}, []);
  return (
    <article className="rp">
      <h2><Link to="/electoral-college" className="tile-cover">{tr("Land doesn't vote. People do.", "La tierra no vota. Las personas sí.")}</Link></h2>
      {d ? (
        <Link to="/electoral-college#cd-h" className="rp-map-link rp-dots" aria-label={tr("Open the county circle map", "Abrir el mapa de círculos por condado")}>
          <CountyDots geo={d.geo} dots={d.dots} color="none" onPick={noop} />
        </Link>
      ) : bad ? <p className="note">{tr("Couldn't load the map right now.", "No se pudo cargar el mapa.")}</p> : <div className="rp-map rp-map-empty" />}
      <p className="rp-cap">{tr(`Each circle is a county, sized by the ballots cast there for President in ${COUNTY_DOTS_YEAR}, not by its land.`,
        `Cada círculo es un condado, según las boletas emitidas allí para Presidente en ${COUNTY_DOTS_YEAR}, no según su superficie.`)}</p>
      <p className="rp-src">{tr("Source: ", "Fuente: ")}{d ? <a href={d.dots.source.url} rel="noopener">{`${d.dots.source.publisher}, ${d.dots.source.title}`}</a> : tr("MIT Election Data and Science Lab", "MIT Election Data and Science Lab")}{tr("; each state's certified results are the official count.", "; los resultados certificados de cada estado son el conteo oficial.")}</p>
      <p className="rp-links"><Link to={`/electoral-college?year=${COUNTY_DOTS_YEAR}&dots=winner#cd-h`}>{tr("Color by county winner", "Colorear por ganador del condado")}</Link> <Link to="/electoral-college">{tr("Electoral College", "Colegio Electoral")}</Link></p>
    </article>
  );
}

export default function RecordPictures({ row = false }) {
  return (
    <section className={row ? "rp-set rp-row" : "rp-set"} aria-label={tr("The record in pictures", "El registro en imágenes")}>
      <Funnel />
      <Budget />
      <People />
    </section>
  );
}
