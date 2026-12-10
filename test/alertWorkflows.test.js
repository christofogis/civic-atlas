import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// workflow_run matches on the exact workflow `name:`; a mismatch means a failed job opens no issue.
const DIR = new URL("../.github/workflows/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".yml"));
const nameOf = (f) => readFileSync(new URL(f, DIR), "utf8").match(/^name:\s*(.+?)\s*$/m)?.[1];
const names = new Map(files.map((f) => [f, nameOf(f)]));

// Workflows that are not data jobs, or that must not alert on their own.
const EXCLUDED = new Set(["alert-on-failure.yml", "probe.yml", "screenshots.yml", "smoke.yml", "lighthouse.yml"]);

const listed = (() => {
  const txt = readFileSync(new URL("alert-on-failure.yml", DIR), "utf8");
  const block = txt.match(/workflows:\n((?:\s+- .*\n)+)/)[1];
  return block.split("\n").filter(Boolean).map((l) => l.replace(/^\s*-\s*/, "").trim());
})();

test("every workflow listed in alert-on-failure.yml exists by exact name", () => {
  const all = new Set(names.values());
  for (const n of listed) assert.ok(all.has(n), `"${n}" matches no workflow name`);
  assert.equal(new Set(listed).size, listed.length, "duplicate entry");
});

test("every ingest-*/build-* workflow is listed (others need an explicit exclusion)", () => {
  for (const [f, n] of names) {
    if (EXCLUDED.has(f)) continue;
    assert.ok(listed.includes(n), `${f} ("${n}") is not in alert-on-failure.yml`);
  }
});
