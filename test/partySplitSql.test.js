// The party-split rule in SQL (supabase/migrations/20261201000700_party_split_votes.sql), checked
// against a tiny fixture. Needs a scratch Postgres: set PARTY_SPLIT_PG="-h /tmp/pgt -p 54399 -U postgres"
// (psql connection flags, no database). Skipped otherwise, so `npm test` needs no database.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const flags = process.env.PARTY_SPLIT_PG;
const skip = flags ? false : "set PARTY_SPLIT_PG to run against a scratch Postgres";
const psql = (sql, db = "postgres") => execFileSync("psql", [...flags.split(/\s+/), "-d", db, "-v", "ON_ERROR_STOP=1", "-q", "-At", "-F", "|", "-c", sql], { encoding: "utf8" }).trim();
const run = (db, file) => execFileSync("psql", [...flags.split(/\s+/), "-d", db, "-v", "ON_ERROR_STOP=1", "-q", "-f", file], { encoding: "utf8" });

test("party-split rule: sides, independents, Not Voting and Present", { skip }, () => {
  psql("drop database if exists party_split_test");
  psql("create database party_split_test");
  run("party_split_test", "test/sql/party_split.sql");
  run("party_split_test", "supabase/migrations/20261201000700_party_split_votes.sql");
  const d = (sql) => psql(sql, "party_split_test");
  const list = (m) => d(`select vote_id||':'||party_yes||'-'||party_no from member_party_split('${m}', 119::smallint)`).split("\n").filter(Boolean);
  const sum = (m) => d(`select compared_party||','||split_votes||','||differed||','||not_counted from member_party_split_summary('${m}', 119::smallint)`);

  // Only votes where most Democrats and most Republicans took opposite sides (a 2-2 party is not "most").
  assert.equal(d("select count(*) from vote_party_sides"), "3");
  // A Democrat who voted the other way on both split votes; newest first, with the Democratic counts.
  assert.deepEqual(list("D4"), ["house-119-1-3:1-2", "house-119-1-1:3-1"]);
  assert.equal(sum("D4"), "Democrat,2,2,0");
  // A Republican differed only on the vote they split from their party; counts are the Republican side's.
  assert.deepEqual(list("R1"), ["house-119-1-1:1-3"]);
  assert.equal(sum("R1"), "Republican,2,1,0");
  // Not Voting / Present are never "differed": a member who didn't vote has the vote counted separately.
  assert.deepEqual(list("D1"), []);
  assert.equal(sum("D1"), "Democrat,1,0,1");
  // Independent who caucuses with Democrats is compared with the Democratic side.
  assert.deepEqual(list("I1"), ["house-119-1-1:3-1"]);
  assert.equal(sum("I1"), "Democrat,2,1,0");
  // Independent with no caucus: the side voted with more often (a tie goes to the Democratic side).
  assert.deepEqual(list("I2"), ["house-119-1-3:1-2"]);
  assert.equal(sum("I2"), "Democrat,2,1,0");
  // Another Congress is a separate list: D4 voted with the Democratic side there.
  assert.equal(d("select count(*) from member_party_split('D4', 118::smallint)"), "0");
  assert.equal(d("select split_votes||','||differed from member_party_split_summary('D4', 118::smallint)"), "1,0");
});
