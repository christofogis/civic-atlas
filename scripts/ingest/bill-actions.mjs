// Same-day bill status from the Congress.gov API (Library of Congress), hourly.
//
// The daily bulk files (bills.mjs) can trail Congress.gov by a day or more, so a veto or a bill sent to
// the President could sit unshown. This job asks Congress.gov which bills changed in the last few
// hours, reads each one's action list, and updates only the milestone dates and latest action of bills
// we already have. Everything else (titles, cosponsors, text, summaries) still comes from bills.mjs,
// which keeps these updates (lib/billprogress.js keepNewer).
//
// Needs DATA_GOV_API_KEY (sent as a header). Congress.gov allows 5,000 requests an hour; a run uses
// one per 250 changed bills plus one per bill, capped by --max.
import { getClient, withRun } from "./lib.mjs";
import { fastProgress } from "../../lib/billprogress.js";

const API = "https://api.congress.gov/v3";
const TYPES = new Set(["hr", "s", "hjres", "sjres", "hconres", "sconres", "hres", "sres"]);

async function api(path, params = {}) {
  const url = new URL(API + path);
  url.searchParams.set("format", "json");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { "X-Api-Key": process.env.DATA_GOV_API_KEY } });
    if (res.ok) return res.json();
    if (attempt >= 3 || (res.status < 500 && res.status !== 429)) throw new Error(`${path}: HTTP ${res.status}`);
    await new Promise((r) => setTimeout(r, 5000 * attempt));
  }
}

async function main() {
  const args = process.argv.slice(2);
  const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const dryRun = args.includes("--dry-run");
  const hours = Number(arg("--hours") ?? 6);
  const max = Number(arg("--max") ?? 400);
  const only = arg("--bill"); // e.g. 119/hr/185, for checking one bill
  if (!process.env.DATA_GOV_API_KEY) throw new Error("DATA_GOV_API_KEY must be set");
  const db = getClient();

  const run = async () => {
    const { data: cg } = await db.from("congresses").select("number").lte("start_date", new Date().toISOString().slice(0, 10))
      .order("number", { ascending: false }).limit(1);
    const congress = cg?.[0]?.number;
    // Congress.gov's fromDateTime is the bill's update time, in UTC without milliseconds.
    const from = new Date(Date.now() - hours * 3_600_000).toISOString().replace(/\.\d{3}Z$/, "Z");
    let changed = [];
    if (only) {
      const [c, t, n] = only.split("/");
      changed = [{ congress: Number(c), type: t, number: n }];
    } else {
      for (let offset = 0; changed.length < max; offset += 250) {
        const page = await api(`/bill/${congress}`, { fromDateTime: from, sort: "updateDate+desc", limit: 250, offset });
        changed.push(...(page.bills ?? []));
        if (!page.pagination?.next || !(page.bills ?? []).length) break;
      }
    }
    changed = changed.slice(0, max);
    console.log(`congress ${congress}: ${changed.length} bills changed since ${from}`);

    let updated = 0, unknown = 0, same = 0;
    const notes = [];
    for (const b of changed) {
      const type = String(b.type).toLowerCase(), number = Number(b.number), c = Number(b.congress ?? congress);
      if (!TYPES.has(type) || !number) continue;
      const { data: row } = await db.from("bills").select("*").eq("congress", c).eq("bill_type", type).eq("number", number).maybeSingle();
      if (!row) { unknown++; continue; }
      const actions = [];
      for (let offset = 0; ; offset += 250) {
        const page = await api(`/bill/${c}/${type}/${number}/actions`, { limit: 250, offset });
        actions.push(...(page.actions ?? []));
        if (!page.pagination?.next || !(page.actions ?? []).length) break;
      }
      const p = fastProgress(actions);
      // Latest action: the newest dated entry, Library of Congress wording preferred on a tie.
      const latest = [...actions].sort((a, z) => String(z.actionDate).localeCompare(String(a.actionDate))
        || (String(z.sourceSystem?.code) === "9") - (String(a.sourceSystem?.code) === "9"))[0];
      const next = {};
      for (const [k, v] of Object.entries(p)) if (v && v !== row[k]) next[k] = v;
      if (latest?.actionDate && (!row.latest_action_date || latest.actionDate >= row.latest_action_date) && latest.text !== row.latest_action_text) {
        next.latest_action_date = latest.actionDate;
        next.latest_action_text = latest.text;
      }
      if (only || dryRun) console.log(`${type.toUpperCase()} ${number}:`, JSON.stringify(actions.filter((a) => !row.presented_date || String(a.actionDate) >= row.presented_date).map((a) => [a.actionDate, a.actionCode, a.sourceSystem?.code, String(a.text).slice(0, 140)])), "→", JSON.stringify(next));
      if (!Object.keys(next).length) { same++; continue; }
      if (next.vetoed_date || next.became_law_date || next.presented_date) notes.push(`${type.toUpperCase()} ${number}: ${Object.keys(next).filter((k) => k.endsWith("_date") && k !== "latest_action_date").join(", ")}`);
      if (!dryRun) {
        const { error } = await db.from("bills").update(next).eq("congress", c).eq("bill_type", type).eq("number", number);
        if (error) throw new Error(`update ${type} ${number}: ${error.message}`);
      }
      updated++;
    }
    const summary = `${changed.length} changed on Congress.gov; ${updated} updated${dryRun ? " (dry run)" : ""}, ${same} already current, ${unknown} not yet in our data`
      + (notes.length ? `; milestones: ${notes.slice(0, 20).join("; ")}` : "");
    console.log(summary);
    return { rows_changed: dryRun ? 0 : updated, notes: summary };
  };
  if (dryRun) await run();
  else await withRun(db, "bill-actions", run);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
