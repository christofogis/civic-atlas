// Did the other chamber replace or change a bill's text? (#53: S. 1353 was a memorial bill whose text the
// House replaced with a FISA renewal, so every page showed the memorial title.) Read from the record's
// own vote wording, by a fixed rule, the same for every bill: a passing vote in the chamber where the bill
// did not start, on passing it "as amended", or a vote agreeing to the other chamber's amendment.
// Returns the first such change { chamber, date (ET day), vote_id } or null. No reading of what the new
// text does: the page only says the text changed and links the record.
const etDay = (ts) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(ts));
const PASSED = /^(Passed|Agreed|Motion Agreed|Bill Passed|Concurred)/i;

export function textChanged(bill, votes) {
  const origin = String(bill?.bill_type ?? "").startsWith("s") ? "senate" : "house";
  const hits = (votes ?? []).filter((v) => v.voted_at && PASSED.test(String(v.result ?? "")) && (
    (v.chamber !== origin && /as amended/i.test(String(v.question ?? "")))
    || /Concur in the (House|Senate) Amendments?/i.test(`${v.question ?? ""} ${v.description ?? ""}`)
  )).sort((a, z) => String(a.voted_at).localeCompare(String(z.voted_at)));
  const first = hits.find((v) => v.chamber !== origin && /as amended/i.test(String(v.question ?? "")));
  if (first) return { chamber: first.chamber, date: etDay(first.voted_at), vote_id: first.vote_id };
  const concur = hits[0];
  if (!concur) return null;
  // Agreeing to the other chamber's amendment: the other chamber changed it before.
  return { chamber: concur.chamber === "house" ? "senate" : "house", date: null, vote_id: concur.vote_id, byConcur: true };
}
