import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { db } from "../lib/db.js";
import { date, shortCommittee, stateName } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { clockText } from "../lib/etClock.js";
import { LINK } from "../lib/linkText.js";
import { comparePath, committeePath, hearingPath, membersPath } from "../lib/paths.js";
import { useHearingIds } from "../lib/useHearingIds.js";
import MemberLink from "./MemberLink.jsx";
import SectionCard from "./SectionCard.jsx";

const plusDays = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

// Where to go next from a member's page: the next seven days in their committees, the rest of their
// state's delegation, and a comparison. The same three things for every member.
export default function MemberRelated({ bioguide, state, committeeIds }) {
  const [events, setEvents] = useState(null);
  const [senators, setSenators] = useState(null);
  const [total, setTotal] = useState(null);
  const key = committeeIds.join(",");

  useEffect(() => {
    if (!committeeIds.length) { setEvents([]); return; }
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
    db.from("upcoming_events").select("event_id,chamber,kind,event_date,event_time,committee_id,committee_name,title,status,source_url")
      .in("committee_id", committeeIds).gte("event_date", today).lte("event_date", plusDays(today, 7))
      .order("event_date").limit(8)
      .then(({ data }) => setEvents(data ?? []), () => setEvents([]));
  }, [key]);
  useEffect(() => {
    if (!state) return;
    db.from("member_directory").select("bioguide_id,name,party,chamber,state,district").eq("state", state).eq("chamber", "senate").eq("serving", true).limit(2)
      .then(({ data }) => setSenators(data ?? []), () => setSenators([]));
    db.from("member_directory").select("*", { count: "exact", head: true }).eq("state", state).eq("serving", true)
      .then((r) => setTotal(r.count ?? null), () => {});
  }, [state]);
  const hearingIds = useHearingIds(events ?? []);

  return (
    <SectionCard className="related" title={tr("Related", "Relacionado")}>
      {events && events.length > 0 && (
        <>
          <h3 className="small">{tr("Next seven days in their committees", "Los próximos siete días en sus comités")}</h3>
          <ul className="plain">
            {events.map((e) => (
              <li key={e.event_id}>
                <strong>{date(e.event_date)}</strong>{e.event_time && <> {tr(e.event_time, clockText(e.event_time))}</>} · <Link to={committeePath(e.committee_id)}>{shortCommittee(e.committee_name)}</Link>
                {": "}<span className="clamp2">{hearingIds.get(e.event_id) ? <Link to={hearingPath(hearingIds.get(e.event_id))}>{e.title}</Link> : <a href={e.source_url}>{e.title}</a>}</span>
                {e.status && e.status !== "Scheduled" && <strong> ({e.status})</strong>}
              </li>
            ))}
          </ul>
          <p className="fine"><Link to="/week#committees">{tr(...LINK.committeeCalendar)}</Link></p>
        </>
      )}
      {state && (
        <>
          <h3 className="small">{tr(`Delegation from ${stateName(state)}`, `Delegación de ${stateName(state)}`)}</h3>
          <p>
            {senators?.map((s, i) => <span key={s.bioguide_id}>{i ? "; " : ""}{s.bioguide_id === bioguide ? s.name : <MemberLink p={s} withTag />}</span>)}
            {senators?.length > 0 && " · "}
            <Link to={membersPath({ state })}>{total ? tr(`All ${total} members from ${stateName(state)}`, `Los ${total} miembros de ${stateName(state)}`) : tr(`All members from ${stateName(state)}`, `Todos los miembros de ${stateName(state)}`)}</Link>
          </p>
        </>
      )}
      <p><Link to={comparePath(bioguide)}>{tr(...LINK.compare)}</Link></p>
    </SectionCard>
  );
}
