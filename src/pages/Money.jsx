import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { getLang, tr } from "../lib/lang.js";
import { date, money, stateName } from "../lib/format.js";
import { PartyTag } from "../components/PartyTag.jsx";
import DownloadCsv from "../components/DownloadCsv.jsx";
import { WhoCanGive, KindsOfCommittees, EmployerLine, NotShownDetails, MoneyLinks } from "../components/MoneyGuide.jsx";
import { WhoCanGiveEs, KindsOfCommitteesEs, EmployerLineEs, NotShownDetailsEs, MoneyLinksEs } from "../components/MoneyGuideEs.jsx";
import MoneyFirst from "../components/MoneyFirst.jsx";
import { Disclosure } from "../components/Fold.jsx";
import { SRC } from "../lib/moneySources.js";
import { EmployerLookup, PacLookup } from "../components/EmployerLookup.jsx";
import { comparePath } from "../../lib/moneyGroup.js";

// /money: the answer first (the visitor's own members, or a way to find them; three basics; two buttons),
// then everything else behind taps: the table of every member, the employer and PAC lookups, and the
// explainer (MoneyGuide / MoneyGuideEs). The table is every current member's campaign money for one cycle, from public/data/money/congress.json (scripts/data/money-compare.mjs, rules in
// lib/moneyCompare.js). Sorting is offered, never imposed: the table opens in alphabetical order, and
// no column is labeled as a ranking. Money is described here only; nothing on this page refers to votes.

let file;
export const loadMoneyTable = () => (file ??= fetch("/data/money/congress.json").then((r) => (r.ok ? r.json() : null)).catch(() => null));

const pctText = (x) => (x == null ? null : x === 0 ? null : x < 0.005 ? tr("under 1%", "menos de 1%") : `${Math.round(x * 100)}%`);
const NONE = () => tr("None reported", "Nada declarado");
const NOT_COLLECTED = () => tr("Not collected", "No recopilado");
const office = (o) => ({ house: tr("House", "la Cámara"), senate: tr("Senate", "el Senado"), president: tr("President", "la Presidencia") })[o] ?? o;
const cycleLabel = (c) => `${c - 1}–${c}`;

// Each column: what it shows, how a value reads, and where it comes from. `share` columns are fractions.
function columns(cycle, hasLoans) {
  const cols = [
    { key: "receipts", label: tr("Raised", "Recaudado"), kind: "money",
      note: tr("All money the campaign committee took in during the cycle (FEC total receipts), including transfers from its joint fundraising committees and any loans.", "Todo el dinero que recibió el comité de campaña en el ciclo (ingresos totales de la FEC), incluidas transferencias de sus comités conjuntos de recaudación y cualquier préstamo."),
      src: [SRC.totals, tr("OpenFEC candidate totals", "Totales de candidatos de OpenFEC")] },
    { key: "smallShare", label: tr("Gifts of $200 or less", "Donaciones de $200 o menos"), kind: "share",
      note: tr("Contributions from individuals of $200 or less (unitemized), as a share of all money raised.", "Contribuciones de personas de $200 o menos (no detalladas), como parte de todo lo recaudado."),
      src: [SRC.sizes, tr("OpenFEC receipts by size", "Ingresos por monto de OpenFEC")] },
    { key: "pacShare", label: tr("From PACs", "De PAC"), kind: "share",
      note: tr("Contributions from political action committees and other non-party committees, as a share of all money raised.", "Contribuciones de comités de acción política y otros comités que no son de partido, como parte de todo lo recaudado."),
      src: [SRC.totals, tr("OpenFEC candidate totals", "Totales de candidatos de OpenFEC")] },
    { key: "inStateShare", label: tr("Itemized gifts from home state", "Donaciones detalladas del propio estado"), kind: "share",
      note: tr("Itemized contributions from individuals (donors giving over $200 in the cycle) with an address in the member's state, as a share of all itemized individual contributions. Smaller gifts have no address on file.", "Contribuciones detalladas de personas (donantes que dieron más de $200 en el ciclo) con dirección en el estado del miembro, como parte de todas las contribuciones individuales detalladas. Las donaciones menores no tienen dirección registrada."),
      src: [SRC.states, tr("OpenFEC receipts by state", "Ingresos por estado de OpenFEC")] },
    { key: "partyMoney", label: tr("From party committees", "De comités de partido"), kind: "money",
      note: tr("Contributions to the campaign from party committees. Party spending coordinated with the campaign is not included.", "Contribuciones de comités de partido a la campaña. No incluye el gasto del partido coordinado con la campaña."),
      src: [SRC.totals, tr("OpenFEC candidate totals", "Totales de candidatos de OpenFEC")] },
    { key: "selfFunding", label: tr("Candidate's own contributions", "Contribuciones del propio candidato"), kind: "money",
      note: tr("Money the candidate gave the campaign from personal funds (not loans).", "Dinero que el candidato dio a la campaña de sus fondos personales (no préstamos)."),
      src: [SRC.totals, tr("OpenFEC candidate totals", "Totales de candidatos de OpenFEC")] },
  ];
  if (hasLoans) cols.push({ key: "loansFromCandidate", label: tr("Loans from candidate", "Préstamos del candidato"), kind: "money",
    note: tr("Loans the candidate made or guaranteed to the campaign during the cycle.", "Préstamos que el candidato hizo o garantizó a la campaña durante el ciclo."),
    src: [SRC.totals, tr("OpenFEC candidate totals", "Totales de candidatos de OpenFEC")] });
  cols.push(
    { key: "debt", label: tr("Debts owed", "Deudas"), kind: "money",
      note: tr("Debts the campaign reported owing at the end of its latest report.", "Deudas que la campaña declaró al cierre de su informe más reciente."),
      src: [SRC.totals, tr("OpenFEC candidate totals", "Totales de candidatos de OpenFEC")] },
    { key: "outsideFor", label: tr("Outside spending for", "Gasto externo a favor"), kind: "money",
      note: tr("Independent expenditures supporting the candidate, by groups not coordinating with the campaign (FEC Schedule E, processed reports).", "Gastos independientes a favor del candidato, de grupos que no coordinan con la campaña (Anexo E de la FEC, informes procesados)."),
      src: [SRC.outside, tr("FEC independent expenditures", "Gastos independientes de la FEC")] },
    { key: "outsideAgainst", label: tr("Outside spending against", "Gasto externo en contra"), kind: "money",
      note: tr("Independent expenditures opposing the candidate (FEC Schedule E, processed reports).", "Gastos independientes en contra del candidato (Anexo E de la FEC, informes procesados)."),
      src: [SRC.outside, tr("FEC independent expenditures", "Gastos independientes de la FEC")] },
  );
  return cols;
}

function Cell({ col, v, extra }) {
  const cls = `num${extra ? " extra" : ""}`;
  if (v === undefined || v === null) return <td className={`${cls} muted`}>{NOT_COLLECTED()}</td>;
  if (col.kind === "share") return <td className={cls}>{v === 0 ? <span className="muted">{NONE()}</span> : pctText(v)}</td>;
  return <td className={cls}>{v === 0 ? <span className="muted">{NONE()}</span> : money(v)}</td>;
}

const MEDIAN_NOTE = () => ({
  label: tr("Chamber median", "Mediana de la cámara"),
  note: tr("Half of the chamber's members are above the median and half below. Counted over voting members with totals on file; delegates and the resident commissioner are listed but not counted. A member with no data in a column is left out of that column's median.", "La mitad de los miembros de la cámara está por encima de la mediana y la otra mitad por debajo. Se cuenta entre los miembros con voto que tienen totales registrados; los delegados y el comisionado residente aparecen en la lista pero no se cuentan. Un miembro sin datos en una columna queda fuera de la mediana de esa columna."),
});

function MedianRow({ chamber, med, cols }) {
  if (!med) return null;
  return (
    <tr className="median-row">
      <th scope="row"><span className="median-tag">{tr("Chamber median", "Mediana de la cámara")}</span>
        <span className="median-of">{chamber === "house" ? tr("House", "Cámara") : tr("Senate", "Senado")} · {tr(`${med.members} members`, `${med.members} miembros`)}</span></th>
      {cols.map((c, i) => <td key={c.key} className={`num${i >= 3 ? " extra" : ""}`}>{med[c.key] == null ? "—" : med[c.key] === 0 ? (c.kind === "share" ? "0%" : "$0") : c.kind === "share" ? pctText(med[c.key]) : money(med[c.key])}</td>)}
      <td className="extra" />
    </tr>
  );
}

// Opens a closed section (and any section around it) that an in-page link points at, then scrolls to it.
export function openAnchor(id) {
  const el = id && document.getElementById(id);
  if (!el) return false;
  for (let n = el; n; n = n.parentElement) if (n.tagName === "DETAILS") n.open = true;
  requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
  return true;
}
function useOpenAnchor(ready) {
  const { hash } = useLocation();
  useEffect(() => { openAnchor(hash.slice(1)); }, [hash, ready]);
  useEffect(() => { const f = () => openAnchor(location.hash.slice(1)); window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
}

// A section that opens in place and builds its contents only when first opened (the table and the
// lookups are heavy and most visitors never need them).
function Lazy({ id, title, summary, children }) {
  const [seen, setSeen] = useState(false);
  return <Disclosure id={id} title={title} summary={summary} onToggle={(o) => o && setSeen(true)}>{seen ? children : null}</Disclosure>;
}

function MoneyTable({ data }) {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [more, setMore] = useState(false);
  const [info, setInfo] = useState(null); // { key, label, note, src } of the column whose ⓘ is open
  const [cue, setCue] = useState(false);
  const scroller = useRef(null);
  const infoFrom = useRef(null);
  const chamber = ["house", "senate"].includes(params.get("chamber")) ? params.get("chamber") : "";
  const state = /^[A-Z]{2}$/.test(params.get("state") ?? "") ? params.get("state") : "";
  const party = ["Democrat", "Republican", "Independent"].includes(params.get("party")) ? params.get("party") : "";
  const sortKey = params.get("sort") ?? "";
  const desc = params.get("dir") === "desc";
  const set = (k, v) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true, preventScrollReset: true }); };

  const cols = useMemo(() => columns(data.cycle, data.hasLoans), [data]);
  const rows = useMemo(() => {
    const t = q.trim().normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const fold = (x) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const r = data.rows.filter((x) => (!chamber || x.chamber === chamber) && (!state || x.state === state) && (!party || x.party === party)
      && (!t || fold(x.name).includes(t) || fold(x.sortName).includes(t)));
    if (!sortKey || !cols.some((c) => c.key === sortKey)) return r; // file order: alphabetical by last name
    // Missing values always go last, whichever direction.
    return [...r].sort((a, z) => {
      const va = a[sortKey], vz = z[sortKey];
      if (va == null || vz == null) return (va == null) - (vz == null);
      return (desc ? vz - va : va - vz) || a.sortName.localeCompare(z.sortName);
    });
  }, [data, chamber, state, party, sortKey, desc, cols, q]);

  const measure = useCallback(() => {
    const el = scroller.current;
    if (el) setCue(el.scrollWidth > el.clientWidth + 4 && el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);
  useEffect(() => { measure(); window.addEventListener("resize", measure); return () => window.removeEventListener("resize", measure); }, [measure, more, rows.length, chamber]);
  useEffect(() => {
    if (!info) return;
    const f = (e) => { if (e.key === "Escape") { setInfo(null); infoFrom.current?.focus(); } };
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, [info]);

  const states = [...new Set(data.rows.map((r) => r.state))].sort((a, z) => stateName(a).localeCompare(stateName(z)));
  const sortBy = (k) => {
    const n = new URLSearchParams(params);
    if (sortKey !== k) { n.set("sort", k); n.set("dir", "desc"); }
    else if (desc) n.set("dir", "asc");
    else { n.delete("sort"); n.delete("dir"); }
    setParams(n, { replace: true, preventScrollReset: true });
  };
  const ariaSort = (k) => (sortKey === k ? (desc ? "descending" : "ascending") : undefined);
  const arrow = (k) => (sortKey === k ? (desc ? " ↓" : " ↑") : "");
  const infoBtn = (item) => (
    <button type="button" className="info" aria-label={tr(`What "${item.label}" means`, `Qué significa "${item.label}"`)} aria-expanded={info?.key === item.key} aria-controls="money-info"
      onClick={(e) => { infoFrom.current = e.currentTarget; setInfo(info?.key === item.key ? null : item); }}>ⓘ</button>
  );
  const median = MEDIAN_NOTE();

  return (
    <>
      <p>
        {tr(`Every current member's own campaign committee in the ${cycleLabel(data.cycle)} election cycle, from reports filed with the FEC. Each row's reports run through the date in its last column; the latest is ${date(data.throughLatest)}.`,
          `El comité de campaña de cada miembro actual en el ciclo electoral ${cycleLabel(data.cycle)}, según los informes presentados ante la FEC. Los informes de cada fila llegan hasta la fecha de su última columna; la más reciente es el ${date(data.throughLatest)}.`)}
      </p>
      <div className="filters">
        <label>{tr("Name", "Nombre")}{" "}
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" placeholder={tr("Search by name", "Buscar por nombre")} />
        </label>
        <label>{tr("Chamber", "Cámara")}{" "}
          <select value={chamber} onChange={(e) => set("chamber", e.target.value)}>
            <option value="">{tr("Both", "Ambas")}</option>
            <option value="house">{tr("House", "Cámara de Representantes")}</option>
            <option value="senate">{tr("Senate", "Senado")}</option>
          </select>
        </label>
        <label>{tr("State", "Estado")}{" "}
          <select value={state} onChange={(e) => set("state", e.target.value)}>
            <option value="">{tr("All", "Todos")}</option>
            {states.map((s) => <option key={s} value={s}>{stateName(s)}</option>)}
          </select>
        </label>
        <label>{tr("Party", "Partido")}{" "}
          <select value={party} onChange={(e) => set("party", e.target.value)}>
            <option value="">{tr("All", "Todos")}</option>
            <option value="Democrat">{tr("Democrat", "Demócrata")}</option>
            <option value="Republican">{tr("Republican", "Republicano")}</option>
            <option value="Independent">{tr("Independent", "Independiente")}</option>
          </select>
        </label>
      </div>
      <p className="fine" aria-live="polite">
        {tr(`${rows.length} member${rows.length === 1 ? "" : "s"}`, `${rows.length} miembro${rows.length === 1 ? "" : "s"}`)}
        {sortKey ? tr(`, sorted by ${cols.find((c) => c.key === sortKey)?.label.toLowerCase()}. `, `, ordenados por ${cols.find((c) => c.key === sortKey)?.label.toLowerCase()}. `) : tr(", in alphabetical order (no ranking). ", ", en orden alfabético (sin clasificación). ")}
        {tr("Tap a column heading to sort by it; tap ⓘ to see what it means.", "Toque el encabezado de una columna para ordenar por ella; toque ⓘ para ver qué significa.")}
        {sortKey && <> <button type="button" className="link" onClick={() => { const n = new URLSearchParams(params); n.delete("sort"); n.delete("dir"); setParams(n, { replace: true, preventScrollReset: true }); }}>{tr("Back to alphabetical order", "Volver al orden alfabético")}</button></>}
      </p>
      <p className="more-cols">
        <button type="button" className="button-outline" aria-pressed={more} onClick={() => setMore(!more)}>{more ? tr("Fewer columns", "Menos columnas") : tr("More columns", "Más columnas")}</button>
      </p>
      <div className={`money-wrap${cue ? " has-more" : ""}`}>
        {cue && <p className="scroll-cue" aria-hidden="true">{tr("Swipe or scroll sideways for more columns →", "Deslice o desplácese hacia un lado para ver más columnas →")}</p>}
        <div ref={scroller} onScroll={measure} className="table-scroll money-scroll" tabIndex={0} role="region" aria-label={tr("Campaign money table, scrolls sideways", "Tabla de dinero de campaña, se desplaza hacia los lados")}>
          <table className={`money-table${more ? " show-more" : ""}`}>
            <caption className="visually-hidden">{tr(`Campaign money of current members of Congress, ${cycleLabel(data.cycle)} cycle`, `Dinero de campaña de los miembros actuales del Congreso, ciclo ${cycleLabel(data.cycle)}`)}</caption>
            <thead>
              <tr>
                <th scope="col">{tr("Member", "Miembro")}</th>
                {cols.map((c, i) => (
                  <th key={c.key} scope="col" className={`num${i >= 3 ? " extra" : ""}`} aria-sort={ariaSort(c.key)}>
                    <button type="button" className="sort" onClick={() => sortBy(c.key)}>{c.label}{arrow(c.key)}</button>{infoBtn(c)}
                  </th>
                ))}
                <th scope="col" className="extra">{tr("Reports through", "Informes hasta")}</th>
              </tr>
              {(!chamber || chamber === "house") && <MedianRow chamber="house" med={data.medians.house} cols={cols} />}
              {(!chamber || chamber === "senate") && <MedianRow chamber="senate" med={data.medians.senate} cols={cols} />}
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row">
                    <Link to={`/member/${r.id}#money`}>{r.name}</Link> <PartyTag p={r} />
                    {r.others.length > 0 && (
                      <span className="fine others">
                        {r.others.map((o) => (
                          <span key={o.fecId}> {tr(`Also a candidate for ${office(o.office)} this cycle: `, `También candidato(a) a ${office(o.office)} en este ciclo: `)}
                            <a href={SRC.fecByCandidate(o.fecId, data.cycle)}>{o.receipts ? tr(`${money(o.receipts)} raised`, `${money(o.receipts)} recaudados`) : tr("no receipts reported", "sin ingresos declarados")}</a>.</span>
                        ))}
                      </span>
                    )}
                  </th>
                  {r.fecId ? (
                    <>
                      {cols.map((c, i) => <Cell key={c.key} col={c} v={r[c.key]} extra={i >= 3} />)}
                      <td className="nowrap extra"><a href={SRC.fecByCandidate(r.fecId, data.cycle)}>{r.through ? date(r.through) : tr("FEC.gov", "FEC.gov")}</a></td>
                    </>
                  ) : (
                    <td colSpan={Math.min(cols.length + 1, more ? 99 : 3)} className="muted">
                      {tr(`No ${r.chamber === "house" ? "House" : "Senate"} campaign totals for this cycle on file.`, `No hay totales de campaña para ${r.chamber === "house" ? "la Cámara" : "el Senado"} en este ciclo.`)}
                    </td>
                  )}
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={cols.length + 2} className="muted">{tr("No current member matches.", "Ningún miembro actual coincide.")}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      <p className="fine">{tr("On a phone the report date and FEC link for each member are under “More columns”; the same links are on each member's page.", "En un teléfono, la fecha del informe y el enlace de la FEC de cada miembro están en “Más columnas”; los mismos enlaces están en la página de cada miembro.")}</p>
      <button type="button" className="info info-median" onClick={(e) => { infoFrom.current = e.currentTarget; setInfo(info?.key === "median" ? null : { key: "median", label: median.label, note: median.note }); }} aria-expanded={info?.key === "median"} aria-controls="money-info">ⓘ {tr("What is the chamber median?", "¿Qué es la mediana de la cámara?")}</button>
      {info && (
        <div id="money-info" className="info-pop" role="dialog" aria-label={info.label}>
          <p><strong>{info.label}</strong></p>
          <p>{info.note}{info.src && <> {tr("Source", "Fuente")}: <a href={info.src[0]}>{info.src[1]}</a>.</>}</p>
          <button type="button" className="button-outline" autoFocus onClick={() => { setInfo(null); infoFrom.current?.focus(); }}>{tr("Close", "Cerrar")}</button>
        </div>
      )}
      <DownloadCsv rows={rows} filename={`campaign-money-${data.cycle}`}
        columns={[["Member", (r) => r.name], ["Bioguide ID", (r) => r.id], ["Party", (r) => r.party], ["Chamber", (r) => r.chamber], ["State", (r) => r.state], ["District", (r) => r.district ?? ""],
          ["FEC candidate ID", (r) => r.fecId ?? ""], ...cols.map((c) => [c.kind === "share" ? `${c.label} (share)` : c.label, (r) => r[c.key] ?? ""]), ["Reports through", (r) => r.through ?? ""]]} />
    </>
  );
}

// The long notes that used to follow the table: what each column shows, medians, "none reported",
// and how terms and other campaigns are counted. The columns' definitions are also behind the ⓘ on each heading.
function ReadingNumbers({ data }) {
  const cols = useMemo(() => (data ? columns(data.cycle, data.hasLoans) : []), [data]);
  return (
    <>
      <h3>{tr("What each column shows", "Qué muestra cada columna")}</h3>
      {data ? (
        <dl className="defs fine-defs">
          {cols.map((c) => (
            <div key={c.key}>
              <dt>{c.label}</dt>
              <dd>{c.note} {tr("Source", "Fuente")}: <a href={c.src[0]}>{c.src[1]}</a>.</dd>
            </div>
          ))}
          <div>
            <dt>{tr("Medians", "Medianas")}</dt>
            <dd>{MEDIAN_NOTE().note}</dd>
          </div>
          <div>
            <dt>{tr("None reported, not collected", "Nada declarado, no recopilado")}</dt>
            <dd>{tr("\"None reported\" means the campaign's reports show nothing on that line. \"Not collected\" means this site doesn't have that detail for the campaign yet.", "\"Nada declarado\" significa que los informes de la campaña no muestran nada en esa línea. \"No recopilado\" significa que este sitio aún no tiene ese detalle para la campaña.")}</dd>
          </div>
        </dl>
      ) : <p className="fine">{tr("Loading…", "Cargando…")}</p>}
      <p className="fine">
        {tr("Senators serve six-year terms, so only about a third of them were on the ballot in this cycle; the rest raised money toward a later election. House members run every two years. Members who also ran for another office in the cycle are shown with their campaign for the seat they hold, and the other campaign is noted beside their name, not added in, because money can move between a candidate's committees. ", "Los senadores tienen períodos de seis años, así que solo alrededor de un tercio estuvo en la boleta en este ciclo; los demás recaudaron dinero para una elección posterior. Los miembros de la Cámara se postulan cada dos años. Los miembros que también se postularon a otro cargo en el ciclo aparecen con su campaña por el escaño que ocupan, y la otra campaña se indica junto a su nombre, sin sumarla, porque el dinero puede pasar entre los comités de un candidato. ")}
        <Link to="/methods#money-rules">{tr("Rules for money figures", "Reglas para las cifras de dinero")}</Link>.
      </p>
    </>
  );
}

const jump = (id) => (e) => { if (openAnchor(id)) { e.preventDefault(); history.replaceState(null, "", `#${id}`); } };

export default function Money() {
  const es = getLang() === "es";
  const [data, setData] = useState(undefined);
  useEffect(() => { loadMoneyTable().then((d) => setData(d ?? false)); }, []);
  useOpenAnchor(data !== undefined);
  return (
    <main className="page wide money-page">
      <h1>{tr("Who pays for Congress's campaigns?", "¿Quién paga las campañas del Congreso?")}</h1>
      <p className="lede">{tr("Campaigns are paid for by individuals, committees (PACs) and parties, all reported to the Federal Election Commission (FEC). This page shows what the reports say.", "Las campañas se pagan con dinero de personas, comités (PAC) y partidos, y todo se informa a la Comisión Federal de Elecciones (FEC). Esta página muestra lo que dicen los informes.")}</p>

      <MoneyFirst data={data} />

      <section aria-labelledby="basics-h" className="basics">
        <h2 id="basics-h" className="visually-hidden">{tr("Three basics", "Tres datos básicos")}</h2>
        <ul>
          <li>{tr("A person can give a candidate up to $3,500 per election.", "Una persona puede dar a un candidato hasta $3,500 por elección.")} <a href={SRC.limits}>{tr("FEC limits", "Límites de la FEC")}</a></li>
          <li>{tr("Companies and unions can't give to a candidate from their own funds; they can run a PAC.", "Las empresas y los sindicatos no pueden dar a un candidato de sus propios fondos; pueden tener un PAC.")} <a href={SRC.whoCanGive}>FEC</a>, <a href={SRC.corporations}>52 U.S.C. § 30118</a></li>
          <li>{tr("Super PACs spend on their own, not by giving to campaigns.", "Los super PAC gastan por su cuenta, no dando dinero a las campañas.")} <a href={SRC.pacTypes}>{tr("FEC: super PACs", "FEC: super PAC (en inglés)")}</a></li>
        </ul>
      </section>

      <div className="money-actions">
        <a href="#compare" className="button-primary" onClick={jump("compare")}>{tr("Compare every member", "Comparar a todos los miembros")}</a>
        <a href="#employer" className="button-primary alt" onClick={jump("employer")}>{tr("Look up an employer or PAC", "Buscar un empleador o un PAC")}</a>
      </div>
      <p className="money-tool"><Link to={comparePath({ by: "employer" })}>{tr("Compare a group with an employer or PAC", "Comparar un grupo con un empleador o un PAC")}</Link></p>

      <h2 className="money-h2">{tr("Look closer", "Vea más de cerca")}</h2>
      <Lazy id="compare" title={tr("Compare every member", "Comparar a todos los miembros")}
        summary={tr("Every current member's campaign money for the cycle, with each chamber's median. Search by name.", "El dinero de campaña de cada miembro actual en el ciclo, con la mediana de cada cámara. Busque por nombre.")}>
        {data ? <MoneyTable data={data} /> : data === false ? <p className="notice">{tr("Couldn't load the table right now. Try again shortly.", "No se pudo cargar la tabla. Inténtelo de nuevo en un momento.")}</p> : <p>{tr("Loading…", "Cargando…")}</p>}
      </Lazy>
      <Lazy id="employer" title={tr("Look up an employer", "Buscar un empleador")}
        summary={tr("Which members' campaigns received gifts from people who listed a company or group as their employer.", "Qué campañas de miembros recibieron donaciones de personas que indicaron una empresa o grupo como su empleador.")}>
        <p>{tr("Type a company or organization to see which members' campaign committees received itemized contributions from people who listed it as their employer, and how much, next to each committee's total itemized gifts from individuals.", "Escriba una empresa u organización para ver qué comités de campaña de miembros recibieron contribuciones detalladas de personas que la indicaron como su empleador, y cuánto, junto al total de donaciones detalladas de personas de cada comité.")}</p>
        <p className="fine"><Link to={comparePath({ by: "employer" })}>{tr("Compare a group with an employer or PAC", "Comparar un grupo con un empleador o un PAC")}</Link></p>
        <EmployerLookup />
      </Lazy>
      <Lazy id="pac" title={tr("Look up a company PAC", "Buscar el PAC de una empresa")}
        summary={tr("The PACs the FEC lists as connected to a company, union or group, and what they gave to each member's campaign.", "Los PAC que la FEC lista como conectados a una empresa, sindicato o grupo, y lo que dieron a la campaña de cada miembro.")}>
        <p>{tr("Type a company, union or group to find the political action committees the FEC lists as connected to it, and what they gave to each member's campaign committee.", "Escriba una empresa, sindicato o grupo para hallar los comités de acción política que la FEC lista como conectados a él, y lo que dieron al comité de campaña de cada miembro.")}</p>
        <p className="fine"><Link to={comparePath({ by: "pac" })}>{tr("Compare a group with an employer or PAC", "Comparar un grupo con un empleador o un PAC")}</Link></p>
        <PacLookup />
      </Lazy>

      <h2 className="money-h2">{tr("How campaign money works", "Cómo funciona el dinero de campaña")}</h2>
      <Disclosure id="how" title={tr("Who can give, and how much", "Quién puede donar y cuánto")}
        summary={tr("Limits for people, candidates, companies and unions.", "Límites para personas, candidatos, empresas y sindicatos.")}>
        {es ? <WhoCanGiveEs /> : <WhoCanGive />}
      </Disclosure>
      <Disclosure id="committees" title={tr("Kinds of committees", "Tipos de comités")}
        summary={tr("Company and union PACs, other PACs, party committees, super PACs.", "PAC de empresas y sindicatos, otros PAC, comités de partido, super PAC.")}>
        {es ? <KindsOfCommitteesEs /> : <KindsOfCommittees />}
      </Disclosure>
      <Disclosure id="employer-line" title={tr("What an employer line means", "Qué significa la línea del empleador")}
        summary={tr("A gift listed under an employer came from a person, not the company.", "Una donación listada bajo un empleador vino de una persona, no de la empresa.")}>
        {es ? <EmployerLineEs /> : <EmployerLine />}
      </Disclosure>

      <section className="not-shown" aria-labelledby="not-disclosed">
        <h2 id="not-disclosed" className="money-h2">{tr("What the reports don't show", "Lo que los informes no muestran")}</h2>
        <ul>
          <li>{tr("Donors of $200 or less aren't named; those gifts are reported as one total.", "No se nombra a quienes dan $200 o menos; esas donaciones se informan como un solo total.")}</li>
          <li>{tr("Some nonprofits don't have to name their donors, and a super PAC's report names an LLC or nonprofit that gave, not who funded it.", "Algunas organizaciones sin fines de lucro no tienen que nombrar a sus donantes, y el informe de un super PAC nombra a la LLC o entidad que dio, no a quien la financió.")}</li>
          <li>{tr("Money raised after a report's date isn't in the figures yet.", "El dinero recaudado después de la fecha de un informe aún no está en las cifras.")}</li>
        </ul>
        <Disclosure id="not-shown-details" title={tr("Details and sources", "Detalles y fuentes")}>
          {es ? <NotShownDetailsEs /> : <NotShownDetails />}
        </Disclosure>
      </section>

      <Disclosure id="columns" title={tr("Reading these numbers", "Cómo leer estas cifras")}
        summary={tr("What each column shows, medians, “none reported”, and how terms are counted.", "Qué muestra cada columna, las medianas, “nada declarado” y cómo se cuentan los períodos.")}>
        <ReadingNumbers data={data || null} />
      </Disclosure>
      <Disclosure id="see-it" title={tr("More places to look", "Más lugares donde buscar")}
        summary={tr("Member pages, 2028 candidates, methods and the FEC's own site.", "Páginas de miembros, candidatos de 2028, métodos y el sitio de la FEC.")}>
        {es ? <MoneyLinksEs /> : <MoneyLinks />}
      </Disclosure>
    </main>
  );
}
