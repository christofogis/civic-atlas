import { LEGISLATURES } from "../lib/offices.js";
import { isOfficialUrl } from "../../lib/officialHost.js";
import Portrait from "../components/Portrait.jsx";
import { NO_PHOTO, noPhoto } from "../lib/photo.js";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { db } from "../lib/db.js";
import { date, stateName } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import OfficeLine from "../components/OfficeLine.jsx";
import { stateOfficeLabel } from "../lib/stateOffices.js";
import { NotesList, Ref } from "../components/Notes.jsx";
import { calendarChecks, calendarStale, districtKey, isCurrentStateRole, rosterFor, TERM_CALENDARS } from "../../lib/stateleg.js";
import { CaSeatResult } from "../components/CaResults.jsx";
import { CaMeasureVotes } from "../components/MeasureFloorVotes.jsx";
import CaFloorVotes from "../components/CaFloorVotes.jsx";
import SaveToggle from "../components/SaveToggle.jsx";
import SectionCard from "../components/SectionCard.jsx";
import LearnLink from "../components/LearnLink.jsx";
import { LINK } from "../lib/linkText.js";
import { electionsPath, membersPath } from "../lib/paths.js";

// A state legislator or statewide official: current office, contact details, past roles.
// Data: Open States (openstates/people, public domain), compiled from state legislature sites.
const today = new Date().toISOString().slice(0, 10);
const current = (r) => isCurrentStateRole(r, today);
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

export default function StatePerson() {
  const { id } = useParams();
  const [p, setP] = useState(undefined);
  const [roles, setRoles] = useState([]);
  // Chambers on a term calendar (lib/stateleg.js) that Open States has updated since the new term began.
  const [refreshed, setRefreshed] = useState(null);
  useEffect(() => {
    const pid = `ocd-person/${id}`;
    db.from("state_people").select("*").eq("id", pid).maybeSingle().then(({ data }) => {
      setP(data ?? null);
      if (data) document.title = `${data.name} · Civic Atlas`;
    });
    db.from("state_roles").select("type,district,start_date,end_date").eq("person_id", pid)
      .order("start_date", { ascending: false, nullsFirst: false }).then(({ data }) => setRoles(data ?? []));
  }, [id]);
  useEffect(() => {
    if (!p) return;
    const checks = calendarChecks(p.state, roles.filter(current), today);
    if (!checks.length) { setRefreshed(new Set()); return; }
    Promise.all(checks.map((c) => db.from("state_roles").select("person_id").eq("state", p.state).eq("type", c.type)
      .gte("start_date", c.since).lte("start_date", today).limit(1)
      .then(({ data }) => (data?.length ? `${c.type}|${c.termStart}` : null))))
      .then((hits) => setRefreshed(new Set(hits.filter(Boolean))));
  }, [p, roles]);

  if (p === undefined) return <main className="page"><p className="fine">{tr("Loading…", "Cargando…")}</p></main>;
  if (p === null) return <main className="page"><h1>{tr("Official not found", "Funcionario no encontrado")}</h1><p><Link to="/">{tr("Home", "Inicio")}</Link></p></main>;

  // Only government sites (#48), by the photo rule: not campaign, caucus, news or encyclopedia sites.
  const govSources = [...new Map((p.sources ?? []).filter(isOfficialUrl).map((u) => [host(u), u])).values()];
  const govLinks = (p.links ?? []).filter(isOfficialUrl);
  const now = roles.filter(current), upcoming = roles.filter((r) => r.start_date && r.start_date > today), past = roles.filter((r) => r.end_date && r.end_date <= today);
  return (
    <main className="page wide">
      <p className="fine"><Link to="/">{tr("Home", "Inicio")}</Link> / <Link to={membersPath({ state: p.state })}>{stateName(p.state)}</Link></p>
      <header className="page-head member-head">
      <Portrait className="member-photo" party={p.party} src={p.image_url} alt={p.name} width="90" height="110" referrerPolicy="no-referrer" />
      <h1>{p.name}<Ref id="src" text={<>
        {tr("Source: ", "Fuente: ")}<a href={`https://github.com/openstates/people/tree/main/data/${p.state.toLowerCase()}`} rel="noopener">Open States</a>
        {tr(" (public domain), compiled from state legislature and government websites; the photo, where shown, is the official one it links to, loaded from that website. ", " (dominio público), recopilado de los sitios web de las legislaturas y gobiernos estatales; la foto, cuando aparece, es la oficial que enlaza, cargada desde ese sitio. ")}
        {govSources.length
          ? <>{tr("Government sources it lists: ", "Fuentes gubernamentales que cita: ")}{govSources.map((u, i) => <span key={u}>{i ? ", " : ""}<a href={u} rel="noopener">{host(u)}</a></span>)}.</>
          : <>{tr("Open States lists no government source for this record", "Open States no cita ninguna fuente gubernamental para este registro")}{LEGISLATURES[p.state] ? <>; {tr("the legislature's website", "sitio web de la legislatura")}: <a href={LEGISLATURES[p.state]} rel="noopener">{host(LEGISLATURES[p.state])}</a></> : ""}.</>}
        {" "}{tr("Only government sites are listed, the same rule as for photos.", "Solo se listan sitios gubernamentales, la misma regla que para las fotos.")}
      </>} /></h1>
      <LearnLink topic="state-and-local" />
      {!p.active && <p className="meta">{tr("No longer in office", "Ya no ocupa el cargo")}</p>}
      {p.active && now.map((r) => <OfficeLine key={`what-${r.type}${r.district}`} o={r} place={{ state: p.state }} />)}
      <SaveToggle official={p.id} />
      </header>
      <div className="split">
        <div className="split-main">
          <SectionCard title={tr("Office", "Cargo")}>
          {now.length ? now.map((r) => {
            // Until we know whether Open States is current for the new term, say nothing about it.
            const stale = calendarStale(p.state, r, today, refreshed ?? new Set());
            if (stale && !refreshed) return <p key={`${r.type}${r.district}`} className="fine">{tr("Loading…", "Cargando…")}</p>;
            if (stale) {
              const roster = rosterFor(p.state, r.type);
              return (
                <div key={`${r.type}${r.district}`}>
                  <p className="map-rep">{tr("Most recent office on record:", "Último cargo registrado:")} {stateOfficeLabel(r, p.state)}{r.start_date && <span className="fine"> · {tr("since", "desde el")} {date(r.start_date)}</span>}</p>
                  <p className="notice">{tr(`New term began ${date(stale)}; data updating. The member list we use (Open States) hasn't been updated for the new term yet, so it doesn't yet show who holds this seat now.`,
                    `Comenzó un nuevo período el ${date(stale)}; datos en actualización. La lista de miembros que usamos (Open States) aún no se ha actualizado para el nuevo período, así que todavía no muestra quién ocupa este escaño ahora.`)}
                    {roster && <> <a href={roster} rel="noopener">{tr("Official roster", "Lista oficial")}</a></>}</p>
                </div>
              );
            }
            return <p key={`${r.type}${r.district}`} className="map-rep">{stateOfficeLabel(r, p.state)}{r.start_date && <span className="fine"> · {tr("since", "desde el")} {date(r.start_date)}</span>}{r.end_date && <span className="fine"> · {tr("term ends", "el período termina el")} {date(r.end_date)}</span>}</p>;
          }) : <p>{tr("Not currently in a state office listed here.", "Actualmente no ocupa un cargo estatal de los que aparecen aquí.")}</p>}
          {upcoming.map((r) => (
            <p key={`u${r.type}${r.district}`}>{tr("Takes office", "Asume el cargo el")} {date(r.start_date)}: {stateOfficeLabel(r, p.state)}</p>
          ))}
          {past.length > 0 && (
            <>
              <h3 className="small">{tr("Earlier offices", "Cargos anteriores")}</h3>
              <ul className="plain">
                {past.map((r) => <li key={`p${r.type}${r.district}${r.start_date}`}>{stateOfficeLabel(r, p.state)} <span className="fine">{r.start_date ? <>{date(r.start_date)} – {date(r.end_date)}</> : <>{tr("until", "hasta el")} {date(r.end_date)}</>}</span></li>)}
              </ul>
            </>
          )}
          {p.state === "CA" && <CaFloorVotes p={p} roles={now.length ? now : roles} />}
          {p.state === "CA" && <CaMeasureVotes p={p} roles={roles} />}
          {p.state === "CA" && (
            // Form 700 (#49): the same plain line for every California official. The FPPC portal asks
            // automated tools not to collect from it (robots.txt), so no filing dates are shown.
            <p className="fine form700">{tr("Form 700 (Statement of Economic Interests): ", "Formulario 700 (Declaración de Intereses Económicos): ")}
              <a href="https://form700search.fppc.ca.gov/" rel="noopener">{tr("search this official's filings at the Fair Political Practices Commission.", "busque las declaraciones de este funcionario en la Comisión de Prácticas Políticas Justas.")}</a>
              {" "}{tr("Civic Atlas doesn't copy these filings.", "Civic Atlas no copia estas declaraciones.")}</p>
          )}
          {p.state === "CA" && now.filter((r) => TERM_CALENDARS.CA.up(r.type, districtKey(r.district), 2026)).slice(0, 1)
            .map((r) => <CaSeatResult key={`ca${r.type}${r.district}`} type={r.type} district={r.district} />)}
          <p className="notice">
            {p.state === "CA"
              ? tr("Bills and campaign money for state officials aren't on Civic Atlas yet. Each state's legislature publishes them on its own site",
                "Los proyectos y fondos de campaña de los funcionarios estatales aún no están en Civic Atlas. La legislatura de cada estado los publica en su propio sitio")
              : tr("Votes, bills and campaign money for state officials aren't on Civic Atlas yet. Each state's legislature publishes them on its own site",
                "Los votos, proyectos y fondos de campaña de los funcionarios estatales aún no están en Civic Atlas. La legislatura de cada estado los publica en su propio sitio")}
            {LEGISLATURES[p.state] ? <>: <a href={LEGISLATURES[p.state]} rel="noopener">{host(LEGISLATURES[p.state])}</a>.</> : "."}
          </p>
          </SectionCard>
        </div>
        <aside className="split-aside">
          <SectionCard title={tr("Contact", "Contacto")}>
          {p.email && <p><a href={`mailto:${p.email}`}>{p.email}</a></p>}
          {p.offices.map((o, i) => (
            <p key={i} className="fine">
              <strong>{o.classification === "capitol" ? tr("Capitol office", "Oficina en el Capitolio") : o.classification === "district" ? tr("District office", "Oficina del distrito") : tr("Office", "Oficina")}</strong><br />
              {o.address}{o.voice && <><br />{o.voice}</>}
            </p>
          ))}
          {!p.email && !p.offices.length && !govLinks.length && (
            <p className="fine">{tr("No contact details on record yet.", "Aún no hay datos de contacto registrados.")}
              {LEGISLATURES[p.state] && <> {tr("Legislature's website", "Sitio web de la legislatura")}: <a href={LEGISLATURES[p.state]} rel="noopener">{host(LEGISLATURES[p.state])}</a>.</>}</p>
          )}
          {govLinks.length > 0 && (
            <>
              <h3 className="small">{tr("Official websites", "Sitios web oficiales")}</h3>
              <ul className="plain">{[...new Map(govLinks.map((u) => [u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, ""), u])).values()].map((u) => <li key={u}><a href={u} rel="noopener">{host(u)}</a></li>)}</ul>
            </>
          )}
          </SectionCard>
        </aside>
      </div>
      <SectionCard className="related" title={tr("Related", "Relacionado")}>
        <ul className="plain">
          <li><Link to={membersPath({ state: p.state })}>{tr(`Members of Congress from ${stateName(p.state)}`, `Miembros del Congreso de ${stateName(p.state)}`)}</Link></li>
          <li><Link to={electionsPath(p.state)}>{tr(`All races in ${stateName(p.state)}`, `Todas las contiendas en ${stateName(p.state)}`)}</Link> · <Link to="/my-ballot">{tr(...LINK.myBallot)}</Link>{p.state === "CA" && <> · <Link to="/measures">{tr(...LINK.measures)}</Link></>}</li>
        </ul>
      </SectionCard>
      <NotesList />
    </main>
  );
}
