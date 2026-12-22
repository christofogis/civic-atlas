// House and Senate amendments: who offered each, its purpose as printed, what it amends, and its latest
// action (#22), from the Congress.gov API. The Senate's roll-call XML doesn't name an amendment's author,
// so this is the one source that reads the same for both chambers.
//
// Walks each Congress's amendment list (250 a page), then fetches the detail only for amendments that
// are new or whose updateDate changed. Idempotent; a run stops at --max detail calls and the next run
// carries on. DATA_GOV_API_KEY is sent as a header. Congress.gov allows 5,000 requests an hour.
import { getClient, withRun } from "./lib.mjs";

const API = "https://api.congress.gov/v3";
async function api(path, params = {}) {
  const url = new URL(API + path);
  url.searchParams.set("format", "json");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { "X-Api-Key": process.env.DATA_GOV_API_KEY } });
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    if (attempt >= 4 || (res.status < 500 && res.status !== 429)) throw new Error(`${path}: HTTP ${res.status}`);
    await new Promise((r) => setTimeout(r, 5000 * attempt));
  }
}
const items = (x) => (Array.isArray(x) ? x : Array.isArray(x?.item) ? x.item : x ? [x] : []);
const day = (s) => (s ? String(s).slice(0, 10) : null);
const LABEL = { HAMDT: "H.Amdt.", SAMDT: "S.Amdt.", SUAMDT: "S.Up.Amdt." };

export function amendmentRow(a, congress, type) {
  const sp = items(a.sponsors)[0] ?? null, ob = items(a.onBehalfOfSponsor)[0] ?? null;
  const bill = a.amendedBill ?? null, amd = a.amendedAmendment ?? null;
  return {
    congress, amendment_type: type, number: Number(a.number),
    chamber: /senate/i.test(a.chamber ?? "") || type === "samdt" ? "senate" : "house",
    sponsor_bioguide_id: sp?.bioguideId ?? null, sponsor_name: sp?.fullName ?? null,
    on_behalf_of_bioguide_id: ob?.bioguideId ?? null, on_behalf_of_name: ob?.fullName ?? ob?.name ?? null,
    cosponsor_count: a.cosponsors?.count ?? null,
    purpose: a.purpose ?? null, description: a.description ?? null,
    amended_bill_type: bill?.type ? String(bill.type).toLowerCase() : null, amended_bill_number: bill?.number != null ? Number(bill.number) : null,
    amended_amendment: amd?.type && amd?.number ? `${LABEL[String(amd.type).toUpperCase()] ?? amd.type} ${amd.number}` : null,
    submitted_date: day(a.submittedDate), proposed_date: day(a.proposedDate),
    latest_action_date: day(a.latestAction?.actionDate), latest_action_text: a.latestAction?.text ?? null,
    update_date: a.updateDate ?? null, fetched_at: new Date().toISOString(),
  };
}

async function main() {
  const args = process.argv.slice(2);
  const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const dryRun = args.includes("--dry-run");
  const max = Number(arg("--max") ?? 3000);
  const congresses = (arg("--congress") ?? "119,118").split(",").map(Number);
  if (!process.env.DATA_GOV_API_KEY) throw new Error("DATA_GOV_API_KEY must be set");
  const db = getClient();

  const run = async () => {
    let fetched = 0, listed = 0, upserts = 0;
    const started = Date.now();
    outer: for (const congress of congresses) for (const type of ["samdt", "hamdt"]) {
      // What we have, to skip unchanged items.
      const have = new Map();
      for (let from = 0; ; from += 1000) {
        const { data, error } = await db.from("amendments").select("number,update_date").eq("congress", congress).eq("amendment_type", type).range(from, from + 999);
        if (error) throw error;
        for (const r of data ?? []) have.set(r.number, r.update_date);
        if (!data || data.length < 1000) break;
      }
      for (let offset = 0; ; offset += 250) {
        const page = await api(`/amendment/${congress}/${type}`, { limit: 250, offset });
        const list = items(page?.amendments);
        listed += list.length;
        for (const it of list) {
          const n = Number(it.number);
          if (have.has(n) && have.get(n) && it.updateDate && new Date(have.get(n)) >= new Date(it.updateDate)) continue;
          if (fetched >= max) break outer;
          const d = (await api(`/amendment/${congress}/${type}/${n}`))?.amendment;
          fetched++;
          if (!d) continue;
          // The list item carries purpose, description and latest action when the detail leaves them out.
          const row = amendmentRow({ ...d, purpose: d.purpose ?? it.purpose, description: d.description ?? it.description,
            latestAction: d.latestAction ?? it.latestAction, updateDate: d.updateDate ?? it.updateDate }, congress, type);
          if (dryRun) { if (fetched <= 15) console.log(JSON.stringify(row)); continue; }
          const { error } = await db.from("amendments").upsert(row);
          if (error) throw error;
          upserts++;
        }
        if (list.length < 250) break;
      }
    }
    const summary = `${listed} listed, ${fetched} fetched, ${upserts} saved in ${Math.round((Date.now() - started) / 60000)} min${fetched >= max ? ` (stopped at --max ${max}; the next run continues)` : ""}${dryRun ? " (dry run)" : ""}`;
    console.log(summary);
    return { rows_changed: upserts, notes: summary };
  };
  if (dryRun) await run(); else await withRun(db, "amendments", run);
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
