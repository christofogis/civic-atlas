import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { tr } from "../../lib/lang.js";
import { ordinal } from "../../lib/format.js";
import { loadBillFunnel, loadBudget, loadElectoralTiles, trillions } from "../../lib/homeData.js";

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
      <h2>
        {f ? tr(`Of ${N(f.introduced)} bills and resolutions introduced in the ${ordinal(f.congress)} Congress, ${N(f.law)} became law.`,
          `De ${N(f.introduced)} proyectos y resoluciones presentados en el ${ordinal(f.congress)} Congreso, ${N(f.law)} se hicieron ley.`)
          : tr("How many bills become law", "Cuántos proyectos se vuelven ley")}
      </h2>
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
      <h2>
        {y ? tr(`In fiscal year ${y.fiscal_year} the government spent ${trillions(y.outlays_total, tr)} and took in ${trillions(y.receipts_total, tr)}.`,
          `En el año fiscal ${y.fiscal_year} el gobierno gastó ${trillions(y.outlays_total, tr)} y recaudó ${trillions(y.receipts_total, tr)}.`)
          : tr("Federal budget", "Presupuesto federal")}
      </h2>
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

// One hexagon per electoral vote, one grey, state outlines drawn in the page's text color.
const R = 10, W = Math.sqrt(3) * R;
const hexPos = (c, r) => [W / 2 + W * (c + 0.5 * (r & 1)) + 2, R + 1.5 * R * r + 2];
const corner = (x, y, i) => { const a = ((60 * i - 30) * Math.PI) / 180; return [x + R * Math.cos(a), y + R * Math.sin(a)]; };
const across = (c, r, i) => { const o = r & 1; return [[c + 1, r], o ? [c + 1, r + 1] : [c, r + 1], o ? [c, r + 1] : [c - 1, r + 1], [c - 1, r], o ? [c, r - 1] : [c - 1, r - 1], o ? [c + 1, r - 1] : [c, r - 1]][i]; };
const f1 = (n) => n.toFixed(1);

function Tiles() {
  const [t, setT] = useState(null);
  useEffect(() => { loadElectoralTiles().then(setT).catch(() => {}); }, []);
  const d = useMemo(() => {
    if (!t) return null;
    const at = new Map(t.tiles.map((x) => [`${x.col},${x.row}`, x.st]));
    let hex = "", edge = "";
    for (const x of t.tiles) {
      const [cx, cy] = hexPos(x.col, x.row);
      hex += "M" + [0, 1, 2, 3, 4, 5].map((i) => corner(cx, cy, i).map(f1).join(",")).join("L") + "Z";
      for (let i = 0; i < 6; i++) {
        if (at.get(across(x.col, x.row, i).join(",")) === x.st) continue;
        const [a, b] = [corner(cx, cy, i), corner(cx, cy, (i + 1) % 6)];
        edge += `M${f1(a[0])},${f1(a[1])}L${f1(b[0])},${f1(b[1])}`;
      }
    }
    return { hex, edge, w: W * (t.cols + 0.5) + 4, h: 2 * R + 1.5 * R * (t.rows - 1) + 4, total: t.tiles.length };
  }, [t]);
  return (
    <article className="rp">
      <h2>{tr("Land doesn't vote. People do.", "La tierra no vota. Las personas sí.")}</h2>
      {d ? (
        <Link to="/electoral-college" className="rp-map-link" aria-label={tr("Open the Electoral College map", "Abrir el mapa del Colegio Electoral")}><svg className="rp-map" viewBox={`0 0 ${d.w} ${d.h}`} role="img"
          aria-label={tr(`The United States drawn with one hexagon for each of its ${d.total} electoral votes`, `Estados Unidos dibujado con un hexágono por cada uno de sus ${d.total} votos electorales`)}>
          <path d={d.hex} fill="var(--chart-other)" stroke="var(--surface)" strokeWidth="1" />
          <path d={d.edge} fill="none" stroke="var(--text)" strokeWidth="1.2" strokeLinecap="round" />
        </svg></Link>
      ) : <div className="rp-map rp-map-empty" />}
      <p className="rp-cap">{tr("Each hexagon is one electoral vote, so a state's size here follows its people, not its land.", "Cada hexágono es un voto electoral, así que el tamaño de un estado aquí sigue a su gente, no a su tierra.")}</p>
      <p className="rp-src">{tr("Source: ", "Fuente: ")}<a href="https://www.archives.gov/electoral-college/allocation" rel="noopener">{tr("National Archives, electoral votes by state", "Archivos Nacionales, votos electorales por estado")}</a>.</p>
      <p className="rp-links"><Link to="/electoral-college">{tr("Electoral College", "Colegio Electoral")}</Link> <Link to="/map">{tr("District map", "Mapa de distritos")}</Link></p>
    </article>
  );
}

export default function RecordPictures({ row = false }) {
  return (
    <section className={row ? "rp-set rp-row" : "rp-set"} aria-label={tr("The record in pictures", "El registro en imágenes")}>
      <Funnel />
      <Budget />
      <Tiles />
    </section>
  );
}
