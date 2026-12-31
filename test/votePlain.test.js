import { test } from "node:test";
import assert from "node:assert/strict";
import { positionPlain, positionKind, recordLabel, outcomeLine, voteCounts, clerkWordNote } from "../src/lib/votePlain.js";
import { isFinal } from "../src/lib/voteKind.js";

test("position in plain words, English", () => {
  const w = (p) => positionPlain(p, "en");
  assert.equal(w("Yea"), "Voted Yes");
  assert.equal(w("Aye"), "Voted Yes");
  assert.equal(w("Nay"), "Voted No");
  assert.equal(w("No"), "Voted No");
  assert.equal(w("Not Voting"), "Didn't vote");
  assert.equal(w("Present"), "Voted Present");
  assert.equal(w("Guilty"), "Voted Guilty");
  assert.equal(w("Not Guilty"), "Voted Not Guilty");
  assert.equal(w("Johnson (LA)"), "Voted for Johnson (LA)");
  assert.equal(w(null), null);
  assert.equal(w(""), null);
});

test("position in plain words, Spanish", () => {
  const w = (p) => positionPlain(p, "es");
  assert.equal(w("Yea"), "Votó Sí");
  assert.equal(w("Nay"), "Votó No");
  assert.equal(w("Not Voting"), "No votó");
  assert.equal(w("Present"), "Votó Presente");
  assert.equal(w("Johnson (LA)"), "Votó por Johnson (LA)");
});

test("record labels: Spanish translates, English keeps the clerk's word; clerk's word stays available", () => {
  assert.equal(recordLabel("Yea", "es"), "Sí");
  assert.equal(recordLabel("Aye", "es"), "Sí");
  assert.equal(recordLabel("Nay", "es"), "No");
  assert.equal(recordLabel("Not Voting", "es"), "No votó");
  assert.equal(recordLabel("Yea", "en"), "Yea");
  assert.equal(clerkWordNote("Nay", "es"), "en inglés: Nay");
  assert.equal(clerkWordNote("Nay", "en"), "Clerk's word: Nay");
  assert.equal(positionKind("Not Voting"), "absent");
});

const senate = (result, extra = {}) => ({ chamber: "senate", question: "On the Resolution", result, yea_total: 51, nay_total: 43, ...extra });

test("outcome with tally, English and Spanish", () => {
  assert.equal(outcomeLine(senate("Resolution Agreed to"), "en").text, "Passed 51–43");
  assert.equal(outcomeLine(senate("Resolution Agreed to"), "es").text, "Aprobado 51–43");
  assert.equal(outcomeLine(senate("Joint Resolution Rejected", { yea_total: 45, nay_total: 50 }), "en").text, "Failed 45–50");
  assert.equal(outcomeLine(senate("Joint Resolution Rejected", { yea_total: 45, nay_total: 50 }), "es").text, "Rechazado 45–50");
  assert.equal(outcomeLine({ chamber: "house", question: "On Passage", result: "Passed", yea_total: 354, nay_total: 66 }, "en").text, "Passed 354–66");
});

test("nominations say confirmed; unreadable results keep the clerk's word", () => {
  const nom = { chamber: "senate", question: "On the Nomination", result: "Nomination Confirmed", yea_total: 52, nay_total: 46 };
  assert.equal(outcomeLine(nom, "en").text, "Confirmed 52–46");
  assert.equal(outcomeLine({ ...nom, result: "Nomination Rejected" }, "es").text, "No confirmado 52–46");
  const speaker = { chamber: "house", question: "Election of the Speaker", result: "Johnson" };
  const o = outcomeLine(speaker, "en");
  assert.equal(o.word, "Johnson");
  assert.equal(o.translated, false);
});

test("Senate tally comes from the result text when totals are missing", () => {
  assert.equal(outcomeLine({ chamber: "senate", question: "On Passage of the Bill", result: "Bill Passed (62-33)" }, "en").text, "Passed 62–33");
});

test("counts: roll calls, final votes, missed", () => {
  const rows = [
    { question: "On Passage", position: "Yea" },
    { question: "On the Nomination", position: "Nay" },
    { question: "On the Cloture Motion", position: "Not Voting" },
    { question: "On the Amendment", position: "Present" },
  ];
  assert.deepEqual(voteCounts(rows, isFinal), { rollCalls: 4, finalVotes: 2, missed: 1 });
});

test("a vote that failed with more yes than no says what it needed (#63)", () => {
  assert.equal(outcomeLine({ chamber: "house", question: "On Motion to Suspend the Rules and Pass", result: "Failed", yea_total: 217, nay_total: 206 }, "en").need, "needed two-thirds");
  assert.equal(outcomeLine({ chamber: "senate", question: "On the Cloture Motion", required: "3/5", result: "Cloture Motion Rejected", yea_total: 56, nay_total: 42 }, "en").need, "needed 60");
  assert.equal(outcomeLine({ chamber: "house", question: "On Passage", result: "Failed", yea_total: 200, nay_total: 215 }, "en").need, null);
});
