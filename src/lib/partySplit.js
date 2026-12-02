// Wording for the "votes that differed from most of their party" list. Same words for every member
// and party; the counts come from member_party_split() in the database.

const adj = (p) => (p === "Democrat" ? ["Democratic", "demócrata"] : ["Republican", "republicano"]);
const plural = (p) => (p === "Democrat" ? ["Democrats", "Demócratas"] : ["Republicans", "Republicanos"]);
const member = (p) => (p === "Democrat" ? ["Democratic", "demócratas"] : ["Republican", "republicanos"]);

// The Clerk words yes and no differently by kind of vote (Yea/Nay, Aye/No); use the member's own pair.
const words = (position) => (/^(Aye|No)$/.test(position ?? "") ? ["Aye", "No"] : ["Yea", "Nay"]);

// "Democrats: 44 Yea, 3 Nay" — how the compared party's members voted on one roll call.
export function partyCounts(row, lang = "en") {
  const [yes, no] = words(row.position);
  const [en, es] = plural(row.compared_party);
  return `${lang === "es" ? es : en}: ${row.party_yes} ${yes}, ${row.party_no} ${no}`;
}

// "Voted differently from most Democratic members" — the one phrase for the heading and the rows.
export function differedPhrase(party, lang = "en") {
  const [en, es] = member(party);
  return lang === "es" ? `votó distinto de la mayoría de los miembros ${es}` : `voted differently from most ${en} members`;
}

// Which side the list compares with, in plain words; `caucus` says why for a non-Democrat/Republican member.
export function comparedSideNote(party, memberParty, lang = "en") {
  const [en, es] = adj(party);
  if (memberParty === party) return null;
  return lang === "es"
    ? `Se compara con el lado ${es}, el partido con el que este miembro votó con más frecuencia o con el que se agrupa.`
    : `Compared with the ${en} side, the party this member caucuses with or, if none is recorded, voted with more often.`;
}

// A share as a whole percent, with one decimal only where rounding would show 0% or 100% though the
// count isn't zero or all ("99.8%", not "100%" beside 2 votes that differed).
export function shareText(n, d) {
  const whole = Math.round((100 * n) / d);
  if ((whole === 100 && n < d) || (whole === 0 && n > 0)) return `${(Math.round((1000 * n) / d) / 10).toFixed(1)}%`;
  return `${whole}%`;
}

// The at-a-glance link text, in step with the "95%" it sits under: the share is 100 minus that figure.
export function seeDifferedText(withParty, total, lang = "en") {
  const n = total - withParty;
  const shown = parseFloat(shareText(withParty, total));
  const share = `${Math.round((100 - shown) * 10) / 10}%`;
  return lang === "es"
    ? `Ver el ${share} restante: ${n.toLocaleString()} ${n === 1 ? "votación" : "votaciones"} en que votó distinto`
    : `See the other ${share}: ${n.toLocaleString()} ${n === 1 ? "vote" : "votes"} that differed`;
}
