import { test } from "node:test";
import assert from "node:assert/strict";
import { houseRoll } from "../scripts/ingest/votes.mjs";
const err = () => { throw Object.assign(new Error("HTTP 500"), { status: 500 }); };
const read = (have) => async (n) => (have.includes(n) ? `roll ${n}` : err());
const url = (n) => n;
test("a Clerk error past the last roll call ends the list; a gap or outage fails the run", async () => {
  assert.equal(await houseRoll(url, 362, 362, read([362])), "roll 362");
  assert.equal(await houseRoll(url, 363, 362, read([362])), null);
  await assert.rejects(houseRoll(url, 360, 362, read([])));       // stored before, unreadable now: outage
  await assert.rejects(houseRoll(url, 363, 362, read([364])));    // a real gap
});
