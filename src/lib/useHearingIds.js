import { useEffect, useState } from "react";
import { db } from "./db.js";
import { matchMeetings } from "./meetingMatch.js";

// For scheduled events (rows of upcoming_events), the /hearing/:id each one goes to when a meeting
// record exists for it: a Map of event_id -> meeting id. One small query for the events' date range.
export function useHearingIds(events) {
  const [ids, setIds] = useState(new Map());
  const key = events.map((e) => e.event_id).join("|");
  useEffect(() => {
    const dated = events.filter((e) => e.kind !== "floor" && e.event_date);
    if (!dated.length) { setIds(new Map()); return; }
    const days = dated.map((e) => e.event_date).sort();
    const from = new Date(`${days[0]}T00:00:00Z`); from.setUTCDate(from.getUTCDate() - 1);
    const to = new Date(`${days.at(-1)}T00:00:00Z`); to.setUTCDate(to.getUTCDate() + 2);
    let live = true;
    db.from("committee_meetings").select("event_id,chamber,meeting_at,committee_ids")
      .gte("meeting_at", from.toISOString()).lte("meeting_at", to.toISOString()).order("meeting_at").limit(500)
      .then(({ data }) => { if (live) setIds(matchMeetings(dated, data ?? [])); }, () => {});
    return () => { live = false; };
  }, [key]);
  return ids;
}
