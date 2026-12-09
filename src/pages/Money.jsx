import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getLang, tr } from "../lib/lang.js";
import { date, money, stateName } from "../lib/format.js";
import { PartyTag } from "../components/PartyTag.jsx";
import DownloadCsv from "../components/DownloadCsv.jsx";
import MoneyGuide, { MoneyLinks } from "../components/MoneyGuide.jsx";
import MoneyGuideEs, { MoneyLinksEs } from "../components/MoneyGuideEs.jsx";
import { SRC } from "../lib/moneySources.js";
import { EmployerLookup, PacLookup } from "../components/EmployerLookup.jsx";
import { comparePath } from "../../lib/moneyGroup.js";

// /money: how campaign money works (MoneyGuide / MoneyGuideEs), then every current member's campaign
// money for one cycle, from public/data/money/congress.json (scripts/data/money-compare.mjs, rules in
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

function Cell({ col, v }) {
  if (v === undefined || v === null) return <td className="num muted">{NOT_COLLECTED()}</td>;
  if (col.kind === "share") return <td className="num">{v === 0 ? <span className="muted">{NONE()}</span> : pctText(v)}</td>;
  return <td className="num">{v === 0 ? <span className="muted">{NONE()}</span> : money(v)}</td>;
}

function MedianRow({ chamber, med, cols }) {
  if (!med) return null;
  return (
    <tr className="median-row">
      <th scope="row">{chamber === "house" ? tr("House median", "Mediana de la Cámara") : tr("Senate median", "Mediana del Senado")}
        <span className="fine"> · {tr(`${med.members} members`, `${med.members} miembros`)}</span></th>
      {cols.map((c) => <td key={c.key} className="num">{med[c.key] == null ? "—" : med[c.key] === 0 ? (c.kind === "share" ? "0%" : "$0") : c.kind === "share" ? pctText(med[c.key]) : money(med[c.key])}</td>)}
      <td />
    </tr>
  );
}

function MoneyTable() {
  const [data, setData] = useState(undefined);
  const [params, setParams] = useSearchParams();
  const chamber = ["house", "senate"].includes(params.get("chamber")) ? params.get("chamber") : "";
  const state = /^[A-Z]{2}$/.test(params.get("state") ?? "") ? params.get("state") : "";
  const party = ["Democrat", "Republican", "Independent"].includes(params.get("party")) ? params.get("party") : "";
  const sortKey = params.get("sort") ?? "";
  const desc = params.get("dir") === "desc";
  const set = (k, v) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true, preventScrollReset: true }); };
  useEffect(() => { loadMoneyTable().then(setData); }, []);

  const cols = useMemo(() => (data ? columns(data.cycle, data.hasLoans) : []), [data]);
  const rows = useMemo(() => {
    if (!data) return [];
    const r = data.rows.filter((x) => (!chamber || x.chamber === chamber) && (!state || x.state === state) && (!party || x.party === party));
    if (!sortKey || !cols.some((c) => c.key === sortKey)) return r; // file order: alphabetical by last name
    // Missing values always go last, whichever direction.
    return [...r].sort((a, z) => {
      const va = a[sortKey], vz = z[sortKey];
      if (va == null || vz == null) return (va == null) - (vz == null);
      return (desc ? vz - va : va - vz) || a.sortName.localeCompare(z.sortName);
    });
  }, [data, chamber, state, party, sortKey, desc, cols]);

  if (data === undefined) return <p>{tr("Loading…", "Cargando…")}</p>;
  if (!data) return <p className="notice">{tr("Couldn't load the table right now. Try again shortly.", "No se pudo cargar la tabla. Inténtelo de nuevo en un momento.")}</p>;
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

  return (
    <>
      <p>
        {tr(`Every current member's own campaign committee in the ${cycleLabel(data.cycle)} election cycle, from reports filed with the FEC. Each row's reports run through the date in its last column; the latest is ${date(data.throughLatest)}.`,
          `El comité de campaña de cada miembro actual en el ciclo electoral ${cycleLabel(data.cycle)}, según los informes presentados ante la FEC. Los informes de cada fila llegan hasta la fecha de su última columna; la más reciente es el ${date(data.throughLatest)}.`)}
      </p>
      <div className="filters">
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
        {sortKey ? tr(`, sorted by ${cols.find((c) => c.key === sortKey)?.label.toLowerCase()}. `, `, ordenados por ${cols.find((c) => c.key === sortKey)?.label.toLowerCase()}. `) : tr(", in alphabetical order. ", ", en orden alfabético. ")}
        {tr("Tap a column heading to sort by it.", "Toque el encabezado de una columna para ordenar por ella.")}
        {sortKey && <> <button type="button" className="link" onClick={() => { const n = new URLSearchParams(params); n.delete("sort"); n.delete("dir"); setParams(n, { replace: true, preventScrollReset: true }); }}>{tr("Back to alphabetical order", "Volver al orden alfabético")}</button></>}
      </p>
      <div className="table-scroll money-scroll" tabIndex={0} role="region" aria-label={tr("Campaign money table, scrolls sideways", "Tabla de dinero de campaña, se desplaza hacia los lados")}>
        <table className="money-table">
          <caption className="visually-hidden">{tr(`Campaign money of current members of Congress, ${cycleLabel(data.cycle)} cycle`, `Dinero de campaña de los miembros actuales del Congreso, ciclo ${cycleLabel(data.cycle)}`)}</caption>
          <thead>
            <tr>
              <th scope="col">{tr("Member", "Miembro")}</th>
              {cols.map((c) => (
                <th key={c.key} scope="col" className="num" aria-sort={ariaSort(c.key)}>
                  <button type="button" className="sort" onClick={() => sortBy(c.key)}>{c.label}{arrow(c.key)}</button>
                </th>
              ))}
              <th scope="col">{tr("Reports through", "Informes hasta")}</th>
            </tr>
          </thead>
          <tbody>
            {(!chamber || chamber === "house") && <MedianRow chamber="house" med={data.medians.house} cols={cols} />}
            {(!chamber || chamber === "senate") && <MedianRow chamber="senate" med={data.medians.senate} cols={cols} />}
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
                    {cols.map((c) => <Cell key={c.key} col={c} v={r[c.key]} />)}
                    <td className="nowrap"><a href={SRC.fecByCandidate(r.fecId, data.cycle)}>{r.through ? date(r.through) : tr("FEC.gov", "FEC.gov")}</a></td>
                  </>
                ) : (
                  <td colSpan={cols.length + 1} className="muted">
                    {tr(`No ${r.chamber === "house" ? "House" : "Senate"} campaign totals for this cycle on file.`, `No hay totales de campaña para ${r.chamber === "house" ? "la Cámara" : "el Senado"} en este ciclo.`)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <DownloadCsv rows={rows} filename={`campaign-money-${data.cycle}`}
        columns={[["Member", (r) => r.name], ["Bioguide ID", (r) => r.id], ["Party", (r) => r.party], ["Chamber", (r) => r.chamber], ["State", (r) => r.state], ["District", (r) => r.district ?? ""],
          ["FEC candidate ID", (r) => r.fecId ?? ""], ...cols.map((c) => [c.kind === "share" ? `${c.label} (share)` : c.label, (r) => r[c.key] ?? ""]), ["Reports through", (r) => r.through ?? ""]]} />

      <h3 id="columns">{tr("What each column shows", "Qué muestra cada columna")}</h3>
      <dl className="defs fine-defs">
        {cols.map((c) => (
          <div key={c.key}>
            <dt>{c.label}</dt>
            <dd>{c.note} {tr("Source", "Fuente")}: <a href={c.src[0]}>{c.src[1]}</a>.</dd>
          </div>
        ))}
        <div>
          <dt>{tr("Medians", "Medianas")}</dt>
          <dd>{tr("Half of the chamber's members are above the median and half below. Counted over voting members with totals on file; delegates and the resident commissioner are listed but not counted. A member with no data in a column is left out of that column's median.", "La mitad de los miembros de la cámara está por encima de la mediana y la otra mitad por debajo. Se cuenta entre los miembros con voto que tienen totales registrados; los delegados y el comisionado residente aparecen en la lista pero no se cuentan. Un miembro sin datos en una columna queda fuera de la mediana de esa columna.")}</dd>
        </div>
        <div>
          <dt>{tr("None reported, not collected", "Nada declarado, no recopilado")}</dt>
          <dd>{tr("\"None reported\" means the campaign's reports show nothing on that line. \"Not collected\" means this site doesn't have that detail for the campaign yet.", "\"Nada declarado\" significa que los informes de la campaña no muestran nada en esa línea. \"No recopilado\" significa que este sitio aún no tiene ese detalle para la campaña.")}</dd>
        </div>
      </dl>
      <p className="fine">
        {tr("Senators serve six-year terms, so only about a third of them were on the ballot in this cycle; the rest raised money toward a later election. House members run every two years. Members who also ran for another office in the cycle are shown with their campaign for the seat they hold, and the other campaign is noted beside their name, not added in, because money can move between a candidate's committees. ", "Los senadores tienen períodos de seis años, así que solo alrededor de un tercio estuvo en la boleta en este ciclo; los demás recaudaron dinero para una elección posterior. Los miembros de la Cámara se postulan cada dos años. Los miembros que también se postularon a otro cargo en el ciclo aparecen con su campaña por el escaño que ocupan, y la otra campaña se indica junto a su nombre, sin sumarla, porque el dinero puede pasar entre los comités de un candidato. ")}
        <Link to="/methods#money-rules">{tr("Rules for money figures", "Reglas para las cifras de dinero")}</Link>.
      </p>
    </>
  );
}

export default function Money() {
  const es = getLang() === "es";
  return (
    <main className="page wide money-page">
      <h1>{tr("Campaign money", "Dinero de campaña")}</h1>
      <p className="lede">{tr("How federal campaigns are paid for, what the public reports show and what they leave out, and how members of Congress compare.", "Cómo se financian las campañas federales, qué muestran los informes públicos y qué dejan fuera, y cómo se comparan los miembros del Congreso.")}</p>
      <nav className="jump fine" aria-label={tr("On this page", "En esta página")}>
        <a href="#how">{tr("How it works", "Cómo funciona")}</a> · <a href="#not-disclosed">{tr("What isn't disclosed", "Lo que no se divulga")}</a> · <a href="#see-it">{tr("See it live", "Véalo en los datos")}</a> · <a href="#compare">{tr("Compare members", "Comparar miembros")}</a> · <a href="#employer">{tr("Look up an employer", "Buscar un empleador")}</a> · <a href="#pac">{tr("Look up a company PAC", "Buscar el PAC de una empresa")}</a> · <Link to="/money/compare">{tr("Compare a group with an employer or PAC", "Comparar un grupo con un empleador o un PAC")}</Link>
      </nav>
      {es ? <MoneyGuideEs /> : <MoneyGuide />}
      <section className="prose">
        <h2 id="see-it">{tr("See it live", "Véalo en los datos")}</h2>
        {es ? <MoneyLinksEs /> : <MoneyLinks />}
      </section>
      <section>
        <h2 id="compare">{tr("How members of Congress compare", "Cómo se comparan los miembros del Congreso")}</h2>
        <MoneyTable />
      </section>
      <section>
        <h2 id="employer">{tr("Look up an employer", "Buscar un empleador")}</h2>
        <p>{tr("Type a company or organization to see which members' campaign committees received itemized contributions from people who listed it as their employer, and how much, next to each committee's total itemized gifts from individuals.", "Escriba una empresa u organización para ver qué comités de campaña de miembros recibieron contribuciones detalladas de personas que la indicaron como su empleador, y cuánto, junto al total de donaciones detalladas de personas de cada comité.")}</p>
        <p className="fine"><Link to={comparePath({ by: "employer" })}>{tr("Compare a group with an employer or PAC", "Comparar un grupo con un empleador o un PAC")}</Link></p>
        <EmployerLookup />
      </section>
      <section>
        <h2 id="pac">{tr("Look up a company PAC", "Buscar el PAC de una empresa")}</h2>
        <p>{tr("Type a company, union or group to find the political action committees the FEC lists as connected to it, and what they gave to each member's campaign committee.", "Escriba una empresa, sindicato o grupo para hallar los comités de acción política que la FEC lista como conectados a él, y lo que dieron al comité de campaña de cada miembro.")}</p>
        <p className="fine"><Link to={comparePath({ by: "pac" })}>{tr("Compare a group with an employer or PAC", "Comparar un grupo con un empleador o un PAC")}</Link></p>
        <PacLookup />
      </section>
    </main>
  );
}
