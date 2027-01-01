import { test } from "node:test";
import assert from "node:assert/strict";
import { groupQuestion, questionLine } from "../lib/groupQuestion.js";

const many = `On the Nomination ${Array.from({ length: 103 }, (_, i) => `PN1479-${i + 1}`).join(" and ")}`;

test("a long group nomination question is cut after the first number and the rest counted", () => {
  assert.deepEqual(groupQuestion(many), { head: "On the Nomination PN1479-1", more: 102 });
  assert.equal(questionLine(many), "On the Nomination PN1479-1 and 102 more nominations");
  assert.equal(groupQuestion(many.replace("On the Nomination", "On the Motion to Reconsider")).head, "On the Motion to Reconsider PN1479-1");
});

test("the cutoff is more than three numbers", () => {
  assert.deepEqual(groupQuestion("On the Cloture Motion PN1 and PN2-1 and PN3 and PN4"), { head: "On the Cloture Motion PN1", more: 3 });
});

test("every other question is shown as printed", () => {
  for (const q of ["On the Nomination PN1429-2", "On the Nomination PN1 and PN2 and PN3", "On Passage of the Bill H.R. 1", "", null]) {
    assert.equal(groupQuestion(q), null);
    assert.equal(questionLine(q), q ?? "");
  }
});
