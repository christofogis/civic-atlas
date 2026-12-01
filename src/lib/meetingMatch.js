// Which committee meeting record (the /hearing/:id page) goes with a scheduled event.
// A scheduled event (upcoming_events) and a meeting record (committee_meetings) come from different
// feeds, so their IDs differ. House events carry the House's own meeting ID, the same one Congress.gov
// uses ("house-meeting-118456" is meeting 118456). For a Senate event the committee and the day are
// compared, and a match is made only when exactly one meeting of that committee falls on that day;
// with more than one, nothing is linked rather than guessing.
const dayOf = (ts) => (ts ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(ts)) : "");
const parent = (id) => (id ? String(id).slice(0, 4) : null);

export function matchMeetings(events, meetings) {
  const byId = new Map(meetings.map((m) => [String(m.event_id), m]));
  const out = new Map();
  for (const e of events) {
    const house = /^house-meeting-(\d+)$/.exec(e.event_id);
    if (house && byId.has(house[1])) { out.set(e.event_id, house[1]); continue; }
    if (e.chamber !== "senate" || !e.committee_id) continue;
    const same = meetings.filter((m) => m.chamber === "senate" && dayOf(m.meeting_at) === e.event_date
      && (m.committee_ids ?? []).some((c) => c === e.committee_id || parent(c) === parent(e.committee_id)));
    if (same.length === 1) out.set(e.event_id, String(same[0].event_id));
  }
  return out;
}
