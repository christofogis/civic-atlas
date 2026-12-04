import { NotesList, Ref } from "../components/Notes.jsx";
import { PartyName } from "../components/PartyTag.jsx";
import { mapPath, membersPath } from "../lib/paths.js";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { STATE_NAMES, stateName, money, date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import SectionCard, { Empty } from "../components/SectionCard.jsx";
import LearnLink from "../components/LearnLink.jsx";
import { displayName } from "../../lib/filers.js";
import { nextElectionYear } from "../../lib/congress.js";

export { displayName };

export function CandidateRow({ c }) {
  return (
    <tr>
      <td>
        {c.bioguide_id ? <Link to={`/member/${c.bioguide_id}`}>{displayName(c.name)}</Link> : displayName(c.name)}
        {c.incumbent_challenge === "Incumbent" && <span className="fine"> · {tr("incumbent", "en el cargo")}</span>}
      </td>
      <td>{c.party ? <PartyName party={c.party} label={c.party} /> : "—"}</td>
      <td>{c.receipts != null ? money(Number(c.receipts)) : <span className="fine">{tr("No reports yet", "Sin informes todavía")}</span>}
        {c.coverage_end_date && <div className="fine">{tr("through", "hasta el")} {date(c.coverage_end_date)}</div>}</td>
      <td><a href={`https://www.fec.gov/data/candidate/${c.fec_candidate_id}/`} title={c.name}>FEC</a></td>
    </tr>
  );
}

export function CandidateTable({ list }) {
  return (
    <table>
      <thead><tr><th>{tr("Candidate", "Candidato(a)")}</th><th>{tr("Party (as filed)", "Partido (según la inscripción)")}</th><th>{tr("Raised, two-year period", "Recaudado, período de dos años")}</th><th>{tr("Filings", "Declaraciones")}</th></tr></thead>
      <tbody>{list.map((c) => <CandidateRow key={c.fec_candidate_id} c={c} />)}</tbody>
    </table>
  );
}

// Who has filed with the FEC to run for Congress in the next election, by state.
export default function Elections() {
  const [params, setParams] = useSearchParams();
  const state = (params.get("state") ?? "").toUpperCase();
  const [rows, setRows] = useState(null);

  useEffect(() => {
    db.from("candidates").select("*").order("election_year", { ascending: false }).order("name").limit(5000)
      .then(({ data, error }) => setRows(error ? false : data ?? []));
  }, []);

  // The next election by default; ?year= picks another one that has filers (Senate seats up in 2030, 2032).
  const years = useMemo(() => [...new Set((rows || []).map((r) => r.election_year))].sort(), [rows]);
  const wanted = Number(params.get("year"));
  const year = years.includes(wanted) ? wanted : years.includes(nextElectionYear()) ? nextElectionYear() : years[0];
  const inYear = useMemo(() => (rows || []).filter((r) => r.election_year === year), [rows, year]);
  const states = useMemo(() => [...new Set(inYear.map((r) => r.state))].sort((a, z) => (STATE_NAMES[a] ?? a).localeCompare(STATE_NAMES[z] ?? z)), [inYear]);
  const here = inYear.filter((r) => r.state === state);
  const senate = here.filter((r) => r.office === "S");
  const districts = [...new Set(here.filter((r) => r.office === "H").map((r) => r.district))].sort((a, z) => a - z);

  return (
    <main className="page wide">
      <h1>{year ? tr(`${year} elections: who has filed`, `Elecciones ${year}: quién se ha inscrito`) : tr("Upcoming elections: who has filed", "Próximas elecciones: quién se ha inscrito")}<Ref id="src" text={<>{tr("Source: Federal Election Commission (OpenFEC). Updated weekly.", "Fuente: Comisión Federal de Elecciones (OpenFEC). Actualizado cada semana.")}</>} /></h1>
      <p className="lede">{tr("Candidates for Congress who have registered with the Federal Election Commission.", "Candidatos al Congreso que se han inscrito ante la Comisión Federal de Elecciones.")}{" "}
        <Link to={`/on-the-ballot${year ? `?year=${year}` : ""}`}>{tr("Which seats are on the ballot", "Qué escaños están en la boleta")}</Link></p>
      <LearnLink topic="elections-and-voting" />
      <p className="fine">
        {tr(`Anyone can file, and filing doesn't mean a campaign is active; money raised shows which campaigns are reporting activity. Listed alphabetically. House districts are as filed; ${year} House races use the district maps adopted for 2026.`,
          `Cualquiera puede inscribirse, y la inscripción no significa que haya una campaña activa; el dinero recaudado muestra qué campañas informan actividad. En orden alfabético. Los distritos de la Cámara son los indicados en la inscripción; las contiendas de ${year} usan los mapas adoptados para 2026.`)}
      </p>
      {rows === false ? <p className="notice">{tr("Couldn't load candidates right now.", "No se pudieron cargar los candidatos en este momento.")}</p> : !rows ? <p>{tr("Loading…", "Cargando…")}</p> : inYear.length === 0 ? <Empty>{tr("No candidates have filed yet.", "No hay candidatos inscritos todavía.")}</Empty> : (
        <>
          <div className="filters">
            {years.length > 1 && (
              <label>{tr("Election", "Elección")}{" "}
                <select value={year} onChange={(e) => setParams({ ...(state ? { state } : {}), year: e.target.value })}>
                  {years.map((y) => <option key={y} value={y}>{y}{y === nextElectionYear() ? "" : tr(" (Senate only)", " (solo Senado)")}</option>)}
                </select>
              </label>
            )}
            <label>{tr("State", "Estado")}{" "}
              <select value={state} onChange={(e) => setParams({ ...(e.target.value ? { state: e.target.value } : {}), ...(year ? { year: String(year) } : {}) })}>
                <option value="">{tr("Choose a state", "Elija un estado")}</option>
                {states.map((s) => <option key={s} value={s}>{stateName(s)} ({inYear.filter((r) => r.state === s).length})</option>)}
              </select>
            </label>
          </div>
          {!state && <p>{tr(`${inYear.length} candidates have filed so far in ${states.length} states. Choose a state to see them.`, `Hasta ahora se han inscrito ${inYear.length} candidatos en ${states.length} estados. Elija un estado para verlos.`)}</p>}
          {state && (
            <>
              <p className="fine"><Link to={membersPath({ state })}>{tr(`Members of Congress from ${stateName(state)}`, `Miembros del Congreso de ${stateName(state)}`)}</Link></p>
              {senate.length > 0 && (
                <SectionCard title={tr("Senate", "Senado")}>
                  <CandidateTable list={senate} />
                </SectionCard>
              )}
              {districts.map((d) => (
                <SectionCard key={d} title={<><Link to={mapPath(state, d)}>{tr("House", "Cámara")}, {d === 0 ? tr("at-large", "distrito único") : tr(`District ${d}`, `distrito ${d}`)}</Link></>}>
                  <CandidateTable list={here.filter((r) => r.office === "H" && r.district === d)} />
                </SectionCard>
              ))}
              {here.length === 0 && <p>{tr(`No candidates have filed in ${stateName(state)} yet.`, `Todavía no se ha inscrito ningún candidato en ${stateName(state)}.`)}</p>}
            </>
          )}
        </>
      )}
      <NotesList />
    </main>
  );
}
