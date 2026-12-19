import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useLang } from "../lib/i18n.jsx";
import { stateName } from "../lib/format.js";
import { govTree, HOW } from "../lib/govTree.js";
import { officialsByOffice, nationalOfficials } from "../lib/offices.js";
import { rosterMap, justicePath } from "../lib/court.js";
import { savedDistricts } from "../lib/savedDistricts.js";
import { loadLocal } from "../lib/local.js";
import { PartyBadge } from "../components/PartyTag.jsx";
import LookupInline from "../components/LookupInline.jsx";

// "Your government, level by level": a family-tree view of every office that represents a place,
// from the federal government down to school and special districts, each level split into the three
// branches, with how each office is filled. Two views: a typical place (titles only), and the
// visitor's own officials from their last lookup on this device (district numbers only; no address
// is kept or sent). Offices Civic Atlas doesn't cover yet say so, rather than being left out.

const BRANCHES = [
  ["executive", ["Carries out the laws", "Ejecuta las leyes"], ["Executive", "Ejecutivo"]],
  ["legislative", ["Makes the laws and budgets", "Hace las leyes y los presupuestos"], ["Legislative", "Legislativo"]],
  ["judicial", ["Decides cases", "Decide casos"], ["Judicial", "Judicial"]],
];

// One person: a link to their page on Civic Atlas, or to the official source that lists them.
function Person({ p }) {
  const name = p.to ? <Link to={p.to}>{p.name}</Link> : p.href ? <a href={p.href} target="_blank" rel="noreferrer">{p.name}</a> : p.name;
  return <>{name}{p.party && <> <PartyBadge party={p.party} /></>}{p.role && <span className="gt-role"> · {p.role}</span>}</>;
}

// Up to four names in view; a longer list (the Cabinet, the Court) opens one tap deeper.
const SHOWN = 4;
function People({ people }) {
  const { t } = useLang();
  if (people.length <= SHOWN && !people.some((p) => p.role))
    return <span className="gt-people">{people.map((p, i) => <span key={p.key}>{i ? ", " : ""}<Person p={p} /></span>)}</span>;
  const list = <ul className="gt-people-list">{people.map((p) => <li key={p.key}><Person p={p} /></li>)}</ul>;
  return people.length <= SHOWN ? list : <details className="gt-more"><summary>{t(`All ${people.length}`, `Los ${people.length}`)}</summary>{list}</details>;
}

function Office({ o, people, personal }) {
  const { t } = useLang();
  return (
    <li className={`gt-office how-${o.how}`}>
      <span className="gt-title">{t(...o.title)}</span>
      <span className={`gt-how how-${o.how}`}>{t(...HOW[o.how])}</span>
      {personal && (people?.length
        ? <People people={people} />
        : <span className="gt-none">{t("Not on Civic Atlas yet", "Aún no está en Civic Atlas")}</span>)}
      <span className="gt-line">{t(...o.line)}</span>
    </li>
  );
}

export default function MyGovernment() {
  const { t, lang } = useLang();
  const [params, setParams] = useSearchParams();
  const saved = useMemo(() => savedDistricts(), []);
  const view = params.get("view") === "mine" ? "mine" : "typical";
  const [result, setResult] = useState(null);
  const [local, setLocal] = useState(null);
  const [national, setNational] = useState({});
  useEffect(() => { document.title = t("Your government, level by level · Civic Atlas", "Su gobierno, nivel por nivel · Civic Atlas"); }, [lang]);
  useEffect(() => {
    if (!saved || view !== "mine") return;
    fetch(`/api/officials?${saved}`).then((r) => (r.ok ? r.json() : null)).then((body) => {
      setResult(body);
      if (body?.local?.covered) loadLocal(body.local.id).then(setLocal).catch(() => {});
    }).catch(() => setResult(null));
  }, [saved, view]);
  useEffect(() => {
    if (view !== "mine") return;
    Promise.all(["/data/federal-executive.json", "/data/justices.json"].map((u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null)))
      .then(([exec, justices]) => {
        const keys = rosterMap(justices);
        const keyOf = (j) => [...keys].find(([, v]) => v === j)?.[0];
        setNational(nationalOfficials(exec, justices, justicePath, keyOf));
      });
  }, [view]);

  const personal = view === "mine" && Boolean(result);
  const place = personal ? { state: result.state, city: result.local?.city?.id } : {};
  const tree = govTree({ place, generic: !personal, covered: { county: personal && result.local?.covered } });
  const mine = personal ? { ...national, ...officialsByOffice(result, local) } : {};
  const setView = (v) => setParams(v === "mine" ? { view: "mine" } : {}, { replace: true });

  return (
    <main className="page wide my-government">
      <h1>{t("Your government, level by level", "Su gobierno, nivel por nivel")}</h1>
      <p className="lede">{t("Every office that represents one address, from the whole country down to your school district. Each level has the same three branches: one carries out the laws, one makes them, one decides cases.",
        "Cada cargo que representa una dirección, desde todo el país hasta su distrito escolar. Cada nivel tiene los mismos tres poderes: uno ejecuta las leyes, otro las hace y otro decide casos.")}</p>

      <div className="gt-switch" role="tablist" aria-label={t("View", "Vista")}>
        <button type="button" role="tab" aria-selected={view === "typical"} className={view === "typical" ? "on" : ""} onClick={() => setView("typical")}>{t("A typical place", "Un lugar típico")}</button>
        <button type="button" role="tab" aria-selected={view === "mine"} className={view === "mine" ? "on" : ""} onClick={() => setView("mine")}>{t("Your officials", "Sus funcionarios")}</button>
      </div>

      {view === "mine" && !saved && (
        <div className="notice">{t("Look up your address; this view then fills in your officials. Only district numbers are kept on this device.", "Busque su dirección; esta vista mostrará luego a sus funcionarios. Solo se guardan números de distrito en este dispositivo.")}
          <LookupInline open id="gov-address" /></div>
      )}
      {view === "mine" && saved && !result && <p className="fine">{t("Loading your officials…", "Cargando sus funcionarios…")}</p>}
      {personal && <p className="fine">{t(`Your officials in ${stateName(result.state)}, from your last lookup on this device.`, `Sus funcionarios en ${stateName(result.state)}, según su última búsqueda en este dispositivo.`)}</p>}

      <ol className="gt-levels">
        {tree.map((level) => (
          <li key={level.id} className={`gt-level gt-${level.id}`}>
            <div className="gt-level-head">
              <h2>{t(...level.name)}</h2>
              <span className="gt-area">{t(...level.area)}</span>
            </div>
            <div className="gt-branches">
              {BRANCHES.filter(([b]) => level.branches[b]?.length).map(([b, what, name]) => (
                <section key={b} className={`gt-branch ${b}`} aria-label={t(...name)}>
                  <h3><span className="branch-mark" aria-hidden="true" />{t(...name)} <span className="gt-what">· {t(...what)}</span></h3>
                  <ul>{level.branches[b].map((o) => <Office key={o.key} o={o} people={mine[o.key]} personal={personal} />)}</ul>
                </section>
              ))}
            </div>
          </li>
        ))}
        <li className="gt-you"><span>{t("You", "Usted")}</span><span className="gt-area">{t("One address is represented at every level above", "Una dirección está representada en cada nivel de arriba")}</span></li>
      </ol>

      {personal && <p className="fine">{t("Sources for names: ", "Fuentes de los nombres: ")}<a href="https://www.whitehouse.gov/administration/the-cabinet/" target="_blank" rel="noreferrer">{t("The White House (President, Vice President, department heads)", "La Casa Blanca (Presidente, Vicepresidente, jefes de departamento)")}</a> · <a href="https://www.supremecourt.gov/about/biographies.aspx" target="_blank" rel="noreferrer">{t("Supreme Court of the United States (justices)", "Corte Suprema de EE. UU. (jueces)")}</a> · {t("members of Congress and state and local officials: their own pages on Civic Atlas, each with its source.", "miembros del Congreso y funcionarios estatales y locales: sus propias páginas en Civic Atlas, cada una con su fuente.")}</p>}
      <p className="fine">{t("What each office does, with sources: ", "Qué hace cada cargo, con fuentes: ")}<Link to="/who-does-what">{t("Who does what", "Quién hace qué")}</Link> · <Link to="/government">{t("The three branches", "Los tres poderes")}</Link> · <Link to="/constitution">{t("The Constitution", "La Constitución")}</Link></p>
    </main>
  );
}
