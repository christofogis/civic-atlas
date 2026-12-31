import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { getLang, tr } from "../lib/lang.js";
import { plainKey } from "../lib/plainSummaries.js";
import { markBlock } from "../lib/terms.js";
import { Terms } from "./Terms.jsx";

// A bill's AI plain-language summary (from bill_plain_summaries). Always labeled as AI, with the
// official text one tap away; the CRS summary it was checked against sits next to it on the page.
const pick = (row) => {
  const es = getLang() === "es";
  return { lang: es ? "es" : "en", lead: es ? row.lead_es : row.lead_en, points: (es ? row.points_es : row.points_en) ?? [] };
};

// `simple`: the simpler version (bill_simple_summaries), when one passed its check. A button swaps
// it in place of the summary and back; the label under it always says which one is shown.
// `leadOnly`: just the one-line lead (the bullets go to PlainPoints, behind a tap), for the top of a bill page.
// `onCrs`: opens the official summary in place when it sits in a closed section.
export function PlainSummary({ row, simple, bill, crsHref = "#crs-summary", onCrs, leadOnly = false }) {
  const [easy, setEasy] = useState(false);
  const id = useId();
  if (!row) return null;
  const { lang, lead, points } = pick(row);
  const simpleText = simple ? (lang === "es" ? simple.text_es : simple.text_en) : null;
  const showSimple = easy && !!simpleText;
  const text = bill?.source_url ? `${bill.source_url}/text` : null;
  // Glossary terms are tappable, the first time each appears in what is shown.
  const [leadParts, ...pointParts] = markBlock(showSimple ? [simpleText] : [lead, ...points], lang);
  return (
    <div className="plain-summary">
      {/* Read out when it changes, so a screen-reader user hears the other version after the button. */}
      <div lang={lang} id={id} aria-live="polite">
        {showSimple
          ? <p className="plain-summary-lead plain-summary-simple"><Terms parts={leadParts} /></p>
          : <>
            <p className="plain-summary-lead"><Terms parts={leadParts} /></p>
            {!leadOnly && points.length > 0 && <ul>{pointParts.map((p, i) => <li key={i}><Terms parts={p} /></li>)}</ul>}
          </>}
      </div>
      {simpleText && (
        // The same button stays in place (focus stays on it); its words say what a tap does next.
        <button type="button" className="button-secondary simple-toggle" aria-controls={id} onClick={() => setEasy(!easy)}>
          {showSimple ? tr("Show the full summary", "Mostrar el resumen completo") : tr("Explain it simply", "Explícalo fácil")}
        </button>
      )}
      <p className="parts-ai-label">
        {showSimple
          ? <>{tr("Simpler AI summary · checked against the ", "Resumen más sencillo hecho por IA · verificado contra el ")}</>
          : <>{tr("Plain-language summary by AI · checked against the ", "Resumen en lenguaje sencillo hecho por IA · verificado contra el ")}</>}
        <a href={crsHref} onClick={onCrs}>{tr("CRS summary", "resumen del CRS")}</a>
        {text && <> · <a href={text}>{tr("Official text", "Texto oficial (en inglés)")}</a></>}
        {" · "}<Link to={showSimple ? "/methods#simple-summaries" : "/methods#bill-summaries"}>{tr("How it's made", "Cómo se hace")}</Link>
      </p>
    </div>
  );
}

// The summary's bullet points, for a section the reader opens.
export function PlainPoints({ row }) {
  const { lang, points } = pick(row);
  const parts = markBlock(points, lang);
  if (!points.length) return null;
  return <ul lang={lang} className="plain-points">{parts.map((p, i) => <li key={i}><Terms parts={p} /></li>)}</ul>;
}

// The one-line version for lists: the lead under a bill's official title, marked as AI.
// linked={false} inside a row that is itself a button or link (a vote row): a link can't sit inside
// another control, so the marker is plain text there, read as "AI summary"; the row's page explains it.
// `to`: the line itself is the link to the bill (a row whose official title is long legal text, #79).
export function PlainLead({ map, bill, linked = true, to }) {
  if (!bill) return null;
  const row = map?.get(plainKey(bill.congress, bill.bill_type, bill.number));
  if (!row) return null;
  const { lang, lead } = pick(row);
  const title = tr("Plain-language summary by AI, checked against the CRS summary", "Resumen en lenguaje sencillo hecho por IA, verificado contra el resumen del CRS");
  return (
    <span className="plain-lead">
      {linked
        ? <Link to="/methods#bill-summaries" className="ai-tag" title={title}
          aria-label={tr("AI summary: how it's made", "Resumen por IA: cómo se hace")}>{tr("AI", "IA")}</Link>
        : <span className="ai-tag" title={title}>{tr("AI", "IA")}<span className="visually-hidden">{tr(" summary:", " resumen:")}</span></span>}{" "}
      {to ? <Link to={to} lang={lang} className="plain-lead-link">{lead}</Link> : <span lang={lang}>{lead}</span>}
    </span>
  );
}
