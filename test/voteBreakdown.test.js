import test from "node:test";
import assert from "node:assert/strict";
import { partyGroups } from "../src/lib/voteGroups.js";

test("partyGroups: larger party first, names alphabetical within", () => {
  const g = partyGroups([
    { bioguide_id: "1", name: "Zed D", last_name: "Zed", party_at_vote: "Democrat" },
    { bioguide_id: "2", name: "Amy R", last_name: "Amy", party_at_vote: "Republican" },
    { bioguide_id: "3", name: "Bob R", last_name: "Bob", party_at_vote: "Republican" },
    { bioguide_id: "4", name: "Al D", last_name: "Al", party_at_vote: "Democrat" },
    { bioguide_id: "5", name: "Cy R", last_name: "Cy", party_at_vote: "Republican" },
  ]);
  assert.deepEqual(g.map(([p, l]) => [p, l.map((r) => r.last_name)]), [["Republican", ["Amy", "Bob", "Cy"]], ["Democrat", ["Al", "Zed"]]]);
});
