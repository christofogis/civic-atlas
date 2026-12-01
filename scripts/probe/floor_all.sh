#!/usr/bin/env bash
# Dry run of the floor-debates reader over every 119th Congress passage vote, for coverage numbers
# and a cost estimate. Public read-only key; writes nothing to the database.
set -euo pipefail
export SUPABASE_URL=https://fkbzxaoeyrtzviyfzulq.supabase.co
export SUPABASE_READ_KEY=sb_publishable_M_uX1gyqB4R-7cqapPLdTQ_D4lbhVdT   # the public publishable key (read-only under RLS)
node scripts/ingest/floor-debates.mjs --dry-run --out /tmp/floor-dry.json
node -e '
const { debates, statements } = JSON.parse(require("fs").readFileSync("/tmp/floor-dry.json", "utf8"));
const by = (xs, f) => xs.reduce((a, x) => { const k = f(x); a[k] = (a[k] ?? 0) + 1; return a; }, {});
console.log("debates by chamber/status", by(debates, (d) => d.chamber + " " + d.status));
const found = debates.filter((d) => d.status === "found");
const have = new Set(statements.map((s) => s.vote_id + "|" + s.party));
const sides = found.flatMap((d) => d.sides.map((p) => ({ d, p, ok: have.has(d.vote_id + "|" + p) })));
console.log("sides covered by chamber/party", by(sides, (x) => `${x.d.chamber} ${x.p} ${x.ok ? "found" : "missing"}`));
console.log("statements by how", by(statements, (s) => s.chamber + " " + s.selected_by));
const chars = statements.reduce((a, s) => a + s.text.length, 0);
const words = statements.map((s) => s.word_count).sort((a, z) => a - z);
console.log("statements", statements.length, "chars", chars, "median words", words[Math.floor(words.length / 2)], "max", words.at(-1), "over 8000 words", words.filter((w) => w > 8000).length);
'
