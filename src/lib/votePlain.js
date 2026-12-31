// Plain-word labels for a roll call, for the first line of a vote row: the member's position
// ("Voted No"), and the outcome with its tally ("Passed 51–43"). The Clerk's own words (Yea, Nay,
// Not Voting, "Resolution Agreed to") are never changed in the record; they stay on the second line
// and on the vote page, and on Spanish pages each is shown with the English one beside it.
// Fixed mappings, the same for every member, party and chamber.
import { getLang } from "./lang.js";
import { outcome, voteTally, meaningKind, resultWord } from "./voteMeaning.js";

const YES = /^(Yea|Aye|Yes)$/i;
const NO = /^(Nay|No)$/i;
const ABSENT = /^Not Voting$/i;
const PRESENT = /^Present$/i;
const GUILTY = /^Guilty$/i;
const NOT_GUILTY = /^Not Guilty$/i;

// What kind of answer a recorded position is: yes | no | absent | present | guilty | not-guilty | name | null.
export function positionKind(position) {
  const p = String(position ?? "").trim();
  if (!p) return null;
  if (YES.test(p)) return "yes";
  if (NO.test(p)) return "no";
  if (ABSENT.test(p)) return "absent";
  if (PRESENT.test(p)) return "present";
  if (GUILTY.test(p)) return "guilty";
  if (NOT_GUILTY.test(p)) return "not-guilty";
  return "name"; // an election for Speaker records the name voted for
}

// "Voted No", "Didn't vote"; Spanish "Votó No", "No votó". null when there is no position.
export function positionPlain(position, lang = getLang()) {
  const es = lang === "es";
  const p = String(position ?? "").trim();
  switch (positionKind(p)) {
    case "yes": return es ? "Votó Sí" : "Voted Yes";
    case "no": return es ? "Votó No" : "Voted No";
    case "absent": return es ? "No votó" : "Didn't vote";
    case "present": return es ? "Votó Presente" : "Voted Present";
    case "guilty": return es ? "Votó Culpable" : "Voted Guilty";
    case "not-guilty": return es ? "Votó No culpable" : "Voted Not Guilty";
    case "name": return es ? `Votó por ${p}` : `Voted for ${p}`;
    default: return null;
  }
}

// A recorded word as a label in the page's language: Yea/Aye -> Sí, Nay/No -> No, Not Voting -> No votó.
// English pages keep the Clerk's word.
export function recordLabel(position, lang = getLang()) {
  const p = String(position ?? "").trim();
  if (lang !== "es") return p;
  switch (positionKind(p)) {
    case "yes": return "Sí";
    case "no": return "No";
    case "absent": return "No votó";
    case "present": return "Presente";
    case "guilty": return "Culpable";
    case "not-guilty": return "No culpable";
    default: return p;
  }
}

// Whether the Clerk's word needs showing next to the plain one: always on Spanish pages (the English
// word, "en inglés: Nay"), and on English pages when the plain wording is not the Clerk's own word.
export const clerkWordNote = (position, lang = getLang()) => {
  const p = String(position ?? "").trim();
  if (!p) return null;
  return lang === "es" ? `en inglés: ${p}` : `Clerk's word: ${p}`;
};

// The outcome in plain words with its tally: { word, tally, text, translated }.
// Passed / Failed (nominations: Confirmed / Not confirmed) from the Clerk's result wording via
// outcome(); where the wording can't be read (a Speaker election), the Clerk's result word as printed
// (translated: false, so a page can mark it as English).
export function outcomeLine(v, lang = getLang()) {
  const es = lang === "es";
  const res = outcome(v?.result);
  const tally = voteTally(v ?? {});
  const nomination = meaningKind(v ?? {}) === "nomination";
  let word;
  if (res === "passed") word = nomination ? (es ? "Confirmado" : "Confirmed") : (es ? "Aprobado" : "Passed");
  else if (res === "failed") word = nomination ? (es ? "No confirmado" : "Not confirmed") : (es ? "Rechazado" : "Failed");
  else word = resultWord(v ?? {});
  // More yes than no, yet it failed (#63): say what it needed. The threshold is the Senate's stated one, or
  // the House's rule for the question asked (suspending the rules and overriding a veto need two-thirds).
  let need = null;
  if (res === "failed" && Number(v?.yea_total) > Number(v?.nay_total)) {
    const q = String(v?.question ?? ""), t = `${v?.required ?? ""} ${v?.result ?? ""}`;
    if (/2\/3/.test(t) || /Suspend the Rules|Objections of the President/i.test(q)) need = es ? "se necesitaban dos tercios" : "needed two-thirds";
    else if (/3\/5/.test(t)) need = es ? "se necesitaban 60" : "needed 60";
  }
  return { word, tally, need, text: `${word}${tally ? ` ${tally}` : ""}`.trim(), translated: res != null };
}

// The English words of the Clerk's result, for "en inglés: ..." on Spanish pages.
export const clerkResult = (v) => String(v?.result ?? "").trim();

// How many of a member's rows are final votes, roll calls and missed ones, for "N roll calls, M final votes"
// and "Missed 29 of 959". `isFinal` is the page's own final-vote rule (src/lib/voteKind.js).
export function voteCounts(rows, isFinal) {
  const list = rows ?? [];
  return {
    rollCalls: list.length,
    finalVotes: list.filter(isFinal).length,
    missed: list.filter((v) => positionKind(v.position) === "absent").length,
  };
}
