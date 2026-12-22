import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { PartyBadge } from "../components/PartyTag.jsx";

// Every California statute of 2026 and when it takes effect (#24). One row per chapter, in chapter order;
// none picked or ranked. The topic is the bill's own subject line from the Legislative Counsel; the
// effective date follows the rule the Secretary of State prints with its chapter list (Gov. Code 9600).
// No counts by party or author.
const CODE = { A: ["appropriation", "asignación"], E: ["election", "elección"], I: ["budget-related, immediate", "relacionada con el presupuesto, inmediata"], T: ["tax levy", "impuesto"], U: ["urgency", "urgencia"] };
const STEP = 50;

function Authors({ a }) {
  const lead = a.filter((x) => x.primary);
  const list = lead.length ? lead : a.slice(0, 1);
  const rest = a.length - list.length;
  return <>{list.map((x, i) => <span key={x.name}>{i ? ", " : ""}<span lang="en">{x.name}</span>{x.party && <> <PartyBadge party={x.party} /></>}</span>)}
    {rest > 0 && tr(` and ${rest} more`, ` y ${rest} más`)}</>;
}

export default function CaNewLaws() {
  const [d, setD] = useState(null);
  const [params, setParams] = useSearchParams();
  const [shown, setShown] = useState(STEP);
  const show = params.get("effect") ?? "all", q = params.get("q") ?? "";
  useEffect(() => {
    document.title = tr("New California laws, 2026 · Civic Atlas", "Nuevas leyes de California, 2026 · Civic Atlas");
    fetch("/data/state/ca-new-laws-2026.json").then((r) => (r.ok ? r.json() : null)).then(setD, () => setD(false));
  }, []);
  const set = (k, v) => { const p = new URLSearchParams(params); if (v && v !== "all") p.set(k, v); else p.delete(k); setParams(p, { replace: true }); setShown(STEP); };
  const rows = useMemo(() => {
    if (!d) return [];
    const needle = q.trim().toLowerCase();
    return d.chapters.filter((c) => (show === "all" || (show === "jan1" ? !c.code : c.code))
      && (!needle || `${c.subject} ${c.bill} ${c.authors.map((a) => a.name).join(" ")}`.toLowerCase().includes(needle)));
  }, [d, show, q]);
  if (d === false) return <main className="page"><p className="notice">{tr("Couldn't load the list right now.", "No se pudo cargar la lista en este momento.")}</p></main>;
  if (!d) return <main className="page"><p>{tr("Loading…", "Cargando…")}</p></main>;
  const total = d.chapters.length, coded = d.chapters.filter((c) => c.code).length, jan = total - coded;
  const by = (k) => d.chapters.filter((c) => c.code === k).length;
  const next = d.year + 1;
  return (
    <main className="page wide ca-new-laws">
      <h1>{tr(`New California laws signed in ${d.year}`, `Nuevas leyes de California firmadas en ${d.year}`)}</h1>
      <p className="lead">
        {tr(`${total.toLocaleString()} laws were signed in ${d.year}. `, `En ${d.year} se firmaron ${total.toLocaleString()} leyes. `)}
        <button type="button" className="link" onClick={() => set("effect", "jan1")}>{tr(`${jan.toLocaleString()} take effect Jan 1, ${next}`, `${jan.toLocaleString()} entran en vigor el 1 de enero de ${next}`)}</button>
        {tr(", unless the law sets a later date. ", ", salvo que la ley fije una fecha posterior. ")}
        <button type="button" className="link" onClick={() => set("effect", "signed")}>{tr(`${coded} usually took effect when signed`, `${coded} normalmente entraron en vigor al firmarse`)}</button>
        {" "}({["U", "I", "T", "A", "E"].filter((k) => by(k)).map((k, i) => <span key={k}>{i ? ", " : ""}{by(k)} {tr(...CODE[k])}</span>)}).
      </p>
      <p className="fine">{tr("Every chapter is listed, in chapter order; none picked or ranked. The topic is each bill's own subject line from the Legislative Counsel. ", "Se lista cada capítulo, en orden de capítulo; ninguno elegido ni clasificado. El tema es la línea de asunto de cada proyecto, de la Oficina del Consejo Legislativo (en inglés). ")}
        <Link to="/methods#ca-new-laws">{tr("How the dates are set", "Cómo se fijan las fechas")}</Link></p>

      <div className="filters">
        <label>{tr("Show", "Mostrar")}{" "}
          <select value={show} onChange={(e) => set("effect", e.target.value)}>
            <option value="all">{tr(`All ${total.toLocaleString()}`, `Las ${total.toLocaleString()}`)}</option>
            <option value="jan1">{tr(`Take effect Jan 1, ${next} (${jan})`, `Entran en vigor el 1 de enero de ${next} (${jan})`)}</option>
            <option value="signed">{tr(`Took effect when signed (${coded})`, `En vigor al firmarse (${coded})`)}</option>
          </select>
        </label>
        <label>{tr("Find", "Buscar")}{" "}
          <input type="search" value={q} onChange={(e) => set("q", e.target.value)} placeholder={tr("Topic, bill number or author", "Tema, número de proyecto o autor")} />
        </label>
      </div>
      <p className="fine">{tr(`${rows.length.toLocaleString()} shown.`, `${rows.length.toLocaleString()} mostradas.`)}</p>

      <ul className="plain record-items new-laws">
        {rows.slice(0, shown).map((c) => (
          <li key={c.chapter}>
            <strong lang="en">{c.subject}</strong>
            <div className="fine">
              <a href={c.text_url} rel="noopener">{c.bill}</a> · <Authors a={c.authors} /> · {tr(`Ch. ${c.chapter}`, `Cap. ${c.chapter}`)} · {tr("signed", "firmada el")} {date(c.signed)} · {c.code
                ? tr(`usually in effect when signed (${CODE[c.code][0]})`, `normalmente en vigor al firmarse (${CODE[c.code][1]})`)
                : tr(`takes effect Jan 1, ${next}, unless the law sets a later date`, `entra en vigor el 1 de enero de ${next}, salvo que la ley fije una fecha posterior`)}
            </div>
          </li>
        ))}
      </ul>
      {rows.length > shown && <button type="button" className="link" onClick={() => setShown(shown + STEP)}>{tr(`Show ${Math.min(STEP, rows.length - shown)} more`, `Mostrar ${Math.min(STEP, rows.length - shown)} más`)}</button>}

      <p className="fine sources">{tr("Sources: California Secretary of State, ", "Fuentes: Secretaría de Estado de California, ")}<a href={d.sos_list} rel="noopener">{tr(`Index to Chapters, Statutes of ${d.year}`, `Índice de capítulos, Estatutos de ${d.year}`)}</a>{d.sos_generated ? tr(` (generated ${d.sos_generated})`, ` (generado el ${d.sos_generated})`) : ""}
        {tr("; Legislative Counsel, ", "; Oficina del Consejo Legislativo, ")}<a href="https://downloads.leginfo.legislature.ca.gov/" rel="noopener">{tr("bulk legislative data", "datos legislativos masivos")}</a>{tr(`. Built ${date(d.built)}.`, `. Actualizado el ${date(d.built)}.`)}</p>
    </main>
  );
}
