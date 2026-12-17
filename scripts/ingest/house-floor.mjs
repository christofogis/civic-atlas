// The House floor as it happens, from the House Clerk (clerk.house.gov/floor/YYYYMMDD.xml), every 15 minutes.
//
// Stores each floor action as printed (house_floor_actions) and each legislative day's status
// (house_floor_days), then fills the few milestones the Clerk states in so many words (lib/houseFloor.js):
// a veto message received, House passage, and Senate passage reported in a message to the House. A
// milestone is written only when the bill has no date for it yet, or has a later one; the daily bulk
// files and the hourly Congress.gov job keep the record's own dates (lib/billprogress.js keepNewer).
//
// Files are named by legislative day; days without a session return an HTML page, which is skipped.
import { getClient, withRun, upsertBatches } from "./lib.mjs";
import { parseFloorXml, floorMilestones } from "../../lib/houseFloor.js";

const UA = "CivicAtlas/1.0 (+https://civic-atlas-cub.pages.dev; civic education, non-commercial)";
const etDay = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(d);

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const daysBack = Number(args[args.indexOf("--days") + 1]) || 3;
  const db = getClient();

  const run = async () => {
    let actions = [], days = [];
    for (let i = 0; i < daysBack; i++) {
      const d = etDay(new Date(Date.now() - i * 86_400_000)).replaceAll("-", "");
      const res = await fetch(`https://clerk.house.gov/floor/${d}.xml`, { headers: { "User-Agent": UA } });
      const type = res.headers.get("content-type") ?? "";
      if (!res.ok || !/xml/i.test(type)) continue;
      const parsed = parseFloorXml(await res.text());
      days.push(parsed.day);
      actions.push(...parsed.actions);
    }
    const now = new Date().toISOString();
    actions = actions.map((a) => ({ ...a, updated_at: now }));
    days = days.map((d) => ({ ...d, updated_at: now }));

    // Milestones: only bills we have, only when the field is empty or later than the Clerk's date.
    const ms = floorMilestones(actions);
    const updates = [];
    for (const m of ms) {
      const { data: row } = await db.from("bills").select(`${m.field}`).eq("congress", m.bill_congress).eq("bill_type", m.bill_type).eq("number", m.bill_number).maybeSingle();
      if (!row) continue;
      if (row[m.field] && row[m.field] <= m.date) continue;
      updates.push(m);
    }
    const seen = new Set();
    const unique = updates.filter((u) => { const k = `${u.bill_type}${u.bill_number}:${u.field}`; if (seen.has(k)) return false; seen.add(k); return true; });
    console.log(`${days.length} legislative days, ${actions.length} floor actions; milestones: ${unique.map((u) => `${u.bill_type.toUpperCase()} ${u.bill_number} ${u.field} ${u.date}`).join("; ") || "none new"}`);
    if (!dryRun) {
      await upsertBatches(db, "house_floor_days", days, "legislative_day");
      await upsertBatches(db, "house_floor_actions", actions, "unique_id");
      for (const u of unique) {
        const { error } = await db.from("bills").update({ [u.field]: u.date }).eq("congress", u.bill_congress).eq("bill_type", u.bill_type).eq("number", u.bill_number);
        if (error) throw new Error(`update ${u.bill_type} ${u.bill_number}: ${error.message}`);
      }
    }
    return { rows_changed: dryRun ? 0 : actions.length + unique.length, notes: `${actions.length} floor actions over ${days.length} days; ${unique.length} milestones` };
  };
  if (dryRun) await run();
  else await withRun(db, "house-floor", run);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
