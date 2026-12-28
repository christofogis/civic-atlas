import Portrait from "./Portrait.jsx";
import { NO_PHOTO, noPhoto } from "../lib/photo.js";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { date, stateName } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { stateOfficeParts } from "../lib/stateOffices.js";
import { PartyName } from "./PartyTag.jsx";
import Seat from "./Seat.jsx";
import OfficeLine from "./OfficeLine.jsx";
import { CaSeatResultLine } from "./CaResults.jsx";

export { statePersonPath } from "../lib/paths.js";
import { statePersonPath } from "../lib/paths.js";

// One state official in the lookup results. Same layout as federal cards, for every party.
export default function StateOfficialCard({ official, state }) {
  if (official.updating) {
    const roster = official.roster && (
      <p className="fine"><a href={official.roster} rel="noopener">{tr("Current members: the chamber's official roster", "Miembros actuales: la lista oficial de la cámara")}</a></p>
    );
    return (
      <li className="card pending">
        <Seat parts={stateOfficeParts(official, state)} />
        {official.term_began ? (
          <p>{tr(`New term began ${date(official.term_began)}; data updating. The member list we use (Open States) hasn't been updated for the new term yet.`,
            `Comenzó un nuevo período el ${date(official.term_began)}; datos en actualización. La lista de miembros que usamos (Open States) aún no se ha actualizado para el nuevo período.`)}</p>
        ) : official.type === "upper" || official.type === "lower" || official.type === "legislature" ? (
          <p>{tr(`The term on record for this seat ended on ${date(official.term_ended)}. Information for this seat is being updated.`, `El período registrado para este escaño terminó el ${date(official.term_ended)}. La información de este escaño se está actualizando.`)}</p>
        ) : (
          <p>{tr(`A new term began on ${date(official.term_ended)}. Information for this office is being updated.`, `Un nuevo período comenzó el ${date(official.term_ended)}. La información de este cargo se está actualizando.`)}</p>
        )}
        {roster}
        {state === "CA" && official.term_began && <CaSeatResultLine type={official.type} district={official.district} />}
        <OfficeLine o={official} place={{ state }} />
      </li>
    );
  }
  return (
    <li className="card">
      <Seat parts={stateOfficeParts(official, state)} />
      <Portrait className="member-photo small" size="small" party={official.party} src={official.image} alt={official.name} width="60" height="73" loading="lazy" referrerPolicy="no-referrer" />
      <h3><Link to={statePersonPath(official.id)}>{official.name}</Link></h3>
      <p className="meta">
        {/* The compact list has no portrait, so the party goes here, as in the rows below it. */}
        {official.party && <span className="compact-party"><PartyName party={official.party} label={official.party} />{official.start_date && " · "}</span>}
        {official.start_date && <>{tr("In this office since", "En este cargo desde el")} {date(official.start_date)}</>}
      </p>
      <OfficeLine o={official} place={{ state }} />
      {official.phone && <p className="fine card-phone"><a href={`tel:${official.phone.replace(/[^\d+]/g, "")}`}>{official.phone}</a></p>}
    </li>
  );
}

// A legislative district of the address with nobody listed in Open States: a vacancy, or a new member
// not added yet. The district is shown only when it's a plain number ("10"), as the key is normalized.
export function EmptySeatCard({ seat, state }) {
  const district = /^\d+$/.test(seat.key) ? seat.key : null;
  return (
    <li className="card pending">
      <Seat parts={stateOfficeParts({ type: seat.type, district }, state)} />
      <p>{tr("No one is listed in this seat right now. It may be vacant, or a new member hasn't been added yet.", "Nadie figura en este escaño en este momento. Puede estar vacante, o aún no se ha agregado a un nuevo miembro.")}</p>
      <OfficeLine o={{ type: seat.type }} place={{ state }} />
    </li>
  );
}

// The same offices as a compact list for the state page (#85: it showed 4 of 8 statewide offices).
// Same seat rule as the cards: from seat_change_by, the certified winner, or "being updated".
export function ExtraStatewideList({ state }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    if (state !== "CA") return;
    fetch(`/data/state/${state.toLowerCase()}-statewide.json`).then((r) => (r.ok ? r.json() : null)).then(setData).catch(() => {});
  }, [state]);
  if (!data) return null;
  const today = new Date().toISOString().slice(0, 10);
  const updating = data.seat_change_by && data.seat_change_by <= today;
  const holder = (x) => (updating && x.next ? { ...x, ...x.next } : updating ? null : x);
  const who = (x, url) => (x ? <a href={url} rel="noopener">{x.name}</a> : <span className="fine">{tr("being updated", "en actualización")}</span>);
  return <>
    {data.offices.map((o) => <li key={o.office}>{tr(o.title[0], o.title[1])}: {who(holder(o), o.website)}</li>)}
    {(data.boe?.members ?? []).map((m) => <li key={`boe-${m.district}`}>{tr(`${data.boe.title[0]}, District ${m.district}`, `${data.boe.title[1]}, Distrito ${m.district}`)}: {who(holder(m), data.boe.website)}</li>)}
  </>;
}

// California statewide offices that Open States doesn't list, from /data/state/ca-statewide.json.
// Same card layout; the name links to the office's own website (there's no person page).
export function ExtraStatewideCards({ state, boe = [] }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    if (state !== "CA") return;
    fetch(`/data/state/${state.toLowerCase()}-statewide.json`).then((r) => (r.ok ? r.json() : null)).then(setData).catch(() => {});
  }, [state]);
  if (!data) return null;
  const today = new Date().toISOString().slice(0, 10);
  const updating = data.seat_change_by && data.seat_change_by <= today;
  // From seat_change_by, a seat shows its certified winner ("next") if the file has one; otherwise
  // the "being updated" card (#85).
  const holder = (x) => (updating && x.next ? { ...x, ...x.next, next: null, pending: false } : { ...x, pending: updating });
  const boeCards = (data.boe?.members ?? []).filter((m) => boe.includes(m.district)).map(holder).map((m) => {
    const seat = <Seat parts={[tr(`${stateName(state)} ${data.boe.title[0]}`, `${data.boe.title[1]} de ${stateName(state)}`), tr(`District ${m.district}`, `Distrito ${m.district}`)]} />;
    return m.pending ? (
      <li key={`boe-${m.district}`} className="card pending">
        {seat}
        <p>{tr(`A new term began on ${date(data.seat_change_by)}. Information for this office is being updated.`, `Un nuevo período comenzó el ${date(data.seat_change_by)}. La información de este cargo se está actualizando.`)}</p>
        <OfficeLine o={{ boe: true }} place={{ state }} />
      </li>
    ) : (
      <li key={`boe-${m.district}`} className="card">
        {seat}
        <h3><a href={data.boe.website} rel="noopener">{m.name}</a></h3>
        <p className="meta">
          <PartyName party={m.party} label={m.party} />
          {m.start_date && <> · {tr("In this office since", "En este cargo desde el")} {date(m.start_date)}</>}
        </p>
        <OfficeLine o={{ boe: true }} place={{ state }} />
      </li>
    );
  });
  return [...data.offices.map(holder).map((o) => (
    o.pending ? (
      <li key={o.office} className="card pending">
        <Seat parts={[tr(o.title[0], o.title[1]), stateName(state)]} />
        <p>{tr(`A new term began on ${date(data.seat_change_by)}. Information for this office is being updated.`, `Un nuevo período comenzó el ${date(data.seat_change_by)}. La información de este cargo se está actualizando.`)}</p>
        <OfficeLine o={{ office: o.office }} place={{ state }} />
      </li>
    ) : (
      <li key={o.office} className="card">
        <Seat parts={[tr(o.title[0], o.title[1]), stateName(state)]} />
        <h3><a href={o.website} rel="noopener">{o.name}</a></h3>
        <p className="meta">
          {o.nonpartisan ? tr("Nonpartisan office", "Cargo no partidista") : <><PartyName party={o.party} label={o.party} /></>}
          {o.start_date && <> · {tr("In this office since", "En este cargo desde el")} {date(o.start_date)}</>}
        </p>
        <OfficeLine o={{ office: o.office }} place={{ state }} />
      </li>
    )
  )), ...boeCards];
}
