import { partyTag, partyName, partyBadge } from "../lib/format.js";

// Party as a small badge: the letter always shows, so the color is a reading aid, not the meaning.
// D blue, R red, independents and others neutral grey. Used on names only. Every badge on the site
// comes from this file (letters and colors from partyBadge in lib/format.js).
export const partyClass = (party) => `party party-${partyBadge(party)?.kind ?? "other"}`;

// The letter alone ("D"), for a name whose seat is already shown; the full party name on hover.
// Takes federal names ("Democrat"), state ones ("Democratic-Farmer-Labor") or printed ones ("Dem").
export function PartyBadge({ party }) {
  const b = partyBadge(party);
  if (!b) return null;
  return <span className={partyClass(party)} title={partyName(party)}>{b.letter}</span>;
}

// "D-CA-12" style tag for a member: { party, state, district, chamber }.
export function PartyTag({ p }) {
  if (!p?.party) return null;
  return <span className={partyClass(p.party)} title={partyName(p.party)}>{partyTag(p)}</span>;
}

// The party as its letter badge followed by its name ("D Democrat"), the same pattern as state
// officials' cards, so every level reads alike. `label` is the name as the source printed it
// (e.g. "Dem" on California's results), shown instead of the site's own name for the party.
export function PartyName({ party, label }) {
  const b = partyBadge(party);
  if (!b) return null;
  return <span className="party-name"><span className={partyClass(party)} aria-hidden="true">{b.letter}</span> {label ?? partyName(party)}</span>;
}
