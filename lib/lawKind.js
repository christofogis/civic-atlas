// Which bills only name something, mint a coin or medal, or fill a board seat, read from the title by a
// fixed rule (Methods, "How the day's bills are grouped"). The same for every bill, sponsor and party. It
// says what the title says, never that a bill matters less; a bill whose title doesn't fit stays in the
// main list (S. 2682 names a medical center, but its title doesn't start that way).
const NAMING = [
  /^(?:a (?:bill|joint resolution) )?to (?:re)?(?:designate|name|rename|redesignate)\b(?!.*affiliated area)/i,
  /\bcommemorative coins?\b/i,
  /\bcongressional gold medal\b/i,
  /\b(?:re)?appointment of .+ as a citizen regent\b/i,
];
export const isNaming = (b) => NAMING.some((re) => [b?.title, b?.name, b?.short_title].some((t) => re.test(String(t ?? "").trim())));

// Groups for a list of bills on one day: passed with a recorded vote in at least one chamber; passed
// without one (voice vote or unanimous consent); names, coins, medals and board seats.
export const LAW_GROUPS = ["recorded", "unrecorded", "naming"];
export const lawGroup = (b, hasRecordedVote) => (isNaming(b) ? "naming" : hasRecordedVote ? "recorded" : "unrecorded");

// Alphabetical by the name shown, ignoring a leading quote or article.
const key = (s) => String(s ?? "").replace(/^["'“‘]|^(?:a|an|the)\s+/i, "").toLowerCase();
export const byName = (name) => (a, z) => key(name(a)).localeCompare(key(name(z)));
