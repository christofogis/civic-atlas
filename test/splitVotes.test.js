import test from "node:test";
import assert from "node:assert/strict";
import { splitVotes } from "../lib/boardVotes.js";

test("splitVotes: motions with a No, Abstained or Recused line, newest first; absences alone don't count", () => {
  const minutes = { meetings: [
    { date: "2026-12-09", minutes_url: "u2", items: [
      { number: "5", text: "B", actions: [{ motion: "M", votes: { Ayes: ["Wagner", "Foley", "Sarmiento", "Chaffee"], Noes: ["Nguyen"] } }] },
      { number: "6", text: "C", actions: [{ motion: "M", votes: { Ayes: ["Wagner", "Foley", "Sarmiento", "Chaffee"], Absent: ["Nguyen"] } }] }] },
    { date: "2026-11-18", minutes_url: "u1", items: [
      { number: "2", text: "A", actions: [{ motion: "M", votes: { Ayes: ["Wagner", "Foley", "Nguyen", "Chaffee"], Abstained: ["Sarmiento"] } }] }] },
  ] };
  const s = splitVotes(minutes);
  assert.deepEqual(s.map((x) => [x.date, x.number]), [["2026-12-09", "5"], ["2026-11-18", "2"]]);
  assert.deepEqual(s[0].lines[0], ["Ayes", ["Chaffee", "Foley", "Sarmiento", "Wagner"]]);
});
