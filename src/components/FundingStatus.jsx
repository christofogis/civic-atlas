import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import SectionCard from "./SectionCard.jsx";

// "Is the government funded, and until when?" (#21): the 12 regular appropriations areas, in the order the
// continuing resolution lists them, each funded for the full year by a law or by the continuing resolution,
// from public/data/appropriations-fy2027.json (kept by hand, Methods #appropriations). The end date as the law
// states it, its condition in plain words with the section cited; no countdown, no color for urgency.
export default function FundingStatus() {
  const [d, setD] = useState(null);
  useEffect(() => { fetch("/data/appropriations-fy2027.json").then((r) => (r.ok ? r.json() : null)).then(setD, () => setD(null)); }, []);
  if (!d) return null;
  const billTo = (b) => `/bill/${b.congress}/${b.bill_type}/${b.number}`;
  const full = d.areas.filter((a) => a.status === "full").length, cr = d.areas.filter((a) => a.status === "cr").length, none = d.areas.length - full - cr;
  const crLaw = d.laws.cr, further = d.laws.further;
  return (
    <SectionCard id="funding" title={tr(`FY${d.fiscal_year} spending laws: where each stands`, `Leyes de gasto del AF${d.fiscal_year}: en qué punto está cada una`)}>
      <p>{tr(`Of the ${d.areas.length} yearly spending bills, ${full} ${full === 1 ? "is" : "are"} law for the full year and ${cr} ${cr === 1 ? "area is" : "areas are"} funded by a continuing resolution through ${date(d.cr_end.date)}, or earlier if a full-year law is enacted first.${none ? ` ${none} not yet funded.` : ""}`,
        `De los ${d.areas.length} proyectos anuales de gasto, ${full} ${full === 1 ? "es ley" : "son ley"} para todo el año y ${cr} ${cr === 1 ? "área tiene" : "áreas tienen"} fondos por una resolución de continuidad hasta el ${date(d.cr_end.date)}, o antes si primero se aprueba una ley para todo el año.${none ? ` ${none} aún sin fondos.` : ""}`)}</p>
      {/* Grouped by status, so the shared law and date show once; areas within a group in the CR's order. */}
      {[["full", tr("Funded for the full year", "Con fondos para todo el año")], ["cr", tr(`Continuing resolution: through ${date(d.cr_end.date)}, or a full-year law if sooner`, `Resolución de continuidad: hasta el ${date(d.cr_end.date)}, o una ley para todo el año si es antes`)], ["none", tr("Not yet funded", "Aún sin fondos")]].map(([st, head]) => {
        const rows = d.areas.filter((a) => (st === "none" ? !["full", "cr"].includes(a.status) : a.status === st));
        if (!rows.length) return null;
        return (
          <div key={st} className={`funding-group funding-${st}`}>
            <h3>{head} ({rows.length})</h3>
            {st === "cr" && <p className="fine"><Link to={billTo(crLaw.bill)}>{crLaw.law}</Link>, {tr("as extended by", "prorrogada por la")} <Link to={billTo(further.bill)}>{further.law}</Link></p>}
            <ul className="plain funding-rows">
              {rows.map((a) => (
                <li key={a.id}>{tr(a.en, a.es)}{st === "full" && <> · <Link to={billTo(d.laws[a.law].bill)}>{d.laws[a.law].law}</Link></>}</li>
              ))}
            </ul>
          </div>
        );
      })}
      <details className="fold fold-inline">
        <summary><span className="fold-title">{tr("What the laws say", "Qué dicen las leyes")}</span></summary>
        <p className="fine">{tr("The continuing resolution's funds last until ", "Los fondos de la resolución de continuidad duran hasta ")}{tr(d.cr_end.condition_en, d.cr_end.condition_es)} (<span lang="en">{d.cr_end.cite}</span>). <a href={crLaw.text_url}>{tr("Text of P.L. 119-103", "Texto de la P.L. 119-103")}</a> · <a href={further.text_url}>{tr("Text of P.L. 119-163", "Texto de la P.L. 119-163")}</a></p>
        {d.areas.filter((a) => a.cite).map((a) => <p key={a.id} className="fine">{tr(a.en, a.es)}: <span lang="en">{a.cite}</span>.</p>)}
      </details>
      <p className="fine">{tr("Entered by hand from each funding law, checked ", "Ingresado a mano a partir de cada ley de fondos, revisado el ")}{date(d.checked)}. {tr("Cross-check: ", "Para comparar: ")}<a href={d.reference.url}>{d.reference.label}</a> · <Link to="/methods#appropriations">{tr("How this is kept", "Cómo se mantiene")}</Link></p>
    </SectionCard>
  );
}
