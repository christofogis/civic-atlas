import { test } from "node:test";
import assert from "node:assert/strict";
import { GLOSSARY, GLOSSARY_GROUPS, GLOSSARY_SEE } from "../src/lib/glossary.js";

const words = (s) => s.trim().split(/\s+/).length;
// A second sentence starts after ". ", "; " is fine (one sentence, two clauses).
const sentences = (s) => s.split(/(?<=[.!?])\s+(?=[\p{Lu}¿¡])/u).length;

test("every term has a one-sentence simple version in English and Spanish, within length limits", () => {
  for (const [id, g] of Object.entries(GLOSSARY)) {
    for (const k of ["simple", "simple_es"]) {
      assert.equal(typeof g[k], "string", `${id}.${k} missing`);
      assert.ok(g[k].length > 20, `${id}.${k} too short`);
      assert.match(g[k], /\.$/, `${id}.${k} should end with a period`);
      assert.equal(sentences(g[k]), 1, `${id}.${k} should be one sentence`);
    }
    assert.ok(words(g.simple) <= 25, `${id}.simple has ${words(g.simple)} words (max 25)`);
    // Spanish runs about a fifth longer than English for the same sentence.
    assert.ok(words(g.simple_es) <= 32, `${id}.simple_es has ${words(g.simple_es)} words (max 32)`);
    assert.ok(g.simple.length < g.text.length || words(g.text) <= 25, `${id}: simple should be shorter than the full text`);
  }
});

test("simple versions use no judging words", () => {
  const judging = /\b(extreme|radical|controversial|partisan|bipartisan|obstruct\w*|abuse\w*|loophole|dangerous|unfair|good|bad|important)\b/i;
  for (const [id, g] of Object.entries(GLOSSARY)) assert.doesNotMatch(g.simple, judging, id);
});

test("anchors are unique and don't clash with topic anchors", () => {
  const ids = Object.keys(GLOSSARY);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z][a-z-]*$/, id);
  const groupAnchors = GLOSSARY_GROUPS.map((g) => `g-${g.id}`);
  assert.equal(new Set(groupAnchors).size, groupAnchors.length);
  for (const a of groupAnchors) assert.ok(!ids.includes(a), a);
});

test("every term is in exactly one topic group", () => {
  const listed = GLOSSARY_GROUPS.flatMap((g) => g.ids);
  assert.equal(new Set(listed).size, listed.length, "a term is listed twice");
  assert.deepEqual([...listed].sort(), Object.keys(GLOSSARY).sort());
  for (const g of GLOSSARY_GROUPS) { assert.equal(g.title.length, 2); assert.ok(g.ids.length); }
});

test("See it links point at a known place or a limit-1 lookup", () => {
  for (const [id, s] of Object.entries(GLOSSARY_SEE)) {
    assert.ok(GLOSSARY[id], `${id} isn't a glossary term`);
    const kinds = ["to", "vote", "law"].filter((k) => s[k]);
    assert.equal(kinds.length, 1, id);
    if (s.to) assert.match(s.to, /^\/[a-z-]*(#[a-z0-9-]+)?$/, id);
    if (s.to && !s.to.startsWith("/constitution")) assert.equal(s.label?.length, 2, `${id} needs a label pair`);
  }
});
