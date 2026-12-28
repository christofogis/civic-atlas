import { useEffect, useState } from "react";
import LocalMeetings from "./LocalMeetings.jsx";
import { Link } from "react-router-dom";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { councilParts, councilRole, countyEs, loadLocal, loadMinutes, officeName, roleName, rolesCurrent, seatUpdating, supervisorParts, termEnded } from "../lib/local.js";
import Seat from "./Seat.jsx";
import SupervisorRecord from "./SupervisorRecord.jsx";
import OfficeLine from "./OfficeLine.jsx";
import { supervisorAnchor, councilAnchor } from "../lib/paths.js";

// minutes: the Board's minutes as read (Orange County only); each card then shows that
// supervisor's recorded votes.
export function SupervisorCard({ s, county, minutes, localId = "ca-orange" }) {
  if (termEnded(s)) {
    return (
      <li className="card pending" id={supervisorAnchor(s.district)}>
        <Seat parts={supervisorParts(county, s.district)} />
        <p>{tr(`A new term began on ${date(s.term_end)}. Information for this seat is being updated.`, `Un nuevo período comenzó el ${date(s.term_end)}. La información de este escaño se está actualizando.`)}</p>
        <OfficeLine o={{ supervisor: true }} place={{ state: "CA" }} />
      </li>
    );
  }
  return (
    <li className="card" id={supervisorAnchor(s.district)}>
      <Seat parts={supervisorParts(county, s.district)} extra={s.role && roleName(s.role)} />
      <h3><Link to={`/local/${localId}#${supervisorAnchor(s.district)}`}>{s.name}</Link></h3>
      <p className="meta">{tr("Nonpartisan office", "Cargo no partidista")}{s.term_end && <> · {tr("term ends", "el período termina el")} {date(s.term_end)}</>} · <a href={s.website} rel="noopener">{tr("Official website", "Sitio web oficial")}</a></p>
      <OfficeLine o={{ supervisor: true }} place={{ state: "CA" }} />
      {s.phone && <p className="fine">{s.phone}</p>}
      <SupervisorRecord minutes={minutes} name={s.name} />
    </li>
  );
}

export function OfficerCard({ o, county }) {
  if (termEnded(o)) {
    return (
      <li className="card pending">
        <Seat parts={[officeName(o.office), tr(county, countyEs(county))]} />
        <p>{tr(`A new term began on ${date(o.term_end)}. Information for this office is being updated.`, `Un nuevo período comenzó el ${date(o.term_end)}. La información de este cargo se está actualizando.`)}</p>
        <OfficeLine o={{ office: o.office }} place={{ state: "CA" }} />
      </li>
    );
  }
  return (
    <li className="card">
      <Seat parts={[officeName(o.office), tr(county, countyEs(county))]} />
      <h3>{o.name}</h3>
      <p className="meta">{tr("Nonpartisan office · elected countywide", "Cargo no partidista · elegido en todo el condado")}{o.term_end && <> · {tr("term ends", "el período termina el")} {date(o.term_end)}</>}</p>
      <OfficeLine o={{ office: o.office }} place={{ state: "CA" }} />
    </li>
  );
}

export function CouncilCard({ m, city, localId = "ca-orange" }) {
  if (seatUpdating(m)) {
    return (
      <li className="card pending" id={councilAnchor(city.id, m.district)}>
        <Seat parts={councilParts(city.name, m.district)} />
        <p>{tr("This seat was on the November ballot. Information for it is being updated.", "Este escaño estuvo en la boleta de noviembre. Su información se está actualizando.")}</p>
        <OfficeLine o={{ council: true }} place={{ state: "CA", city: city.id }} />
      </li>
    );
  }
  const role = rolesCurrent(city) ? councilRole(m.role) : null;
  return (
    <li className="card" id={councilAnchor(city.id, m.district)}>
      <Seat parts={councilParts(city.name, m.district)} extra={role} />
      <h3><Link to={`/local/${localId}#${councilAnchor(city.id, m.district)}`}>{m.name}</Link></h3>
      <p className="meta">{tr("Nonpartisan office", "Cargo no partidista")} · {tr(`term ends ${m.term_end_label}`, `el período termina en ${m.term_end_label.replace("November", "noviembre de")}`)} · <a href={city.website} rel="noopener">{tr("City Council page", "Página del Concejo Municipal")}</a></p>
      {m.on_ballot && <p className="fine">{tr("On the November 3, 2026 ballot; results are being certified.", "En la boleta del 3 de noviembre de 2026; los resultados se están certificando.")}</p>}
      <OfficeLine o={{ council: true }} place={{ state: "CA", city: city.id }} />
    </li>
  );
}

// County officials in the lookup results.
export default function LocalOfficials({ local, approximate }) {
  const [data, setData] = useState(null);
  const [minutes, setMinutes] = useState(null);
  useEffect(() => { if (local?.covered) loadLocal(local.id).then(setData).catch(() => {}); }, [local]);
  useEffect(() => { if (local?.id === "ca-orange") loadMinutes().then(setMinutes); }, [local]);
  if (!local) return null;
  if (!local.covered) {
    return <p className="fine">{tr("County and city officials are on Civic Atlas for Orange County, California only, for now.", "Por ahora, los funcionarios de condado y ciudad están en Civic Atlas solo para el Condado de Orange, California.")}</p>;
  }
  if (!data) return null;
  const sup = data.supervisors.find((s) => s.district === local.supervisor_district);
  const city = local.city && data.cities?.find((c) => c.id === local.city.id);
  const otherCity = local.city && !city ? local.city : null;
  const member = city?.members.find((m) => m.district === local.city.council_district);
  const place = local.place;
  return (
    <>
      {approximate && sup && <p className="notice">{tr("The supervisor district is based on the center of this location. A full street address gives an exact match.", "El distrito de supervisor se basa en el centro de este lugar. Una dirección completa da un resultado exacto.")}</p>}
      {(city || otherCity) && (
        <>
          <h3>{tr(`City: ${(city ?? otherCity).name}`, `Ciudad: ${(city ?? otherCity).name}`)}</h3>
          {/* What the council is: on the council member's card, or here when no card is shown. */}
          {!member && <OfficeLine o={{ council: true }} place={{ state: "CA", city: city?.id }} className="level-what" />}
          {city && <ul className="cards">{member && <CouncilCard m={member} city={city} localId={local.id} />}</ul>}
          <p className="fine">
            {city && <Link to={`/local/${local.id}#${city.id}`}>{tr(`Whole ${city.name} City Council`, `Todo el Concejo Municipal de ${city.name}`)}</Link>}
            {otherCity && (otherCity.council_district
              ? tr(`This address is in City Council District ${otherCity.council_district}. ${otherCity.name}'s council members aren't listed on Civic Atlas yet.`, `Esta dirección está en el distrito ${otherCity.council_district} del concejo municipal. Los miembros del concejo de ${otherCity.name} aún no aparecen en Civic Atlas.`)
              : data.city_websites?.at_large.includes(otherCity.name)
                ? tr(`${otherCity.name} elects its council members citywide, not by district. They aren't listed on Civic Atlas yet.`, `${otherCity.name} elige a los miembros de su concejo en toda la ciudad, no por distrito. Aún no aparecen en Civic Atlas.`)
                : tr(`${otherCity.name}'s council members aren't listed on Civic Atlas yet.`, `Los miembros del concejo de ${otherCity.name} aún no aparecen en Civic Atlas.`))}
            {otherCity && data.city_websites?.cities[otherCity.name] && (
              <> {tr("The city's website lists its council, agendas and meetings: ", "El sitio web de la ciudad tiene su concejo, agendas y reuniones: ")}
                <a href={data.city_websites.cities[otherCity.name]} rel="noopener">{tr(`City of ${otherCity.name}`, `Ciudad de ${otherCity.name}`)}</a>.</>
            )}
          </p>
        </>
      )}
      {!city && !otherCity && place?.type === "unincorporated" && (
        <>
          <h3>{tr("No city government", "Sin gobierno municipal")}</h3>
          <p className="level-what">{place.name
            ? tr(`This address is in ${place.name}, an unincorporated community. It has no city council; the county Board of Supervisors makes local decisions here.`, `Esta dirección está en ${place.name}, una comunidad no incorporada. No tiene concejo municipal; la Junta de Supervisores del condado toma las decisiones locales aquí.`)
            : tr("This address is in an unincorporated area. It has no city council; the county Board of Supervisors makes local decisions here.", "Esta dirección está en una zona no incorporada. No tiene concejo municipal; la Junta de Supervisores del condado toma las decisiones locales aquí.")}</p>
        </>
      )}
      <h3>{tr(`County: ${data.county}`, `Condado: ${data.county.replace(/ County$/, "")}`)}</h3>
      <ul className="cards">
        {sup && <SupervisorCard s={sup} county={data.county} minutes={minutes} localId={local.id} />}
        {data.officers.map((o) => <OfficerCard key={o.office} o={o} county={data.county} />)}
      </ul>
      <p className="fine">
        <Link to={`/local/${local.id}`}>{tr(`All ${data.county} officials`, `Todos los funcionarios del ${countyEs(data.county)}`)}</Link>
      </p>
      <LocalMeetings data={data} city={city} count={2} level={3} />
    </>
  );
}
