import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { LEARN_TOPICS, LEARN_SLUGS, learnTopic } from "../src/lib/learnTopics.js";
import { STATIC_PAGES } from "../lib/sitemap.js";
import { learnMeta } from "../lib/pageMeta.js";
import { getLang } from "../src/lib/lang.js";

const url = (p) => new URL(p, "https://civic-atlas-cub.pages.dev");

test("every explainer has English and Spanish title and line, and a unique slug", () => {
  assert.equal(new Set(LEARN_SLUGS).size, LEARN_SLUGS.length);
  for (const x of LEARN_TOPICS) {
    assert.match(x.slug, /^[a-z-]+$/);
    for (const k of ["title", "line"]) assert.ok(x[k][0] && x[k][1] && x[k][0] !== x[k][1], `${x.slug} ${k}`);
  }
  assert.equal(learnTopic("nope"), null);
});

test("every explainer has a body, and every body is an explainer", () => {
  const src = readFileSync(new URL("../src/pages/learn/topics.jsx", import.meta.url), "utf8");
  const block = src.slice(src.indexOf("export const TOPIC_BODIES"));
  const keys = [...block.matchAll(/^\s+"?([a-z-]+)"?:\s*[A-Z]\w+,$/gm)].map((m) => m[1]);
  assert.deepEqual([...keys].sort(), [...LEARN_SLUGS].sort());
});

// Every "How this works" link on a data page names a real explainer.
function files(dir) {
  return readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : p.endsWith(".jsx") ? [p] : []; });
}
test("LearnLink topics exist, and the pages Chris listed link back", () => {
  const used = new Map();
  for (const f of files(new URL("../src", import.meta.url).pathname)) {
    for (const m of readFileSync(f, "utf8").matchAll(/<LearnLink topic="([^"]+)"/g)) {
      assert.ok(LEARN_SLUGS.includes(m[1]), `${f}: ${m[1]}`);
      used.set(f.replace(/^.*\/src\//, ""), [...(used.get(f.replace(/^.*\/src\//, "")) ?? []), m[1]]);
    }
  }
  const expect = {
    "components/StatusBar.jsx": "how-a-bill-becomes-law", "pages/Bill.jsx": "lobbying", "pages/MemberVotes.jsx": "how-to-read-a-vote",
    "pages/Committee.jsx": "congress-day-to-day", "pages/Leadership.jsx": "parties-and-leadership", "pages/Budget.jsx": "budget-and-spending",
    "pages/Member.jsx": "money-in-politics", "pages/Government.jsx": "the-courts", "pages/MyBallot.jsx": "elections-and-voting",
    "components/NewDistrict.jsx": "elections-and-voting", "pages/County.jsx": "state-and-local", "pages/StatePerson.jsx": "state-and-local",
  };
  for (const [f, slug] of Object.entries(expect)) assert.ok((used.get(f) ?? []).includes(slug), `${f} → ${slug}`);
});

test("sitemap lists the hub and each explainer", () => {
  assert.ok(STATIC_PAGES.includes("/learn"));
  for (const s of LEARN_SLUGS) assert.ok(STATIC_PAGES.includes(`/learn/${s}`), s);
});

test("preview tags: hub, an explainer in both languages, unknown slug is a 404", () => {
  const hub = learnMeta({ url: url("/learn") });
  assert.equal(hub.title, "Learn how government works · Civic Atlas");
  assert.equal(hub.canonical, "https://civic-atlas-cub.pages.dev/learn");
  const m = learnMeta({ url: url("/learn/lobbying?x=1"), slug: "lobbying" });
  assert.equal(m.title, "Lobbying · Learn · Civic Atlas");
  assert.equal(m.canonical, "https://civic-atlas-cub.pages.dev/learn/lobbying");
  const es = learnMeta({ url: url("/learn/lobbying?lang=es"), lang: "es", slug: "lobbying" });
  assert.equal(es.title, "Cabildeo · Aprender · Civic Atlas");
  assert.equal(es.canonical, "https://civic-atlas-cub.pages.dev/learn/lobbying?lang=es");
  assert.equal(getLang(), "en");
  assert.equal(learnMeta({ url: url("/learn/x"), slug: "x" }), null);
});
