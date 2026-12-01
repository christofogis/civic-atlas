import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { GLOSSARY, GLOSSARY_GROUPS, GLOSSARY_SEE } from "../lib/glossary.js";
import { useGlossaryMode, MODES } from "../lib/glossaryMode.js";
import { useLang } from "../lib/i18n.jsx";
import { db } from "../lib/db.js";
import { voteUrl } from "../lib/voteUrl.js";
import SectionCard, { Empty } from "../components/SectionCard.jsx";

// Lowercase, without accents, so "votacion" finds "votación".
const fold = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const haystack = (g) => fold([g.term, g.term_es, g.simple, g.simple_es, g.text, g.text_es].join(" "));

// "See it": a fixed page, or the most recent record of the term's kind, looked up only when tapped
// (one query, limit 1), so opening the glossary reads nothing from the database.
function SeeIt({ id }) {
  const see = GLOSSARY_SEE[id];
  const { t } = useLang();
  const navigate = useNavigate();
  const [state, setState] = useState(null);
  if (!see) return null;
  if (see.to) {
    const label = see.label ?? ["Read it in the Constitution", "Leerlo en la Constitución"];
    return <Link to={see.to}>{t(...label)}</Link>;
  }
  const go = async () => {
    setState("loading");
    try {
      if (see.law) {
        const { data, error } = await db.from("bills").select("congress,bill_type,number")
          .not("became_law_date", "is", null).order("became_law_date", { ascending: false }).limit(1);
        if (error) throw error;
        if (!data.length) return setState("none");
        navigate(`/bill/${data[0].congress}/${data[0].bill_type}/${data[0].number}`);
        return;
      }
      const { data, error } = await db.from("votes").select("bill_congress,bill_type,bill_number,source_url")
        .or(see.vote).order("voted_at", { ascending: false }).limit(1);
      if (error) throw error;
      const v = data[0];
      if (!v) return setState("none");
      if (v.bill_type && v.bill_number) navigate(`/bill/${v.bill_congress}/${v.bill_type}/${v.bill_number}#votes`);
      else if (v.source_url) window.location.assign(voteUrl(v.source_url));
      else setState("none");
    } catch { setState("error"); }
  };
  const label = see.law ? t("See the most recent law", "Ver la ley más reciente") : t("See the most recent one", "Ver la votación más reciente");
  return (
    <>
      <button type="button" className="link" onClick={go} disabled={state === "loading"}>{state === "loading" ? t("Looking it up…", "Buscando…") : label}</button>
      {state === "none" && <span className="fine"> {t("None on record yet.", "Aún no hay ninguna registrada.")}</span>}
      {state === "error" && <span className="fine"> {t("Couldn't look it up right now.", "No se pudo buscar en este momento.")}</span>}
    </>
  );
}

export default function Glossary() {
  const { hash, search, pathname } = useLocation();
  const navigate = useNavigate();
  const { t } = useLang();
  const [mode, setMode] = useGlossaryMode();
  const [q, setQ] = useState("");
  // A link with ?defs=simple or ?defs=full sets the choice (and it's remembered).
  useEffect(() => { const d = new URLSearchParams(search).get("defs"); if (MODES.includes(d) && d !== mode) setMode(d); }, [search]);
  useEffect(() => { if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView(); }, [hash]);
  const pick = (m) => {
    setMode(m);
    const p = new URLSearchParams(search);
    p.set("defs", m);
    navigate({ pathname, search: `?${p}`, hash }, { replace: true });
  };

  const needle = fold(q.trim());
  const groups = useMemo(() => GLOSSARY_GROUPS.map((gr) => ({
    ...gr, ids: gr.ids.filter((id) => GLOSSARY[id] && (!needle || haystack(GLOSSARY[id]).includes(needle))),
  })), [needle]);
  const count = groups.reduce((n, gr) => n + gr.ids.length, 0);

  return (
    <main className="page glossary-page">
      <h1>{t("Glossary", "Glosario")}</h1>
      <p className="lede">{t("What the terms on this site mean, in plain language.", "Qué significan los términos de este sitio, en lenguaje sencillo.")}</p>
      <p className="fine gl-sources">
        {t("Definitions follow the ", "Las definiciones siguen el ")}
        <a href="https://www.congress.gov/help/legislative-glossary" rel="noopener">{t("Congress.gov legislative glossary", "glosario legislativo de Congress.gov (en inglés)")}</a>
        {t(" and the ", " y el ")}
        <a href="https://www.senate.gov/legislative/glossary/glossary.htm" rel="noopener">{t("Senate glossary", "glosario del Senado (en inglés)")}</a>
        {t(", reworded in plain language. Terms from the Constitution quote its words and link the Constitution Annotated.", ", con otras palabras más sencillas. Los términos de la Constitución citan sus palabras y enlazan a la Constitución Anotada.")}
      </p>

      <div className="gl-controls">
        <div className="toggle" role="group" aria-label={t("How much detail", "Cuánto detalle")}>
          {[["simple", t("Simple", "Sencillo")], ["full", t("Full", "Completo")]].map(([k, label]) => (
            <button key={k} type="button" aria-pressed={mode === k} className={mode === k ? "on" : ""} onClick={() => pick(k)}>{label}</button>
          ))}
        </div>
        <p className="fine gl-mode-note">{mode === "simple"
          ? t("One short sentence per term. Full shows the complete definition. The choice also applies to terms you tap elsewhere on the site.", "Una oración corta por término. Completo muestra la definición entera. La elección también se aplica a los términos que toque en otras partes del sitio.")
          : t("The complete definitions. Simple shows one short sentence per term. The choice also applies to terms you tap elsewhere on the site.", "Las definiciones completas. Sencillo muestra una oración corta por término. La elección también se aplica a los términos que toque en otras partes del sitio.")}</p>
        <form role="search" className="gl-search" onSubmit={(e) => e.preventDefault()}>
          <label htmlFor="gl-q">{t("Find a term", "Buscar un término")}</label>
          <input id="gl-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off"
            placeholder={t("e.g. cloture, veto, quorum", "p. ej., cloture, veto, quórum")} />
        </form>
        {needle && <p className="fine" aria-live="polite">{count === 1 ? t("1 term matches.", "1 término coincide.") : t(`${count} terms match.`, `${count} términos coinciden.`)}</p>}
      </div>

      {!needle && (
        <nav className="gl-groups" aria-label={t("Topics", "Temas")}>
          {GLOSSARY_GROUPS.map((gr) => <a key={gr.id} href={`#g-${gr.id}`}>{t(...gr.title)}</a>)}
        </nav>
      )}

      {needle && !count && <Empty>{t(`No terms match "${q.trim()}".`, `Ningún término coincide con "${q.trim()}".`)}</Empty>}
      {groups.filter((gr) => gr.ids.length).map((gr) => (
        <SectionCard key={gr.id} id={`g-${gr.id}`} title={t(...gr.title)}>
          <dl className="gl-list">
            {gr.ids.map((id) => {
              const g = GLOSSARY[id];
              const see = GLOSSARY_SEE[id];
              return (
                <div key={id} id={id} className="gl-term">
                  <dt>{t(g.term, g.term_es)}</dt>
                  <dd>
                    <p>{mode === "simple" && g.simple ? t(g.simple, g.simple_es) : t(g.text, g.text_es)}</p>
                    {(g.source || see) && (
                      <p className="gl-links fine">
                        {see && <SeeIt id={id} />}
                        {see && g.source && " · "}
                        {g.source && <a href={g.source} rel="noopener">{t("Constitution Annotated", "Constitución Anotada (en inglés)")}</a>}
                      </p>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </SectionCard>
      ))}
    </main>
  );
}
