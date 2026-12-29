// White House notices of bills signed or vetoed (#90). Reads the site's post sitemaps (robots.txt allows
// them), keeps "congressional-bill(s)-…-signed-into-law" and "…-vetoed" pages not yet stored, and reads
// each page's headline (the bills) and printed date. One request a second. Idempotent: a stored URL is
// skipped. Only bills that exist in our bills table are stored. See lib/whNotice.js.
import { getClient, withRun } from "./lib.mjs";
import { parseNotice, congressOn } from "../../lib/whNotice.js";

const UA = { "User-Agent": "CivicAtlas/1.0 (+https://civic-atlas-cub.pages.dev; public-record ingest)" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  for (let i = 1; ; i++) {
    const res = await fetch(url, { headers: UA });
    if (res.ok) return res.text();
    if (i >= 3 || res.status < 500) throw new Error(`${url}: HTTP ${res.status}`);
    await sleep(5000 * i);
  }
}
const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const decode = (s) => s.replace(/&#8220;|&#8221;/g, '"').replace(/&#8217;/g, "'").replace(/&amp;/g, "&");

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  // Default: notices from the last two months (a lag beyond that would already be on Congress.gov).
  const d = new Date(); d.setUTCMonth(d.getUTCMonth() - 1);
  const since = args.includes("--since") ? args[args.indexOf("--since") + 1] : `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  const db = getClient();
  await withRun(db, "white_house_notices", async () => {
    const maps = locs(await get("https://www.whitehouse.gov/sitemap_index.xml")).filter((u) => /\/post-sitemap\d*\.xml$/.test(u));
    const pages = [];
    for (const m of maps) { pages.push(...locs(await get(m))); await sleep(1000); }
    const wanted = [...new Set(pages.filter((u) => /\/briefings-statements\/(\d{4}\/\d{2})\/congressional-bills?-.*-(signed-into-law|vetoed)/.test(u) && u.match(/\/(\d{4}\/\d{2})\//)[1] >= since))];
    const { data: have } = await db.from("white_house_notices").select("url");
    const seen = new Set((have ?? []).map((r) => r.url));
    const todo = wanted.filter((u) => !seen.has(u));
    console.log(`${wanted.length} notice pages; ${todo.length} new`);
    const rows = [];
    for (const url of todo) {
      await sleep(1000);
      const html = await get(url);
      const headline = decode(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]?.replace(/<[^>]+>/g, "") ?? html.match(/"headline":"([^"]+)"/)?.[1] ?? "");
      const body = decode(html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " "));
      const found = parseNotice(headline, body);
      if (!found.length) console.log(`::warning::couldn't read ${url}`);
      for (const f of found) rows.push({ ...f, congress: congressOn(f.action_date), url });
    }
    // Keep only bills we know, so a misread number can't invent one.
    const keep = [];
    for (const r of rows) {
      const { data } = await db.from("bills").select("number").eq("congress", r.congress).eq("bill_type", r.bill_type).eq("number", r.number).maybeSingle();
      if (data) keep.push(r); else console.log(`::warning::no bill ${r.congress} ${r.bill_type} ${r.number} (${r.url})`);
    }
    for (const r of keep) console.log(`${r.action} ${r.action_date} ${r.congress} ${r.bill_type} ${r.number}`);
    if (!dryRun && keep.length) {
      const { error } = await db.from("white_house_notices").upsert(keep, { onConflict: "congress,bill_type,number,action" });
      if (error) throw new Error(error.message);
    }
    return { rows_updated: dryRun ? 0 : keep.length, note: `${todo.length} new pages, ${keep.length} bill actions${dryRun ? " (dry run)" : ""}` };
  });
}
main().catch((e) => { console.error(e.message); process.exit(1); });
