// Names and positions for nominations the Senate confirmed in one group vote ("en bloc", #55).
//
// The vote's question lists every nomination by number ("On the Nomination PN1479-14 and PN1430-8 and
// ..."), but not who they are. This job reads those numbers from our votes table (the view
// nominations_en_bloc) and asks the Congress.gov API (Library of Congress) for each one's positions and
// nominees, as printed there. Idempotent: a nomination already fetched is skipped unless --refresh.
//
// Needs DATA_GOV_API_KEY (sent as a header). Congress.gov allows 5,000 requests an hour; a run uses
// one request per nomination plus one per position, capped by --max.
import { getClient, withRun } from "./lib.mjs";

const API = "https://api.congress.gov/v3";
async function api(path) {
  const url = new URL(API + path);
  url.searchParams.set("format", "json");
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { "X-Api-Key": process.env.DATA_GOV_API_KEY } });
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    if (attempt >= 3 || (res.status < 500 && res.status !== 429)) throw new Error(`${path}: HTTP ${res.status}`);
    await new Promise((r) => setTimeout(r, 5000 * attempt));
  }
}
const items = (x) => (Array.isArray(x) ? x : Array.isArray(x?.item) ? x.item : x ? [x] : []);

async function main() {
  const args = process.argv.slice(2);
  const arg = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const dryRun = args.includes("--dry-run"), refresh = args.includes("--refresh");
  const max = Number(arg("--max") ?? 1000);
  if (!process.env.DATA_GOV_API_KEY) throw new Error("DATA_GOV_API_KEY must be set");
  const db = getClient();

  const run = async () => {
    const { data: wanted, error } = await db.from("nominations_en_bloc").select("congress,document_name");
    if (error) throw error;
    const { data: have } = await db.from("nomination_parts").select("congress,document_name");
    const got = new Set((have ?? []).map((r) => `${r.congress}|${r.document_name}`));
    const todo = [...new Map((wanted ?? []).map((r) => [`${r.congress}|${r.document_name}`, r])).values()]
      .filter((r) => refresh || !got.has(`${r.congress}|${r.document_name}`)).slice(0, max);
    console.log(`${wanted?.length ?? 0} nominations in group votes; ${todo.length} to fetch`);

    let rows = 0, missing = 0;
    for (const r of todo) {
      const num = r.document_name.replace(/^PN/i, "");
      const j = await api(`/nomination/${r.congress}/${num}`);
      const n = j?.nomination;
      if (!n) { missing++; console.log(`  ${r.document_name}: not found`); continue; }
      for (const pos of items(n.nominees)) {
        let people = [];
        if (pos.url && (pos.nomineeCount ?? 1) <= 60) {
          const pj = await api(`/nomination/${r.congress}/${num}/${pos.ordinal}`);
          people = items(pj?.nominees).map((p) => ({ first: p.firstName ?? null, middle: p.middleName ?? null, last: p.lastName ?? null, suffix: p.suffix ?? null, state: p.state ?? null }));
        }
        const row = { congress: r.congress, document_name: r.document_name, ordinal: Number(pos.ordinal ?? 1), position_title: pos.positionTitle ?? null,
          organization: pos.organization ?? null, nominee_count: pos.nomineeCount ?? (people.length || null), nominees: people,
          description: n.description ?? null, received_date: n.receivedDate ?? null, fetched_at: new Date().toISOString() };
        rows++;
        if (dryRun) console.log(`  ${r.document_name} #${row.ordinal}: ${people.map((p) => [p.first, p.last].join(" ")).join("; ") || `(${row.nominee_count} nominees)`} · ${row.position_title}`);
        else { const { error: e } = await db.from("nomination_parts").upsert(row); if (e) throw e; }
      }
    }
    const summary = `${rows} positions from ${todo.length - missing} nominations${missing ? `; ${missing} not found` : ""}${dryRun ? " (dry run)" : ""}`;
    console.log(summary);
    return { rows_changed: dryRun ? 0 : rows, notes: summary };
  };
  if (dryRun) await run(); else await withRun(db, "nomination-parts", run);
}
main().catch((e) => { console.error(e); process.exit(1); });
