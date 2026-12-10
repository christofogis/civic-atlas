// search_votes() in SQL (supabase/migrations/20261209000400_vote_search.sql), checked against a tiny
// fixture. Needs a scratch Postgres: set VOTE_SEARCH_PG="-h /tmp/pgt -p 54399 -U postgres" (psql
// connection flags, no database). Skipped otherwise, so `npm test` needs no database.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const flags = process.env.VOTE_SEARCH_PG;
const skip = flags ? false : "set VOTE_SEARCH_PG to run against a scratch Postgres";
const psql = (sql, db = "postgres") => execFileSync("psql", [...flags.split(/\s+/), "-d", db, "-v", "ON_ERROR_STOP=1", "-q", "-At", "-F", "|", "-c", sql], { encoding: "utf8" }).trim();
const run = (db, file) => execFileSync("psql", [...flags.split(/\s+/), "-d", db, "-v", "ON_ERROR_STOP=1", "-q", "-f", file], { encoding: "utf8" });

test("search_votes: filters, newest first, escaping, paging", { skip }, () => {
  psql("drop database if exists vote_search_test");
  psql("create database vote_search_test");
  run("vote_search_test", "test/sql/vote_search.sql");
  run("vote_search_test", "supabase/migrations/20261209000400_vote_search.sql");
  const ids = (args) => psql(`select vote_id from search_votes(${args})`, "vote_search_test").split("\n").filter(Boolean);
  // Newest first across both chambers.
  assert.deepEqual(ids(""), ["house-119-1-7", "house-119-1-6", "senate-119-1-4", "senate-119-1-3", "house-119-1-2", "house-119-1-1", "house-118-2-5"]);
  assert.deepEqual(ids("p_chamber => 'senate'"), ["senate-119-1-4", "senate-119-1-3"]);
  assert.deepEqual(ids("p_congress => 118::smallint"), ["house-118-2-5"]);
  // Dates are Washington days, both ends included: roll 1 was 10 p.m. on Jan 1 in Washington.
  assert.deepEqual(ids("p_from => '2026-01-01', p_to => '2026-01-01'"), ["house-119-1-1"]);
  assert.deepEqual(ids("p_from => '2026-01-03', p_to => '2026-01-04'"), ["senate-119-1-4", "senate-119-1-3", "house-119-1-2"]);
  // Results grouped by the clerk's words; "Not Well Taken" is a failure, "Guilty" is neither.
  assert.deepEqual(ids("p_outcome => 'passed'"), ["senate-119-1-4", "house-119-1-2", "house-119-1-1"]);
  assert.deepEqual(ids("p_outcome => 'failed'"), ["house-119-1-7", "senate-119-1-3", "house-118-2-5"]);
  // Policy area, from the bill.
  assert.deepEqual(ids("p_area => 'Agriculture and Food'"), ["house-119-1-2", "house-119-1-1"]);
  // Words: every word, in the question, description, document name or the bill's title; wildcards are literal.
  assert.deepEqual(ids("p_q => 'farm passage'"), ["house-119-1-1"]);
  assert.deepEqual(ids("p_q => 'farm nomination'"), []);
  assert.deepEqual(ids("p_q => 'farm table'"), ["house-119-1-2"]);
  assert.deepEqual(ids("p_q => 'big farm'"), ["house-119-1-2", "house-119-1-1"]);
  assert.deepEqual(ids("p_q => '100% things_'"), ["senate-119-1-3"]);
  assert.deepEqual(ids("p_q => '%'"), ["senate-119-1-3"]);   // only the title that has a literal %, not every row
  assert.deepEqual(ids("p_q => 'th_ngs'"), []);
  assert.deepEqual(ids("p_q => 'pn1'"), ["senate-119-1-4"]);
  // Paging and the total.
  assert.deepEqual(ids("p_limit => 2, p_offset => 1"), ["house-119-1-6", "senate-119-1-4"]);
  assert.equal(psql("select distinct total_count from search_votes(p_limit => 2)", "vote_search_test"), "7");
  assert.equal(psql("select count(*) from search_votes(p_limit => 100000)", "vote_search_test"), "7");
});
