import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { date, stateName } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { seatElections, primaryFor, LEADER_SOURCES } from "../../lib/yourSay.js";
import { loadFilers, FEC_REGISTER_URL, CA_CALENDAR_URL } from "../../lib/filers.js";
import SectionCard, { Empty } from "./SectionCard.jsx";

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

// Filed candidates for the seat's next election: names as filed, party letter, FEC status, first filing
// date, whether money has been reported, link to the FEC page. Data: lib/filers.js (loadFilers).
function Filed({ seat, year: _year }) {
  const file = usePrimaries();
  const [state, setState] = useState(null); // { year, rows, loaded, updated }
  useEffect(() => {
    let live = true;
    setState(null);
    loadFilers(db, seat, today()).then((r) => live && setState(r));
    return () => { live = false; };
  }, [seat.chamber, seat.state, seat.district, seat.end_date]);
  if (!state) return null;
  const { year, rows, loaded, updated } = state;
  const stateEntry = file?.states?.[seat.state];
  const statusText = { Incumbent: tr("Incumbent", "Titular"), Challenger: tr("Challenger", "Aspirante"), "Open seat": tr("Open seat", "Escaño abierto") };
  return (
    <div className="filers">
      <h4 className="ys-sublabel">{tr(`Registered with the FEC for this seat in ${year}`, `Inscritos ante la FEC para este escaño en ${year}`)}</h4>
      {!rows.length
        ? <p>{loaded ? tr(`No one has registered with the FEC for this seat in ${year} yet.`, `Nadie se ha inscrito ante la FEC para este escaño en ${year} todavía.`)
          : tr(`FEC filings for ${year} aren't on Civic Atlas yet.`, `Las inscripciones ante la FEC para ${year} todavía no están en Civic Atlas.`)}</p>
        : (
          <ul className="plain">
            {rows.map((r) => (
              <li key={r.id}>
                <a href={r.url} title={r.nameAsFiled}>{r.name}</a> <span className={letterClass[r.letter] ?? "party"}>{r.letter === "other" ? "–" : r.letter}</span>
                {r.status && <> · {statusText[r.status] ?? r.status}</>}
                {r.firstFiled && <> · {tr("With the FEC since", "Con la FEC desde")} {date(r.firstFiled)}</>}
                {" · "}{r.hasRaised === null ? tr("money raised: not reported", "fondos recaudados: sin datos") : r.hasRaised ? tr("has reported raising money", "ha informado recaudar fondos") : tr("has not reported raising money", "no ha informado recaudar fondos")}
                {r.receipts != null && <> ({tr("receipts", "ingresos")} ${Number(r.receipts).toLocaleString("en-US", { maximumFractionDigits: 0 })})</>}
              </li>
            ))}
          </ul>
        )}
      <p className="fine">
        {tr("Candidates must register with the FEC within 15 days of raising or spending more than $5,000.", "Los candidatos deben inscribirse ante la FEC dentro de los 15 días de recaudar o gastar más de $5,000.")}{" "}
        <a href={FEC_REGISTER_URL}>FEC</a>{" "}
        {tr("Registering with the FEC is not the same as qualifying for the ballot. Each state sets its own ballot filing deadline", "Inscribirse ante la FEC no es lo mismo que calificar para la boleta. Cada estado fija su propio plazo para presentarse a la boleta")}
        {stateEntry && <> ({" "}<a href={stateEntry.source}>{tr(`${stateName(seat.state)} election office`, `oficina electoral de ${stateName(seat.state)}`)}</a>{seat.state === "CA" && <>, <a href={CA_CALENDAR_URL}>{tr("Secretary of State: upcoming elections", "Secretaría de Estado: próximas elecciones")}</a></>})</>}.{" "}
        {tr("New filers appear after the weekly FEC update.", "Los nuevos inscritos aparecen tras la actualización semanal de la FEC.")}{updated && <> {tr("Updated", "Actualizado")} {date(updated)}.</>}{" "}
        <Link to={`/elections?state=${seat.state}`}>{tr(`Who has filed in ${stateName(seat.state)}`, `Quién se ha inscrito en ${stateName(seat.state)}`)}</Link>
      </p>
    </div>
  );
}

// Local offices the source lists for the member, as published: city and phone on one line, the
// street address under it.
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
    <div className="ys-block">
      <h3 className="ys-label">{tr("Local offices", "Oficinas locales")}</h3>
      <ul className="office-list">
        {rows.map((o) => (
          <li key={o.office_id}>
            <span className="ol-city">{o.city ?? tr("Office", "Oficina")}{o.phone && <> · <a href={`tel:+1-${o.phone}`}>{o.phone}</a></>}</span>
            <span className="fine">{[o.building, o.address, o.suite].filter(Boolean).join(", ")}{o.state ? `, ${o.state}` : ""}{o.zip ? ` ${o.zip}` : ""}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// "Your say": the levers a citizen has for one member of Congress. Same blocks, same wording, for
// every member. `seat` is the member's serving seat; `term` the current term (phone, site, form).
// Laid out as labeled rows and buttons rather than sentences (Chris, Dec 2, 2026); the term's end
// is in the figure at the top of the page.
export default function YourSay({ seat, term }) {
  const file = usePrimaries();
  const [more, setMore] = useState(false);
  if (!seat || seat.seat_status !== "serving") return null;
  const t = term ?? seat;
  const e = seatElections(seat, today());
  const p = e && primaryFor(file, seat.state, e.next.year);
  return (
    <SectionCard id="your-say" className="your-say" title={tr("Your say", "Su voz")}>
      <div className="ys-block">
        <h3 className="ys-label">{tr("Contact", "Contacto")}</h3>
        {!t.phone && !t.url && !t.contact_form ? <Empty>{tr("No contact details in the source.", "No hay datos de contacto en la fuente.")}</Empty> : (
          <div className="ys-buttons">
            {t.phone && <a className="button-secondary" href={`tel:+1-${t.phone}`}>{tr("Call", "Llamar")} {t.phone}</a>}
            {t.contact_form && <a className="button-secondary" href={t.contact_form}>{tr("Contact form", "Formulario de contacto")}</a>}
            {t.url && <a className="button-secondary" href={t.url}>{tr("Official website", "Sitio web oficial")}</a>}
          </div>
        )}
        {t.address && <p className="fine">{tr("Washington office", "Oficina en Washington")}: {t.address}</p>}
      </div>
      {e && <p className="ys-next">{tr("Next election for this seat", "Próxima elección para este escaño")}: <Link to={`/on-the-ballot?year=${e.next.year}`}>{date(e.next.date)}</Link>{p && <> · <PrimaryText p={p} year={e.next.year} state={seat.state} /></>}</p>}
      <details className="ys-more" onToggle={(ev) => setMore(ev.currentTarget.open)}>
        <summary>{tr("More: local offices, who has filed, how party leaders are chosen", "Más: oficinas locales, quién se inscribió, cómo se eligen los líderes")}</summary>
        {more && <>
      <Offices id={seat.bioguide_id} />
      {e && (
        <div className="ys-block">
          <h3 className="ys-label">{tr("Next election for this seat", "Próxima elección para este escaño")}</h3>
          <dl className="rows">
            {e.decides.held && <div><dt>{tr("Election for the next term", "Elección para el próximo período")}</dt><dd>{tr("Held", "Celebrada el")} {date(e.decides.date)}</dd></div>}
            <div><dt>{e.decides.held ? tr("Next after that", "La siguiente") : tr("General election", "Elección general")}</dt><dd><Link to={`/on-the-ballot?year=${e.next.year}`}>{date(e.next.date)}</Link></dd></div>
            {p && <div><dt>{tr("Primary", "Primaria")}</dt><dd>{p.date ? <a href={p.source}>{date(p.date)}</a> : <>{tr("Not set yet", "Aún sin fecha")} (<a href={p.source}>{tr(`${stateName(seat.state)} election office`, `oficina electoral de ${stateName(seat.state)}`)}</a>)</>}</dd></div>}
          </dl>
          {p?.type === "top-two" && <p className="fine">{tr("Top-two primary: candidates of every party are on one ballot, and the two with the most votes go on to November.", "Primaria de los dos más votados: los candidatos de todos los partidos van en una sola boleta, y los dos con más votos pasan a noviembre.")} <a href={p.source}>{tr("Official description", "Descripción oficial")}</a></p>}
          {p?.note && <p className="fine">{tr("The date listed is the", "La fecha indicada es la")} {p.note}.</p>}
          {p && <p className="fine">{tr(`Checked ${date(p.checked)}. Dates come from the state's election office; the FEC had not published 2028 primary dates.`, `Revisado el ${date(p.checked)}. Las fechas vienen de la oficina electoral del estado; la FEC no había publicado las fechas de primarias de 2028.`)} <a href={file?.fec_source ?? "https://www.fec.gov/help-candidates-and-committees/dates-and-deadlines/"}>FEC</a></p>}
          <Filed seat={seat} year={e.next.year} />
        </div>
      )}
      <div className="ys-block">
        <h3 className="ys-label">{tr("How party leaders are chosen", "Cómo se eligen los líderes de los partidos")}</h3>
        <p className="fine">
          {tr("Each party's members in a chamber choose their own leaders, under the party's own rules; in the Senate, contested leadership elections are by secret ballot (",
            "Los miembros de cada partido en una cámara eligen a sus propios líderes, según las reglas del partido; en el Senado, las elecciones de liderazgo disputadas son por voto secreto (")}
          <a href={LEADER_SOURCES.senateDemocrats}>{tr("Democratic", "demócrata")}</a>, <a href={LEADER_SOURCES.senateRepublicans}>{tr("Republican", "republicana")}</a>
          {tr("). The Speaker is elected by a public roll call of the full House (", "). El Presidente de la Cámara (Speaker) es elegido por votación nominal pública de toda la Cámara (")}
          <a href={LEADER_SOURCES.speaker}>CRS</a>). <Link to="/leadership">{tr("Who leads now, and past Speaker votes", "Quién lidera ahora y votos anteriores para Speaker")}</Link>
        </p>
      </div>
        </>}
      </details>
      <p className="fine">{tr("Contact details and offices: unitedstates/congress-legislators.", "Datos de contacto y oficinas: unitedstates/congress-legislators.")}</p>
    </SectionCard>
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
