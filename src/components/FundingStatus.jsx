import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { date, billLabel } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { billPath } from "../lib/paths.js";
import { billTrack, trackSentence } from "../../lib/billTrack.js";
import SectionCard from "./SectionCard.jsx";

// Which of the 12 yearly spending areas are funded for the fiscal year, and until when.
// /data/appropriations-fy2027.json is kept by hand: which areas each measure funds and any end
// date, quoted from the measure's CRS summary. Whether a measure is law is read live from the
// bills table (GovInfo Bill Status), so nothing here counts as law before the record says so.
// Plain dates only: no countdowns, no colors for status, no wording about who caused what.
const STAGE = "congress,bill_type,number,introduced_date,reported_date,passed_house_date,failed_house_date,passed_senate_date,failed_senate_date,presented_date,vetoed_date,became_law_date,law_number";
const keyOf = (b) => `${b.congress}-${b.bill_type}-${b.number}`;

// The areas one provision covers: a list, every area, or every area the same measure doesn't fund for the full year.
function areasOf(p, measure, all) {
  if (Array.isArray(p.areas)) return p.areas;
  if (p.areas === "all") return all;
  const full = new Set(measure.provides.filter((x) => x.kind === "full_year").flatMap((x) => x.areas));
  return all.filter((a) => !full.has(a));
}

// For each area, the latest enacted provision that covers it.
export function fundingByArea(plan, rows, today) {
  const all = plan.areas.map((a) => a.id);
  const enacted = plan.measures
    .map((m) => ({ ...m, row: rows.get(keyOf(m.bill)) }))
    .filter((m) => m.row?.became_law_date)
    .sort((a, z) => a.row.became_law_date.localeCompare(z.row.became_law_date));
  const out = new Map(all.map((id) => [id, null]));
  for (const m of enacted) for (const p of m.provides) for (const id of areasOf(p, m, all)) out.set(id, { ...p, measure: m });
  // A continuing resolution whose date has passed no longer funds the area.
  for (const [id, p] of out) if (p?.kind === "cr" && p.through < today) out.set(id, { kind: "lapsed", last: p });
  return out;
}

function groupLine(g) {
  const m = g.p?.measure ?? g.p?.last?.measure;
  const law = m && <Link to={billPath(m.bill)}>{m.row.law_number ?? billLabel(m.bill)}</Link>;
  const signed = m && tr(`, enacted ${date(m.row.became_law_date)}`, `, promulgada el ${date(m.row.became_law_date)}`);
  switch (g.p?.kind) {
    case "full_year":
      return <>{tr("Funded for the full year by ", "Con fondos para todo el año por ")}{law}{signed}.</>;
    case "cr":
      return <>{tr("Funded by a continuing resolution ", "Con fondos por una resolución de continuidad ")}<q lang={tr("en", "es")}>{tr(g.p.quote, g.p.quote_es)}</q>{tr(", in ", ", en ")}{law}{signed}.</>;
    case "lapsed":
      return <>{tr(`The continuing resolution in `, `La resolución de continuidad en `)}{law}{tr(` ran through ${date(g.p.last.through)}. Our record shows no later funding law for these yet.`, ` estuvo vigente hasta el ${date(g.p.last.through)}. Nuestro registro aún no muestra una ley de fondos posterior para estas.`)}</>;
    default:
      return tr("No funding law for this fiscal year in our record yet.", "Nuestro registro aún no muestra una ley de fondos para este año fiscal.");
  }
}

export default function FundingStatus() {
  const [state, setState] = useState(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const plan = await fetch("/data/appropriations-fy2027.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
      const reads = await Promise.all(plan.measures.map((m) =>
        db.from("bills").select(STAGE).eq("congress", m.bill.congress).eq("bill_type", m.bill.bill_type).eq("number", m.bill.number).maybeSingle()));
      if (reads.some((r) => r.error)) throw new Error("bills");
      const fresh = await db.from("data_freshness").select("job,last_success_at").eq("job", "bills").maybeSingle();
      return { plan, rows: new Map(reads.filter((r) => r.data).map((r) => [keyOf(r.data), r.data])), asOf: fresh.data?.last_success_at ?? null };
    })().then((s) => live && setState(s)).catch(() => live && setState({ error: true }));
    return () => { live = false; };
  }, []);

  const title = tr("Is this year's spending law in place?", "¿Están vigentes las leyes de gasto de este año?");
  if (!state) return <SectionCard id="funding" title={title}><p className="note">{tr("Loading…", "Cargando…")}</p></SectionCard>;
  if (state.error) return <SectionCard id="funding" title={title}><p className="note">{tr("Couldn't load the funding status right now.", "No se pudo cargar el estado de los fondos en este momento.")}</p></SectionCard>;

  const { plan, rows, asOf } = state;
  const today = new Date().toISOString().slice(0, 10);
  const byArea = fundingByArea(plan, rows, today);
  const name = (id) => { const a = plan.areas.find((x) => x.id === id); return tr(a.en, a.es); };
  // Areas with the same status are listed together, in the fixed order of the file.
  const groups = [];
  for (const a of plan.areas) {
    const p = byArea.get(a.id);
    const sig = p ? `${p.kind}|${keyOf((p.measure ?? p.last.measure).bill)}` : "none";
    const g = groups.find((x) => x.sig === sig);
    if (g) g.ids.push(a.id); else groups.push({ sig, p, ids: [a.id] });
  }
  const fullYear = [...byArea.values()].filter((p) => p?.kind === "full_year").length;
  const total = plan.areas.length;
  // Measures in the file that aren't law yet but have moved: where each stands, in the bill page's words.
  const pending = plan.measures.map((m) => ({ ...m, row: rows.get(keyOf(m.bill)) }))
    .filter((m) => m.row && !m.row.became_law_date && (m.row.passed_house_date || m.row.passed_senate_date));
  const fy = plan.fiscal_year;

  return (
    <SectionCard id="funding" title={title}
      sub={tr(`Fiscal year ${fy} runs from ${date(plan.starts)} to ${date(plan.ends)}. Congress funds most agencies through 12 yearly spending bills, one per area.`,
        `El año fiscal ${fy} va del ${date(plan.starts)} al ${date(plan.ends)}. El Congreso financia a la mayoría de las agencias con 12 leyes de gasto anuales, una por área.`)}>
      <p className="funding-lead"><strong>{tr(`${fullYear} of ${total} areas have full-year funding for fiscal year ${fy}.`, `${fullYear} de ${total} áreas tienen fondos para todo el año fiscal ${fy}.`)}</strong></p>
      <ul className="funding-groups">
        {groups.map((g) => (
          <li key={g.sig}>
            <span className="funding-areas">{g.ids.length === total ? tr(`All ${total} areas`, `Las ${total} áreas`) : g.ids.map(name).join(" · ")}{g.ids.length < total && <span className="fine"> ({tr(`${g.ids.length} of ${total}`, `${g.ids.length} de ${total}`)})</span>}</span>
            <span className="funding-line">{groupLine(g)}</span>
          </li>
        ))}
      </ul>
      {pending.map((m) => {
        const s = trackSentence(billTrack(m.row), date);
        return (
          <p key={keyOf(m.bill)}>
            {tr("Not law yet in our record: ", "Aún no es ley en nuestro registro: ")}<Link to={billPath(m.bill)}>{billLabel(m.bill)}</Link>{" "}
            <span lang="en">{m.name}</span>. {tr(s.en, s.es)}
          </p>
        );
      })}
      <p className="fine">
        {tr("A continuing resolution keeps agencies funded, mostly at the prior year's levels, until a set date or until their full-year law passes. ", "Una resolución de continuidad mantiene los fondos de las agencias, en general a los niveles del año anterior, hasta una fecha fija o hasta que se apruebe su ley anual. ")}
        {tr("Areas and dates are quoted from each measure's official summary by the Congressional Research Service (CRS); whether a measure is law comes from GovInfo Bill Status", "Las áreas y fechas se citan del resumen oficial de cada medida del Servicio de Investigación del Congreso (CRS); si una medida es ley viene de GovInfo Bill Status")}
        {asOf ? tr(`, updated ${date(String(asOf).slice(0, 10))}. `, `, actualizado el ${date(String(asOf).slice(0, 10))}. `) : ". "}
        <a href={plan.status_table}>{tr("CRS appropriations status table (Congress.gov)", "Tabla de estado de asignaciones del CRS (Congress.gov)")}</a>
        {" · "}<Link to="/methods#funding-status">{tr("How this is kept", "Cómo se mantiene")}</Link>
        {" · "}<Link to="/learn/budget-and-spending">{tr("What happens without one", "Qué pasa si no hay ninguna")}</Link>
      </p>
    </SectionCard>
  );
}
