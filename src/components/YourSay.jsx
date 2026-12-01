import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { date, stateName } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { seatElections, primaryFor, countByParty, LEADER_SOURCES } from "../../lib/yourSay.js";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

// public/data/primaries-2028.json, fetched once for every block on the page.
let primariesFile;
function usePrimaries() {
  const [file, setFile] = useState(null);
  useEffect(() => {
    let live = true;
    primariesFile ??= fetch("/data/primaries-2028.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
    primariesFile.then((f) => live && setFile(f));
    return () => { live = false; };
  }, []);
  return file;
}

// "Primary: March 7, 2028" or "Primary: not set yet", each linked to where it was read.
function PrimaryText({ p, year, state }) {
  if (!p) return null;
  if (p.date) return <>{tr("Primary", "Primaria")}: <a href={p.source}>{date(p.date)}</a></>;
  return <>{tr("Primary", "Primaria")}: {tr("not set yet", "aún sin fecha")} (<a href={p.source}>{tr(`${stateName(state)} election office`, `oficina electoral de ${stateName(state)}`)}</a>)</>;
}

const letterClass = { D: "party party-d", R: "party party-r" };

// Filed candidates for the seat's next election, counted by party letter (party as filed with the FEC).
function Filed({ seat, year }) {
  const [state, setState] = useState(null); // { list } | { empty: true, loaded: bool }
  useEffect(() => {
    let live = true;
    setState(null);
    let q = db.from("candidates").select("fec_candidate_id,party").eq("election_year", year).eq("office", seat.chamber === "senate" ? "S" : "H").eq("state", seat.state);
    if (seat.chamber === "house") q = q.eq("district", seat.district);
    q.then(async ({ data, error }) => {
      if (!live || error) return;
      if (data.length) return setState({ list: data });
      const any = await db.from("candidates").select("fec_candidate_id", { count: "exact", head: true }).eq("election_year", year);
      if (live) setState({ list: [], loaded: (any.count ?? 0) > 0 });
    });
    return () => { live = false; };
  }, [seat.chamber, seat.state, seat.district, year]);
  if (!state) return null;
  const c = countByParty(state.list);
  return (
    <p>
      {!state.list.length
        ? (state.loaded ? tr(`No one has filed with the FEC for this seat in ${year} yet.`, `Nadie se ha inscrito ante la FEC para este escaño en ${year} todavía.`)
          : tr(`FEC filings for ${year} aren't on Civic Atlas yet.`, `Las inscripciones ante la FEC para ${year} todavía no están en Civic Atlas.`))
        : <>{tr(`Filed with the FEC for this seat in ${year}`, `Inscritos ante la FEC para este escaño en ${year}`)}: <strong>{state.list.length}</strong>{" "}
          ({["D", "R", "other"].filter((k) => c[k]).map((k, i) => <span key={k}>{i ? ", " : ""}{k === "other" ? tr(`other ${c[k]}`, `otros ${c[k]}`) : <><span className={letterClass[k]}>{k}</span> {c[k]}</>}</span>)}).</>}{" "}
      <Link to={`/elections?state=${seat.state}`}>{tr(`Who has filed in ${stateName(seat.state)}`, `Quién se ha inscrito en ${stateName(seat.state)}`)}</Link>
    </p>
  );
}

// Local offices the source lists for the member, as published.
function Offices({ id }) {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let live = true;
    db.from("member_offices").select("office_id,address,suite,building,city,state,zip,phone").eq("bioguide_id", id).order("office_id")
      .then(({ data, error }) => { if (live && !error) setRows(data ?? []); });
    return () => { live = false; };
  }, [id]);
  if (!rows.length) return null;
  return (
    <div className="fine-block">
      <p><strong>{tr("Local offices", "Oficinas locales")}</strong></p>
      <ul className="plain">
        {rows.map((o) => (
          <li key={o.office_id}>{[o.building, o.address, o.suite].filter(Boolean).join(", ")}{o.city ? `, ${o.city}` : ""}{o.state ? ` ${o.state}` : ""}{o.zip ? ` ${o.zip}` : ""}
            {o.phone && <> · <a href={`tel:+1-${o.phone}`}>{o.phone}</a></>}</li>
        ))}
      </ul>
    </div>
  );
}

// "Your say": the levers a citizen has for one member of Congress. Same blocks, same wording, for
// every member. `seat` is the member's serving seat; `term` the current term (phone, site, form).
export default function YourSay({ seat, term }) {
  const file = usePrimaries();
  if (!seat || seat.seat_status !== "serving") return null;
  const t = term ?? seat;
  const e = seatElections(seat, today());
  const p = e && primaryFor(file, seat.state, e.next.year);
  return (
    <section className="section your-say" id="your-say">
      <h2>{tr("Your say", "Su voz")}</h2>
      {e && (
        <div>
          <h3>{tr("Next election for this seat", "Próxima elección para este escaño")}</h3>
          <p>
            {tr(`Current term ends ${date(e.termEnds)}.`, `El período actual termina el ${date(e.termEnds)}.`)}{" "}
            {e.decides.held && tr(`The election for the next term was held ${date(e.decides.date)}.`, `La elección para el próximo período se celebró el ${date(e.decides.date)}.`)}
          </p>
          <p>
            {e.decides.held ? tr("Next after that", "La siguiente") : tr("Election", "Elección")}: <Link to={`/on-the-ballot?year=${e.next.year}`}>{date(e.next.date)}</Link>
            {p && <><br /><PrimaryText p={p} year={e.next.year} state={seat.state} /></>}
          </p>
          {p?.type === "top-two" && <p className="fine">{tr("Top-two primary: candidates of every party are on one ballot, and the two with the most votes go on to November.", "Primaria de los dos más votados: los candidatos de todos los partidos van en una sola boleta, y los dos con más votos pasan a noviembre.")} <a href={p.source}>{tr("Official description", "Descripción oficial")}</a></p>}
          {p?.note && <p className="fine">{tr("The date listed is the", "La fecha indicada es la")} {p.note}.</p>}
          {p && <p className="fine">{tr(`Checked ${date(p.checked)}. Dates come from the state's election office; the FEC had not published 2028 primary dates.`, `Revisado el ${date(p.checked)}. Las fechas vienen de la oficina electoral del estado; la FEC no había publicado las fechas de primarias de 2028.`)} <a href={file?.fec_source ?? "https://www.fec.gov/help-candidates-and-committees/dates-and-deadlines/"}>FEC</a></p>}
          <Filed seat={seat} year={e.next.year} />
        </div>
      )}
      <div>
        <h3>{tr("Contact", "Contacto")}</h3>
        <p>
          {t.phone && <>{tr("Washington office", "Oficina en Washington")}: <a href={`tel:+1-${t.phone}`}>{t.phone}</a><br /></>}
          {t.url && <><a href={t.url}>{tr("Official website", "Sitio web oficial")}</a>{t.contact_form && " · "}</>}
          {t.contact_form && <a href={t.contact_form}>{tr("Official contact form", "Formulario oficial de contacto")}</a>}
          {!t.phone && !t.url && !t.contact_form && tr("No contact details in the source.", "No hay datos de contacto en la fuente.")}
        </p>
        {t.address && <p className="fine">{t.address}</p>}
        <Offices id={seat.bioguide_id} />
        <p className="fine">{tr("Source: unitedstates/congress-legislators.", "Fuente: unitedstates/congress-legislators.")}</p>
      </div>
      <div>
        <h3>{tr("How party leaders are chosen", "Cómo se eligen los líderes de los partidos")}</h3>
        <p>
          {tr("Each party's members in a chamber choose their own leaders, under the party's own rules; in the Senate, contested leadership elections are by secret ballot (",
            "Los miembros de cada partido en una cámara eligen a sus propios líderes, según las reglas del partido; en el Senado, las elecciones de liderazgo disputadas son por voto secreto (")}
          <a href={LEADER_SOURCES.senateDemocrats}>{tr("Democratic", "demócrata")}</a>, <a href={LEADER_SOURCES.senateRepublicans}>{tr("Republican", "republicana")}</a>
          {tr("). The Speaker is elected by a public roll call of the full House (", "). El Presidente de la Cámara (Speaker) es elegido por votación nominal pública de toda la Cámara (")}
          <a href={LEADER_SOURCES.speaker}>CRS</a>). <Link to="/leadership">{tr("Who leads now, and past Speaker votes", "Quién lidera ahora y votos anteriores para Speaker")}</Link>
        </p>
      </div>
    </section>
  );
}

// One line for a lookup card: when the seat is next on the ballot, its primary, and a link to the block.
export function YourSayLine({ official }) {
  const file = usePrimaries();
  const e = official?.end_date && seatElections(official, today());
  if (!e) return null;
  const p = primaryFor(file, official.state, e.next.year);
  return (
    <p className="fine your-say-line">
      {tr("Next election", "Próxima elección")} {date(e.next.date)}
      {p && <> · <PrimaryText p={p} year={e.next.year} state={official.state} /></>}
      {" · "}<Link to={`/member/${official.bioguide_id}#your-say`}>{tr("Your say: contact and filed candidates", "Su voz: contacto y candidatos inscritos")}</Link>
    </p>
  );
}
