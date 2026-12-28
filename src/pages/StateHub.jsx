import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { stateName, STATE_NAMES } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { memberPath, statePersonPath } from "../lib/paths.js";
import { lowerChamber, stateOfficeParts } from "../lib/stateOffices.js";
import { PartyBadge } from "../components/PartyTag.jsx";
import SectionCard from "../components/SectionCard.jsx";
import { ExtraStatewideList } from "../components/StateOfficialCard.jsx";
import { LEGISLATURES } from "../lib/offices.js";

// One page per state (Chris, Dec 23, 2026): everyone in office, then what the site has for the state's
// laws, ballot, elections, money, polls and counties, in the same order for every state. Where a state
// isn't covered yet, the section says so and links the official source. Officials come from /api/state,
// which applies the address lookup's seat rules to the whole state.
const COVERAGE = {
  CA: {
    laws: { to: "/state/ca/new-laws", en: "Every law signed in 2026, and when each takes effect", es: "Cada ley firmada en 2026 y cuándo entra en vigor" },
    measures: { to: "/measures", en: "Statewide ballot measures, with the Legislature's votes", es: "Medidas estatales en la boleta, con los votos de la Legislatura" },
    counties: [{ to: "/local/ca-orange", en: "Orange County (pilot): Board of Supervisors, county officers, city councils", es: "Condado de Orange (piloto): Junta de Supervisores, funcionarios del condado, concejos municipales" }],
    floorVotes: true,
  },
};

const Name = ({ o, fed }) => (
  <>{o.updating ? <span className="fine">{tr("New term began; data updating", "Comenzó un nuevo mandato; datos en actualización")}</span>
    : <Link to={fed ? memberPath(o.bioguide_id) : statePersonPath(o.id)}>{o.name}</Link>}
    {o.party && <> <PartyBadge party={o.party} /></>}</>
);

function Seats({ title, rows, render }) {
  if (!rows.length) return null;
  return (
    <details className="fold fold-inline state-seats">
      <summary><span className="fold-title">{title} ({rows.length})</span></summary>
      <ul className="plain">{rows.map(render)}</ul>
    </details>
  );
}

export default function StateHub() {
  const st = (useParams().st ?? "").toUpperCase();
  const [d, setD] = useState(null);
  useEffect(() => {
    document.title = `${stateName(st)} · Civic Atlas`;
    setD(null);
    fetch(`/api/state?st=${st}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setD, () => setD(false));
  }, [st]);
  if (!STATE_NAMES[st]) return <main className="page"><h1>{tr("State not found", "Estado no encontrado")}</h1><p><Link to="/states">{tr("All states", "Todos los estados")}</Link></p></main>;
  const cov = COVERAGE[st] ?? {};
  const fed = d ? d.officials : [];
  const senators = fed.filter((o) => o.chamber === "senate");
  const house = fed.filter((o) => o.chamber === "house").sort((a, b) => a.district - b.district);
  const so = d ? d.state_officials : [];
  const exec = so.filter((o) => !["upper", "lower", "legislature"].includes(o.type));
  const upper = so.filter((o) => o.type === "upper" || o.type === "legislature");
  const lower = so.filter((o) => o.type === "lower");
  const none = (what) => <p className="fine">{tr(`${what[0]} for ${stateName(st)} aren't on Civic Atlas yet.`, `${what[1]} de ${stateName(st)} aún no están en Civic Atlas.`)}
    {LEGISLATURES[st] && <> {tr("The legislature's site", "El sitio de la legislatura")}: <a href={LEGISLATURES[st]} rel="noopener">{new URL(LEGISLATURES[st]).hostname}</a>.</>}</p>;
  return (
    <main className="page wide state-hub">
      <p className="crumbs"><Link to="/states">{tr("States", "Estados")}</Link></p>
      <h1>{stateName(st)}</h1>
      <p className="lead">{tr(`Who represents ${stateName(st)}, and what Civic Atlas has on its laws, ballot, elections and money.`, `Quién representa a ${stateName(st)} y lo que Civic Atlas tiene sobre sus leyes, boleta, elecciones y dinero.`)}</p>

      <SectionCard title={tr("Who represents the state", "Quién representa al estado")}>
        {d === null && <p className="fine">{tr("Loading…", "Cargando…")}</p>}
        {d === false && <p className="notice">{tr("Couldn't load officials right now.", "No se pudieron cargar los funcionarios en este momento.")}</p>}
        {d && <>
          <h3>{tr("In Congress", "En el Congreso")}</h3>
          <p>{tr("U.S. senators: ", "Senadores de EE. UU.: ")}{senators.map((o, i) => <span key={o.bioguide_id ?? i}>{i ? ", " : ""}<Name o={o} fed /></span>)}</p>
          <Seats title={tr("U.S. House members", "Miembros de la Cámara de EE. UU.")} rows={house}
            render={(o) => <li key={o.district}>{o.district === 0 ? tr("At large", "En general") : tr(`District ${o.district}`, `Distrito ${o.district}`)}: <Name o={o} fed /></li>} />
          <p className="fine"><Link to={`/members?state=${st}`}>{tr("Their records", "Sus historiales")}</Link> · <Link to={`/map?state=${st}`}>{tr("District map", "Mapa de distritos")}</Link></p>
          <h3>{tr("Statewide officials", "Funcionarios estatales")}</h3>
          {exec.length || st === "CA" ? <ul className="plain">{exec.map((o, i) => <li key={o.id ?? i}>{stateOfficeParts(o, st)[0]}: <Name o={o} /></li>)}<ExtraStatewideList state={st} /></ul>
            : <p className="fine">{tr("None on record.", "Ninguno registrado.")}</p>}
          <h3>{tr("State legislature", "Legislatura estatal")}</h3>
          <Seats title={tr("State Senate", "Senado estatal")} rows={upper} render={(o, i) => <li key={`${o.district}-${o.id ?? i}`}>{tr(`District ${o.district}`, `Distrito ${o.district}`)}: <Name o={o} /></li>} />
          <Seats title={lowerChamber(st)} rows={lower} render={(o, i) => <li key={`${o.district}-${o.id ?? i}`}>{tr(`District ${o.district}`, `Distrito ${o.district}`)}: <Name o={o} /></li>} />
          {cov.floorVotes && <p className="fine">{tr("Each legislator's page has their floor votes this session.", "La página de cada legislador tiene sus votaciones en el pleno de esta sesión.")}</p>}
          <p className="fine">{tr("State officials from Open States; a seat whose new term began before the data caught up says so. ", "Funcionarios estatales de Open States; un escaño cuyo nuevo mandato empezó antes de que se actualizaran los datos lo indica. ")}<Link to="/methods#terms">{tr("How seats are chosen", "Cómo se eligen los escaños")}</Link></p>
        </>}
      </SectionCard>

      <SectionCard title={tr("Laws", "Leyes")}>
        {cov.laws ? <p><Link to={cov.laws.to}>{tr(cov.laws.en, cov.laws.es)}</Link></p> : none(["Laws", "Las leyes"])}
      </SectionCard>

      <SectionCard title={tr("On the ballot and elections", "En la boleta y elecciones")}>
        <ul className="plain">
          {cov.measures && <li><Link to={cov.measures.to}>{tr(cov.measures.en, cov.measures.es)}</Link></li>}
          <li><Link to={`/on-the-ballot?state=${st}`}>{tr(`Races in ${stateName(st)}`, `Contiendas en ${stateName(st)}`)}</Link></li>
          <li><Link to={`/elections?state=${st}`}>{tr("Past results", "Resultados anteriores")}</Link> · <Link to={`/electoral-college?state=${st}`}>{tr("Electoral College", "Colegio Electoral")}</Link></li>
        </ul>
        {!cov.measures && none(["Ballot measures", "Las medidas en la boleta"])}
      </SectionCard>

      <SectionCard title={tr("Money, trades and polls", "Dinero, operaciones bursátiles y encuestas")}>
        <ul className="plain">
          <li><Link to={`/money?state=${st}`}>{tr("Campaign money for its members of Congress", "Fondos de campaña de sus miembros del Congreso")}</Link></li>
          <li><Link to={`/trades?state=${st}`}>{tr("Stock trades they reported", "Operaciones bursátiles que declararon")}</Link></li>
          <li><Link to={`/approval?state=${st}`}>{tr("Approval polls for its senators", "Encuestas de aprobación de sus senadores")}</Link></li>
        </ul>
      </SectionCard>

      <SectionCard title={tr("Counties and cities", "Condados y ciudades")}>
        {cov.counties ? <ul className="plain">{cov.counties.map((c) => <li key={c.to}><Link to={c.to}>{tr(c.en, c.es)}</Link></li>)}</ul>
          : <p className="fine">{tr(`Counties and cities in ${stateName(st)} aren't on Civic Atlas yet. Orange County, California is the pilot.`, `Los condados y ciudades de ${stateName(st)} aún no están en Civic Atlas. El condado de Orange, California, es el piloto.`)}</p>}
      </SectionCard>
    </main>
  );
}

export function StatesIndex() {
  useEffect(() => { document.title = tr("States · Civic Atlas", "Estados · Civic Atlas"); }, []);
  const list = Object.entries(STATE_NAMES).sort((a, z) => a[1].localeCompare(z[1]));
  return (
    <main className="page wide states-index">
      <h1>{tr("States", "Estados")}</h1>
      <p className="lead">{tr("Everything Civic Atlas has for each state, on one page.", "Todo lo que Civic Atlas tiene sobre cada estado, en una página.")}</p>
      <ul className="plain states-grid">{list.map(([code, name]) => <li key={code}><Link to={`/state/${code.toLowerCase()}`}>{name}</Link></li>)}</ul>
    </main>
  );
}
