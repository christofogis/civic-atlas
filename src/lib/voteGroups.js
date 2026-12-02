// Within one position, members grouped by party: the party with more members on that side first
// (a tie goes alphabetically by party name), names alphabetical within each party.
export function partyGroups(list) {
  const by = new Map();
  for (const r of list) {
    const k = r.party_at_vote || "Other";
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(r);
  }
  for (const v of by.values()) v.sort((a, b) => String(a.last_name ?? a.name).localeCompare(String(b.last_name ?? b.name)) || a.name.localeCompare(b.name));
  return [...by.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
}
