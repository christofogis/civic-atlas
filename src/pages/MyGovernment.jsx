import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useLang } from "../lib/i18n.jsx";
import { stateName } from "../lib/format.js";
import { govTree, HOW } from "../lib/govTree.js";
import { officialsByOffice } from "../lib/offices.js";
import { savedDistricts } from "../lib/savedDistricts.js";
import { loadLocal } from "../lib/local.js";
import { PartyBadge } from "../components/PartyTag.jsx";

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

function Office({ o, people, personal }) {
  const { t } = useLang();
  return (
    <li className={`gt-office how-${o.how}`}>
      <span className="gt-title">{t(...o.title)}</span>
      <span className={`gt-how how-${o.how}`}>{t(...HOW[o.how])}</span>
      {personal && (people?.length
        ? <span className="gt-people">{people.map((p, i) => <span key={p.key}>{i ? ", " : ""}{p.to ? <Link to={p.to}>{p.name}</Link> : p.name}{p.party && <> <PartyBadge party={p.party} /></>}</span>)}</span>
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
  useEffect(() => { document.title = t("Your government, level by level · Civic Atlas", "Su gobierno, nivel por nivel · Civic Atlas"); }, [lang]);
  useEffect(() => {
    if (!saved || view !== "mine") return;
    fetch(`/api/officials?${saved}`).then((r) => (r.ok ? r.json() : null)).then((body) => {
      setResult(body);
      if (body?.local?.covered) loadLocal(body.local.id).then(setLocal).catch(() => {});
    }).catch(() => setResult(null));
  }, [saved, view]);

  const personal = view === "mine" && Boolean(result);
  const place = personal ? { state: result.state, city: result.local?.city?.id } : {};
  const tree = govTree({ place, generic: !personal, covered: { county: personal && result.local?.covered } });
  const mine = personal ? officialsByOffice(result, local) : {};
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
        <p className="notice">{t("Look up your address on the home page first; this view then fills in your officials. Only district numbers are kept on this device.", "Primero busque su dirección en la página de inicio; esta vista mostrará luego a sus funcionarios. Solo se guardan números de distrito en este dispositivo.")} <Link to="/">{t("Look up your address", "Buscar su dirección")}</Link></p>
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

      <p className="fine">{t("What each office does, with sources: ", "Qué hace cada cargo, con fuentes: ")}<Link to="/who-does-what">{t("Who does what", "Quién hace qué")}</Link> · <Link to="/government">{t("The three branches", "Los tres poderes")}</Link> · <Link to="/constitution">{t("The Constitution", "La Constitución")}</Link></p>
    </main>
  );
}
