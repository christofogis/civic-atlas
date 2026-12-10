import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { disclosureView } from "../../lib/disclosures.js";
import { Empty } from "./SectionCard.jsx";
import { Link } from "react-router-dom";

const CLERK = "https://disclosures-clerk.house.gov/FinancialDisclosure";
const EFD = "https://efdsearch.senate.gov/search/";

// One filing, as the official index words it: "Annual report for 2025 filed May 12, 2026", linked to the filing.
function line(r) {
  const y = r.report_year;
  const when = date(r.filed_date);
  switch (r.filing_kind) {
    case "annual": return tr(`Annual report for ${y} filed ${when}`, `Informe anual de ${y} presentado el ${when}`);
    case "amendment": return y ? tr(`Amended report for ${y} filed ${when}`, `Informe enmendado de ${y} presentado el ${when}`) : tr(`Amended report filed ${when}`, `Informe enmendado presentado el ${when}`);
    case "new_filer": return y ? tr(`New filer report for ${y} filed ${when}`, `Informe de nuevo declarante de ${y} presentado el ${when}`) : tr(`New filer report filed ${when}`, `Informe de nuevo declarante presentado el ${when}`);
    default: return y ? tr(`Termination report for ${y} filed ${when}`, `Informe de terminación de ${y} presentado el ${when}`) : tr(`Termination report filed ${when}`, `Informe de terminación presentado el ${when}`);
  }
}

// Stage 1 of members' annual financial disclosures (Chris, Dec 9, 2026): which reports are on file, when each was
// filed, and a link to the official filing. No assets, income, amounts or totals. The same block and wording for
// every member of both chambers. `rows` is null when the table can't be read; `asOf` is when the job last ran
// successfully (null before its first run, when "none on file" would only mean "not loaded").
export default function AnnualDisclosure({ rows, asOf, terms, chamber }) {
  const official = chamber === "senate"
    ? <a href={EFD}>{tr("Senate Electronic Financial Disclosure search", "Búsqueda de declaraciones financieras electrónicas del Senado")}</a>
    : <a href={CLERK}>{tr("House Clerk financial disclosure search", "Búsqueda de declaraciones financieras del Secretario de la Cámara")}</a>;
  let body;
  if (rows == null || !asOf) {
    body = (
      <Empty>{tr("Annual financial disclosure reports aren't loaded on this site yet. ", "Los informes anuales de declaración financiera todavía no están cargados en este sitio. ")}
        {tr("Find them at the ", "Búsquelos en la ")}{official}.</Empty>
    );
  } else {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
    const { listed, year, missing } = disclosureView(rows, terms, today);
    body = (
      <>
        {listed.length === 0 && !missing && <Empty>{tr("No annual financial disclosure reports on file since 2023.", "No hay informes anuales de declaración financiera registrados desde 2023.")}</Empty>}
        {listed.length > 0 && (
          <ul className="plain disclosure-list">
            {listed.map((r) => <li key={r.filing_id}>{line(r)} (<a href={r.source_url}>{tr("official filing", "documento oficial")}</a>)</li>)}
          </ul>
        )}
        {missing && <p className="empty">{tr(`No annual report on file for ${year} as of ${date(asOf)}.`, `No hay informe anual registrado de ${year} al ${date(asOf)}.`)}</p>}
        <p className="fine">{tr("Reports are listed as filed; amendments appear as their own entries with their own dates. A report may be missing here because it hasn't been filed, an extension is in effect, or the filer's name didn't match a member. Check the ", "Los informes se enumeran como se presentaron; las enmiendas aparecen como entradas propias con su propia fecha. Un informe puede faltar aquí porque no se ha presentado, hay una prórroga vigente o el nombre del declarante no coincidió con un miembro. Consulte la ")}{official}.</p>
      </>
    );
  }
  return (
    <>
      {body}
      <p className="fine">{tr("Only the date and a link are shown: no assets, income or amounts. By law (5 U.S.C. § 13107), these reports may not be used for any commercial purpose other than news media dissemination to the public, for a credit rating, or to solicit money. Civic Atlas shows them free and non-commercially. ", "Solo se muestran la fecha y un enlace: sin activos, ingresos ni montos. Por ley (5 U.S.C. § 13107), estos informes no pueden usarse con fines comerciales, salvo su difusión al público por medios de comunicación, ni para calificaciones de crédito ni para solicitar dinero. Civic Atlas los muestra de forma gratuita y sin fines comerciales. ")}
        <Link to="/methods#disclosures">{tr("How this is gathered", "Cómo se recopila")}</Link></p>
    </>
  );
}
