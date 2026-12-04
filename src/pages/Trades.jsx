import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import DownloadCsv from "../components/DownloadCsv.jsx";
import { PartyBadge } from "../components/PartyTag.jsx";
import SectionCard, { Stat, Stats } from "../components/SectionCard.jsx";
import { STATE_NAMES, stateName, partyBadge, date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { PERIODS, addRanges, isLate, periodBounds, rangeText, sortRows } from "../../lib/trades.js";

const nf = (n) => Number(n ?? 0).toLocaleString();
const money = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
// "$1,001 – $15,000", or "at least $1,001,002" when a filed range has no upper limit.
const range = (r) => rangeText(r, money, { atLeast: tr("at least", "al menos") });
const rangeOf = (x) => ({ min: x.vmin, max: x.vmax, open: x.open_ended });
const OWNER = { self: ["Self", "El propio miembro"], spouse: ["Spouse", "Cónyuge"], joint: ["Joint", "Conjunto"], "dependent child": ["Dependent child", "Hijo(a) dependiente"] };
const TYPE = { purchase: ["purchase", "compra"], sale: ["sale", "venta"], "sale (partial)": ["sale (partial)", "venta (parcial)"], exchange: ["exchange", "intercambio"] };
const ownerText = (o) => (OWNER[o] ? tr(...OWNER[o]) : o ?? "");
const typeText = (t) => (TYPE[t] ? tr(...TYPE[t]) : t);
const chamberText = (c) => (c === "senate" ? tr("Senate", "Senado") : tr("House", "Cámara"));
const partyKind = (p) => partyBadge(p)?.kind ?? "other";
const SOURCES = <>
  <a href="https://disclosures-clerk.house.gov/FinancialDisclosure" rel="noopener">{tr("House Clerk", "Secretario de la Cámara")}</a>{" · "}
  <a href="https://efdsearch.senate.gov/search/" rel="noopener">{tr("Senate eFD", "Senado eFD")}</a>
</>;

// Column header that sorts: a button inside the th, with aria-sort on the th.
function Th({ label, k, sort, setSort, align }) {
  const on = sort.k === k;
  return (
    <th aria-sort={on ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className={align === "right" ? "num" : undefined}>
      <button type="button" className="sort-btn" onClick={() => setSort({ k, dir: on && sort.dir === "asc" ? "desc" : "asc" })}>
        {label}<span aria-hidden="true">{on ? (sort.dir === "asc" ? " ▲" : " ▼") : ""}</span>
      </button>
    </th>
  );
}

// Transactions by month, purchases / sales / exchanges, as stacked columns. The figures are also in
// the table that opens under the chart. Months outside 2023 to now (dates as filed) are left out.
const SERIES = [["purchase", "Purchases", "Compras", "var(--chart-1)"], ["sale", "Sales", "Ventas", "var(--chart-2)"], ["exchange", "Exchanges", "Intercambios", "var(--chart-3)"]];
function MonthsChart({ months }) {
  const W = 480, H = 220, L = 38, R = 8, T = 10, B = 28;
  const now = new Date().toISOString().slice(0, 7);
  const shown = months.filter((m) => m.m >= "2023-01" && m.m <= now);
  const outside = months.filter((m) => !(m.m >= "2023-01" && m.m <= now)).reduce((s, m) => s + m.purchase + m.sale + m.exchange, 0);
  if (!shown.length) return null;
  const top = Math.max(...shown.map((m) => m.purchase + m.sale + m.exchange));
  const step = top <= 50 ? 10 : top <= 120 ? 20 : top <= 300 ? 50 : top <= 600 ? 100 : 200;
  const max = Math.ceil(top / step) * step;
  const bw = (W - L - R) / shown.length;
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const label = (m) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString(tr("en-US", "es-US"), { month: "short", year: "2-digit", timeZone: "UTC" });
  const every = shown.length > 30 ? 6 : shown.length > 14 ? 3 : 1;
  return (
    <div className="trades-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tr("Transactions reported, by month of the transaction and type. The table under the chart has the figures.", "Transacciones informadas, por mes de la transacción y tipo. La tabla bajo el gráfico tiene las cifras.")}>
        {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--border)" />
            <text x={L - 6} y={y(t) + 4} textAnchor="end" className="axis">{t}</text>
          </g>
        ))}
        {shown.map((m, i) => {
          let acc = 0;
          return (
            <g key={m.m}>
              {SERIES.map(([k, en, es, c]) => {
                const v = m[k]; if (!v) return null;
                const r = <rect key={k} x={L + i * bw + bw * 0.12} width={bw * 0.76} y={y(acc + v)} height={y(acc) - y(acc + v)} style={{ fill: c }}><title>{`${label(m.m)}: ${v} ${tr(en, es).toLowerCase()}`}</title></rect>;
                acc += v; return r;
              })}
              {i % every === 0 && <text x={L + i * bw + bw / 2} y={H - 8} textAnchor="middle" className="axis">{label(m.m)}</text>}
            </g>
          );
        })}
      </svg>
      <p className="legend fine">
        {SERIES.map(([k, en, es, c]) => <span key={k}><span className="swatch" style={{ background: c }} /> {tr(en, es)}</span>)}
      </p>
      {outside > 0 && <p className="fine">{tr(`${nf(outside)} transaction${outside === 1 ? " has" : "s have"} a date before 2023 or after today, as filed, and ${outside === 1 ? "isn't" : "aren't"} drawn.`, `${nf(outside)} transacci${outside === 1 ? "ón tiene" : "ones tienen"} una fecha anterior a 2023 o posterior a hoy, tal como se presentó, y no se ${outside === 1 ? "dibuja" : "dibujan"}.`)}</p>}
      <details className="fine">
        <summary>{tr("Show the figures", "Ver las cifras")}</summary>
        <table>
          <thead><tr><th>{tr("Month", "Mes")}</th>{SERIES.map(([k, en, es]) => <th key={k} className="num">{tr(en, es)}</th>)}</tr></thead>
          <tbody>{shown.map((m) => <tr key={m.m}><td>{label(m.m)}</td>{SERIES.map(([k]) => <td key={k} className="num">{nf(m[k])}</td>)}</tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}

// One security's transactions and the members who reported it, loaded when its row opens.
function SecurityDetail({ k, bounds }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    setD(null); setErr(false);
    db.rpc("trades_security", { p_key: k, p_from: bounds.from, p_to: bounds.to }).then(({ data, error }) => (error ? setErr(true) : setD(data)));
  }, [k, bounds.from, bounds.to]);
  if (err) return <p className="notice">{tr("Couldn't load these transactions right now.", "No se pudieron cargar estas transacciones en este momento.")}</p>;
  if (!d) return <p className="fine">{tr("Loading…", "Cargando…")}</p>;
  return (
    <>
      <p className="fine"><strong>{tr(`Members who reported it (${d.members.length})`, `Miembros que lo informaron (${d.members.length})`)}</strong>{": "}
        {d.members.map((m, i) => <span key={m.id}>{i ? "; " : ""}<Link to={`/member/${m.id}#trades`}>{m.name}</Link> <PartyBadge party={m.party} /> {m.state}{m.n > 1 ? ` (${m.n})` : ""}</span>)}.</p>
      <table>
        <thead><tr><th>{tr("Traded", "Fecha")}</th><th>{tr("Member", "Miembro")}</th><th>{tr("Type", "Tipo")}</th><th>{tr("Value as reported", "Valor informado")}</th><th>{tr("Owner", "Titular")}</th><th>{tr("Filing", "Informe")}</th></tr></thead>
        <tbody>
          {d.rows.map((t, i) => (
            <tr key={i}>
              <td>{date(t.date)}</td>
              <td><Link to={`/member/${t.id}#trades`}>{t.name}</Link> <PartyBadge party={t.party} /></td>
              <td>{typeText(t.type)}</td>
              <td>{t.amount}</td>
              <td>{ownerText(t.owner)}</td>
              <td>
                <a href={t.url} rel="noopener">{tr("Filed", "Presentado")} {date(t.filed)}</a>
                {t.amended && <div className="fine">{tr("in an amended report", "en un informe enmendado")}</div>}
                {isLate({ days_to_file: t.days, is_amendment: t.amended }) && <div className="fine">{tr(`${t.days} days after the trade`, `${t.days} días después de la transacción`)}</div>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {d.total > d.rows.length && <p className="fine">{tr(`Showing the ${d.rows.length} most recent of ${nf(d.total)}. Each member's page lists theirs.`, `Se muestran las ${d.rows.length} más recientes de ${nf(d.total)}. La página de cada miembro lista las suyas.`)}</p>}
    </>
  );
}

export default function Trades() {
  const [params, setParams] = useSearchParams();
  const period = PERIODS.some((p) => p.id === params.get("period")) ? params.get("period") : "119";
  const chamber = params.get("chamber") ?? "", party = params.get("party") ?? "", state = params.get("state") ?? "";
  const set = (k, v) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true }); };
  const bounds = useMemo(() => periodBounds(period), [period]);
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [mSort, setMSort] = useState({ k: "name", dir: "asc" });
  const [sSort, setSSort] = useState({ k: "n", dir: "desc" });
  const [open, setOpen] = useState(null);

  useEffect(() => {
    setData(null); setError(false); setOpen(null);
    db.rpc("trades_overview", { p_from: bounds.from, p_to: bounds.to }).then(({ data: d, error: e }) => (e ? setError(true) : setData(d)));
  }, [bounds.from, bounds.to]);

  const members = data?.members ?? [];
  const states = useMemo(() => [...new Set(members.map((m) => m.state))].sort((a, z) => (STATE_NAMES[a] ?? a).localeCompare(STATE_NAMES[z] ?? z)), [members]);
  const shown = useMemo(() => members.filter((m) => (!chamber || m.chamber === chamber) && (!party || partyKind(m.party) === party) && (!state || m.state === state)), [members, chamber, party, state]);
  const MGET = { name: (m) => m.last_name, chamber: (m) => m.chamber, state: (m) => m.state, n: (m) => m.n, purchases: (m) => m.purchases, sales: (m) => m.sales,
    value: (m) => Number(m.vmin), tickers: (m) => m.tickers, last: (m) => m.last_date, late: (m) => m.late };
  const mRows = useMemo(() => sortRows(shown, MGET[mSort.k], mSort.dir, (m) => m.name), [shown, mSort]);   // eslint-disable-line react-hooks/exhaustive-deps
  const mTotal = useMemo(() => ({ n: shown.reduce((s, m) => s + m.n, 0), value: addRanges(shown.map((m) => ({ min: m.vmin, max: m.vmax }))) }), [shown]);
  const SGET = { name: (s) => s.name, n: (s) => s.n, members: (s) => s.members, purchases: (s) => s.purchases, sales: (s) => s.sales, value: (s) => Number(s.vmin) };
  const sRows = useMemo(() => sortRows(data?.securities ?? [], SGET[sSort.k], sSort.dir, (s) => s.name), [data, sSort]);   // eslint-disable-line react-hooks/exhaustive-deps
  const s = data?.summary;
  const memberTh = (label, k, align) => <Th label={label} k={k} sort={mSort} setSort={setMSort} align={align} />;
  const secTh = (label, k, align) => <Th label={label} k={k} sort={sSort} setSort={setSSort} align={align} />;
  const pd = PERIODS.find((p) => p.id === period);
  const periodName = tr(pd.en, pd.es).toLowerCase();

  return (
    <main className="page wide trades">
      <h1>{tr("Stock trades reported by members of Congress", "Compraventa de acciones informada por miembros del Congreso")}</h1>
      <p className="lede">{tr("Members of Congress must report stock trades made by themselves, their spouse or dependent children. This page adds up those reports. Each figure comes from a filing you can open.", "Los miembros del Congreso deben informar las operaciones bursátiles hechas por ellos, su cónyuge o sus hijos dependientes. Esta página suma esos informes. Cada cifra proviene de un informe que usted puede abrir.")}{" "}
        <a href="#about-trades">{tr("What is and isn't covered", "Qué se incluye y qué no")}</a>.</p>

      <div className="toggle" role="group" aria-label={tr("Period (by date of the transaction)", "Período (por fecha de la transacción)")}>
        {PERIODS.map((p) => <button key={p.id} type="button" aria-pressed={p.id === period} className={p.id === period ? "on" : ""} onClick={() => set("period", p.id === "119" ? "" : p.id)}>{tr(p.en, p.es)}</button>)}
      </div>
      <p className="fine">{bounds.from ? tr(`Transactions dated ${date(bounds.from)} to ${date(bounds.to)}, as filed.`, `Transacciones con fecha del ${date(bounds.from)} al ${date(bounds.to)}, tal como se presentaron.`)
        : tr("Every transaction in the filings on record: reports filed since January 2025, with the transaction dates as filed (some earlier, one later than today).", "Todas las transacciones de los informes registrados: informes presentados desde enero de 2025, con las fechas de transacción tal como se presentaron (algunas anteriores, una posterior a hoy).")}</p>

      {error && <p className="notice">{tr("Couldn't load the trades summary right now.", "No se pudo cargar el resumen de operaciones en este momento.")}</p>}
      {!data && !error && <p>{tr("Loading…", "Cargando…")}</p>}

      {s && (
        <SectionCard title={tr("Summary", "Resumen")} sub={<>{tr("Source", "Fuente")}: {SOURCES}. <Link to="/methods#trades">{tr("About this data", "Sobre estos datos")}</Link>.</>}>
          {s.trades === 0 ? <p className="empty">{tr(`No transactions on record dated in ${periodName}.`, `No hay transacciones registradas con fecha en ${periodName}.`)}</p> : (
            <>
              <Stats>
                <Stat n={nf(s.trades)} label={tr("transactions reported", "transacciones informadas")} />
                <Stat n={nf(s.members)} label={tr("members who reported any", "miembros que informaron alguna")} />
                <Stat n={nf(s.purchases)} label={tr("purchases", "compras")} />
                <Stat n={nf(s.sales)} label={tr("sales, including partial", "ventas, incluidas parciales")} />
                {s.exchanges > 0 && <Stat n={nf(s.exchanges)} label={tr("exchanges", "intercambios")} />}
                <Stat n={nf(s.late)} label={tr(`of ${nf(s.original)} reported more than 45 days after the transaction`, `de ${nf(s.original)} informadas más de 45 días después de la transacción`)} />
              </Stats>
              <p><strong>{tr("Value as reported", "Valor informado")}: {range(rangeOf(s))}</strong></p>
              <p className="fine">{tr("Members report each transaction only as a range, such as $1,001 – $15,000, never an exact amount. The total adds every lower bound and every upper bound, so the true total is somewhere between the two; it is not a figure the filings state.", "Los miembros informan cada transacción solo como un rango, por ejemplo $1,001 – $15,000, nunca un monto exacto. El total suma todos los límites inferiores y todos los superiores, así que el total real está entre ambos; no es una cifra que declaren los informes.")}
                {s.open_ended > 0 && " " + tr(`${s.open_ended} filed range${s.open_ended === 1 ? " has" : "s have"} no upper limit (“Over $1,000,000”), so the upper total can't be given.`, `${s.open_ended} rango${s.open_ended === 1 ? " presentado no tiene" : "s presentados no tienen"} límite superior (“Más de $1,000,000”), por lo que no se puede dar el total superior.`)}</p>
              <p className="fine">{tr("Owner as filed", "Titular según el informe")}: {tr(`self ${nf(s.owner_self)}, spouse ${nf(s.owner_spouse)}, joint ${nf(s.owner_joint)}, dependent child ${nf(s.owner_child)}`, `el propio miembro ${nf(s.owner_self)}, cónyuge ${nf(s.owner_spouse)}, conjunto ${nf(s.owner_joint)}, hijo(a) dependiente ${nf(s.owner_child)}`)}{s.owner_other > 0 ? tr(`, other or not stated ${nf(s.owner_other)}`, `, otro o sin indicar ${nf(s.owner_other)}`) : ""}.
                {" "}{tr("Spouse and dependent-child transactions are counted as filed, with the owner shown in each listing.", "Las transacciones del cónyuge y de hijos dependientes se cuentan tal como se presentaron, con el titular indicado en cada listado.")}</p>
              {data.scanned_filings > 0 && <p className="fine">{tr(`${nf(data.scanned_filings)} report${data.scanned_filings === 1 ? " was" : "s were"} filed on paper in this period (by filing date) and ${data.scanned_filings === 1 ? "is" : "are"} not counted above: ${data.scanned_filings === 1 ? "it is" : "they are"} linked from the member's page but not itemized.`, `${nf(data.scanned_filings)} informe${data.scanned_filings === 1 ? " se presentó" : "s se presentaron"} en papel en este período (por fecha de presentación) y no se cuenta${data.scanned_filings === 1 ? "" : "n"} arriba: se enlaza${data.scanned_filings === 1 ? "" : "n"} desde la página del miembro pero no se detalla${data.scanned_filings === 1 ? "" : "n"}.`)}</p>}
              <h3>{tr("Transactions by month", "Transacciones por mes")}</h3>
              <MonthsChart months={data.months} />
            </>
          )}
        </SectionCard>
      )}

      {s?.trades > 0 && (
        <SectionCard id="members" title={tr("By member", "Por miembro")} sub={tr("Sorted A to Z by last name until you choose a column. Value sorts by the lower bound. Each name links to that member's trades.", "Orden alfabético por apellido hasta que elija una columna. El valor se ordena por el límite inferior. Cada nombre enlaza a las operaciones de ese miembro.")}>
          <div className="filters">
            <label>{tr("Chamber", "Cámara")}{" "}
              <select value={chamber} onChange={(e) => set("chamber", e.target.value)}>
                <option value="">{tr("Both", "Ambas")}</option><option value="senate">{tr("Senate", "Senado")}</option><option value="house">{tr("House", "Cámara de Representantes")}</option>
              </select></label>
            <label>{tr("Party", "Partido")}{" "}
              <select value={party} onChange={(e) => set("party", e.target.value)}>
                <option value="">{tr("All", "Todos")}</option><option value="d">{tr("Democratic", "Demócrata")} (D)</option><option value="r">{tr("Republican", "Republicano")} (R)</option><option value="other">{tr("Independent and other", "Independiente y otros")}</option>
              </select></label>
            <label>{tr("State", "Estado")}{" "}
              <select value={state} onChange={(e) => set("state", e.target.value)}>
                <option value="">{tr("All", "Todos")}</option>{states.map((st) => <option key={st} value={st}>{stateName(st)}</option>)}
              </select></label>
          </div>
          <p className="fine">{tr(`${shown.length} member${shown.length === 1 ? "" : "s"}, ${nf(mTotal.n)} transaction${mTotal.n === 1 ? "" : "s"}, value as reported ${range(mTotal.value)}.`, `${shown.length} miembro${shown.length === 1 ? "" : "s"}, ${nf(mTotal.n)} transacci${mTotal.n === 1 ? "ón" : "ones"}, valor informado ${range(mTotal.value)}.`)}</p>
          <table className="trades-members">
            <thead><tr>
              {memberTh(tr("Member", "Miembro"), "name")}{memberTh(tr("Chamber", "Cámara"), "chamber")}{memberTh(tr("State", "Estado"), "state")}
              {memberTh(tr("Transactions", "Transacciones"), "n", "right")}{memberTh(tr("Purchases", "Compras"), "purchases", "right")}{memberTh(tr("Sales", "Ventas"), "sales", "right")}
              {memberTh(tr("Value as reported", "Valor informado"), "value")}{memberTh(tr("Tickers", "Símbolos"), "tickers", "right")}{memberTh(tr("Latest trade", "Última transacción"), "last")}{memberTh(tr("Over 45 days", "Más de 45 días"), "late", "right")}
            </tr></thead>
            <tbody>
              {mRows.map((m) => (
                <tr key={m.id}>
                  <td className="tm-name"><Link to={`/member/${m.id}#trades`}>{m.name}</Link> <PartyBadge party={m.party} /></td>
                  <td className="tm-where" data-label="">{chamberText(m.chamber)}</td><td className="tm-where">{m.state}</td>
                  <td className="num" data-label={tr("Transactions", "Transacciones")}>{nf(m.n)}</td><td className="num" data-label={tr("Purchases", "Compras")}>{nf(m.purchases)}</td><td className="num" data-label={tr("Sales", "Ventas")}>{nf(m.sales)}</td>
                  <td className="tm-value" data-label={tr("Value as reported", "Valor informado")}>{range(rangeOf(m))}</td><td className="num" data-label={tr("Tickers", "Símbolos")}>{nf(m.tickers)}</td><td data-label={tr("Latest trade", "Última transacción")}>{date(m.last_date)}</td><td className="num" data-label={tr("Over 45 days", "Más de 45 días")}>{nf(m.late)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!shown.length && <p className="empty">{tr("No members match these filters.", "Ningún miembro coincide con estos filtros.")}</p>}
          <p className="fine">{tr("“Over 45 days”: transactions first reported in an original (not amended) filing more than 45 days after the transaction date as filed. The reporting deadline is set by the STOCK Act, 5 U.S.C. § 13105(l). Exchanges are counted in Transactions but not in Purchases or Sales.", "“Más de 45 días”: transacciones informadas por primera vez en un informe original (no enmendado) más de 45 días después de la fecha de transacción presentada. El plazo lo fija la Ley STOCK, 5 U.S.C. § 13105(l). Los intercambios se cuentan en Transacciones, no en Compras ni en Ventas.")}</p>
          <DownloadCsv rows={mRows} filename="trades-by-member" columns={[
            ["Member", (m) => m.name], ["Party", (m) => m.party], ["Chamber", (m) => m.chamber], ["State", (m) => m.state], ["Transactions", (m) => m.n],
            ["Purchases", (m) => m.purchases], ["Sales", (m) => m.sales], ["Value lower bound (sum)", (m) => m.vmin], ["Value upper bound (sum)", (m) => m.vmax ?? ""],
            ["Distinct tickers", (m) => m.tickers], ["Latest trade", (m) => m.last_date], ["Reported over 45 days after", (m) => m.late], ["Page", (m) => `${window.location.origin}/member/${m.id}#trades`],
          ]} />
        </SectionCard>
      )}

      {s?.trades > 0 && (
        <SectionCard id="securities" title={tr("Most traded securities", "Valores más negociados")}
          sub={tr(`The ${nf(data.securities.length)} with the most transactions of ${nf(data.securities_total)} named in the filings, by ticker or, with none, the asset name as filed. This ranks securities, not people. Open a row to see its transactions.`, `Los ${nf(data.securities.length)} con más transacciones de ${nf(data.securities_total)} mencionados en los informes, por símbolo o, si no hay, por el nombre del activo presentado. Esto ordena valores, no personas. Abra una fila para ver sus transacciones.`)}>
          <table>
            <thead><tr>
              {secTh(tr("Security as filed", "Valor según el informe"), "name")}{secTh(tr("Transactions", "Transacciones"), "n", "right")}{secTh(tr("Members", "Miembros"), "members", "right")}
              {secTh(tr("Purchases", "Compras"), "purchases", "right")}{secTh(tr("Sales", "Ventas"), "sales", "right")}{secTh(tr("Value as reported", "Valor informado"), "value")}
            </tr></thead>
            <tbody>
              {sRows.map((x) => (
                <Fragment key={x.k}>
                  <tr>
                    <td><button type="button" className="link" aria-expanded={open === x.k} onClick={() => setOpen(open === x.k ? null : x.k)}>
                      <span aria-hidden="true">{open === x.k ? "▾ " : "▸ "}</span>{x.ticker ? <strong>{x.ticker}</strong> : null}{x.ticker ? " · " : ""}{x.name}</button></td>
                    <td className="num">{nf(x.n)}</td><td className="num">{nf(x.members)}</td><td className="num">{nf(x.purchases)}</td><td className="num">{nf(x.sales)}</td>
                    <td>{range(rangeOf(x))}</td>
                  </tr>
                  {open === x.k && <tr className="trades-open"><td colSpan={6}><SecurityDetail k={x.k} bounds={bounds} /></td></tr>}
                </Fragment>
              ))}
            </tbody>
          </table>
          <DownloadCsv rows={sRows} filename="trades-by-security" columns={[
            ["Security as filed", (x) => x.name], ["Ticker", (x) => x.ticker ?? ""], ["Transactions", (x) => x.n], ["Members", (x) => x.members], ["Purchases", (x) => x.purchases],
            ["Sales", (x) => x.sales], ["Value lower bound (sum)", (x) => x.vmin], ["Value upper bound (sum)", (x) => x.vmax ?? ""],
          ]} />
        </SectionCard>
      )}

      <SectionCard id="about-trades" title={tr("What these reports cover", "Qué cubren estos informes")}>
        <ul className="learn-points">
          <li>{tr("Members must report each purchase, sale or exchange of stocks, bonds and similar securities over $1,000 made by themselves, their spouse or a dependent child, within 30 days of being notified and no later than 45 days after the transaction (STOCK Act; 5 U.S.C. § 13105(l)).", "Los miembros deben informar cada compra, venta o intercambio de acciones, bonos y valores similares de más de $1,000 hecho por ellos, su cónyuge o un hijo dependiente, dentro de los 30 días de ser notificados y a más tardar 45 días después de la transacción (Ley STOCK; 5 U.S.C. § 13105(l)).")}</li>
          <li>{tr("Not every holding is covered. Transaction reports aren't required for a widely held investment fund that is publicly traded or widely diversified and that the member doesn't control (Pub. L. 112-105, § 14). What a member's own report lists is what is shown here, as filed.", "No todos los activos están cubiertos. No se exigen informes de transacciones para un fondo de inversión ampliamente diversificado o que cotiza en bolsa y que el miembro no controla (Ley Pública 112-105, § 14). Aquí se muestra lo que figura en el informe de cada miembro, tal como se presentó.")}</li>
          <li>{tr("Values are ranges set by the disclosure form. The totals here are ranges too.", "Los valores son rangos fijados por el formulario de divulgación. Los totales aquí también son rangos.")}</li>
          <li>{tr("Reports filed on paper are scanned images. They are linked from the member's page but not itemized, so they are not in these counts.", "Los informes presentados en papel son imágenes escaneadas. Se enlazan desde la página del miembro pero no se detallan, por lo que no están en estos conteos.")}</li>
          <li>{tr("This page shows what was reported and when. It does not show prices or returns, and it says nothing about why anyone traded or how a trade relates to votes, hearings or news.", "Esta página muestra lo que se informó y cuándo. No muestra precios ni rendimientos, y no dice nada sobre por qué alguien operó ni cómo se relaciona una operación con votos, audiencias o noticias.")}</li>
          <li>{tr("By law (5 U.S.C. § 13107), these reports may not be used for any commercial purpose other than news media dissemination to the public, for a credit rating, or to solicit money. Civic Atlas shows them free and non-commercially.", "Por ley (5 U.S.C. § 13107), estos informes no pueden usarse con fines comerciales, salvo su difusión al público por medios de comunicación, ni para calificaciones de crédito ni para solicitar dinero. Civic Atlas los muestra de forma gratuita y sin fines comerciales.")}</li>
        </ul>
        <p className="fine"><Link to="/methods#trades">{tr("How this site handles trade data", "Cómo este sitio maneja los datos de operaciones")}</Link></p>
      </SectionCard>
    </main>
  );
}
