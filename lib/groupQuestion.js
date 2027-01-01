// The Senate's group ("en bloc") nomination votes print every nomination number in the question: "On the
// Nomination PN1479-14 and PN1430-8 and …", up to 107 of them (#110). In lists, a question with more than three
// is cut after the first number and the rest are counted; the vote page prints it in full. One rule for every
// vote. Returns { head, more }, or null when the question is shown as printed.
const PN = /PN\d+(?:-\d+)?/g;
export function groupQuestion(question) {
  const q = String(question ?? "");
  const all = q.match(PN) ?? [];
  if (all.length <= 3 || !/PN\d+(?:-\d+)? and PN\d/.test(q)) return null;
  return { head: q.slice(0, q.indexOf(all[0]) + all[0].length), more: all.length - 1 };
}

// The same as one line of English, for the news feeds.
export function questionLine(question) {
  const g = groupQuestion(question);
  return g ? `${g.head} and ${g.more} more nominations` : String(question ?? "");
}
