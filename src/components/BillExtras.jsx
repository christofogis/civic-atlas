import { useState } from "react";
import { Link } from "react-router-dom";
import { date, billLabel, ordinal } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { billPath } from "../lib/paths.js";
import { congressBillUrl } from "../../lib/billExtras.js";

// CBO cost estimates, committee reports and related bills, as GovInfo Bill Status lists them for this
// bill. Same lines for every bill: what is on file, or "none on file". "None on file" is not a statement
// about cost: CBO mostly estimates bills a committee has reported (/methods#bill-extras).
// `ready` is false until the one-time backfill has run (job bill-extras), so a bill that simply hasn't been
// read yet never shows "none on file". `cbo`, `reports`, `related` are null when they couldn't be read.
const SHOWN = 8;

export default function BillExtras({ congress, cbo, reports, related, ready }) {
  const [all, setAll] = useState(false);
  const more = <Link to="/methods#bill-extras">{tr("About these lines", "Sobre estas líneas")}</Link>;
  if (!ready || cbo == null || reports == null || related == null) {
    return (
      <p className="fine">{tr("CBO cost estimates, committee reports and related bills are being added to the site and aren't loaded for this bill yet. They are all at Congress.gov.",
        "Las estimaciones de costo de la CBO, los informes de comités y los proyectos relacionados se están agregando al sitio y todavía no están cargados para este proyecto. Todos están en Congress.gov (en inglés).")} {more}</p>
    );
  }
  const rel = all ? related : related.slice(0, SHOWN);
  return (
    <div className="bill-extras">
      <p className="fine">{tr("CBO is the Congressional Budget Office, which publishes cost estimates for Congress.", "La CBO es la Oficina de Presupuesto del Congreso, que publica estimaciones de costo para el Congreso.")}</p>
      {cbo.length === 0
        ? <p>{tr("No CBO cost estimate on file.", "No hay una estimación de costo de la CBO registrada.")} <span className="fine">{more}</span></p>
        : (
          <>
            {/* #10: one plain line, the latest estimate in view, every estimate one tap deeper (latest first, then by date). */}
            <p>{tr(`The Congressional Budget Office published ${cbo.length} cost ${cbo.length === 1 ? "estimate" : "estimates"} for this bill.`,
              `La Oficina de Presupuesto del Congreso publicó ${cbo.length} ${cbo.length === 1 ? "estimación" : "estimaciones"} de costo para este proyecto.`)}</p>
            {(() => {
              const byDate = [...cbo].sort((a, z) => String(z.pub_date ?? "").localeCompare(String(a.pub_date ?? "")));
              const item = (c, i) => (
                <li key={i}>
                  <span lang="en">{c.title}</span>{c.pub_date ? `, ${date(c.pub_date)}` : ""}{" "}(<a href={c.url}>cbo.gov</a>)
                  {c.description && <div className="fine" lang="en">{c.description}</div>}
                </li>
              );
              return <>
                <p className="fine">{tr("Latest:", "La más reciente:")}</p>
                <ul className="plain">{item(byDate[0], 0)}</ul>
                {byDate.length > 1 && <details className="fold fold-inline"><summary><span className="fold-title">{tr(`All ${byDate.length} estimates`, `Las ${byDate.length} estimaciones`)}</span></summary><ul className="plain">{byDate.map(item)}</ul></details>}
              </>;
            })()}
            <p className="fine">{more}</p>
          </>
        )}
      {reports.length === 0
        ? <p>{tr("No committee report on file.", "No hay un informe de comité registrado.")}</p>
        : (
          <ul className="plain">
            {reports.map((r, i) => (
              <li key={i}>
                {tr("Committee report: ", "Informe de comité: ")}<span lang="en">{String(r.citation ?? "").replace(/,(?=\S)/g, ", ")}</span>
                {r.issue_date ? `, ${date(r.issue_date)}` : ""}
                {r.url && <> (<a href={r.url}>Congress.gov</a>)</>}
              </li>
            ))}
          </ul>
        )}
      <h4>{tr("Related bills", "Proyectos relacionados")}</h4>
      {related.length === 0
        ? <p>{tr("No related bills on file.", "No hay proyectos relacionados registrados.")}</p>
        : (
          <>
            <p className="fine">{tr("As listed with this bill, with the relationship as Congress.gov prints it.", "Tal como se listan con este proyecto, con la relación como la imprime Congress.gov (en inglés).")}</p>
            <ul className="plain">
              {rel.map((r, i) => {
                const b = { congress: r.related_congress, bill_type: r.related_type, number: r.related_number };
                const labels = [...new Set((r.relationships ?? []).map((x) => x.type).filter(Boolean))]; // the same label from two sources shows once
                return (
                  <li key={i}>
                    {r.related_congress >= 118
                      ? <Link to={billPath(b)}>{billLabel(b)}</Link>
                      : <a href={congressBillUrl(b.congress, b.bill_type, b.number)}>{billLabel(b)}</a>}
                    {r.related_congress !== congress && <span className="fine"> ({ordinal(r.related_congress)} {tr("Congress", "Congreso")})</span>}
                    {r.title && <> <span lang="en">{r.title}</span></>}
                    {labels.length > 0 && <span className="fine" lang="en"> · {labels.join("; ")}</span>}
                  </li>
                );
              })}
            </ul>
            {related.length > SHOWN && (
              <p><button type="button" className="link" aria-expanded={all} onClick={() => setAll(!all)}>
                {all ? tr(`Show the first ${SHOWN}`, `Mostrar los primeros ${SHOWN}`) : tr(`Show all ${related.length}`, `Mostrar los ${related.length}`)}
              </button></p>
            )}
          </>
        )}
    </div>
  );
}
