// Approval polls (public/data/polls.json) are entered by hand. Weekly, fail if any result in the
// file has fieldwork that ended more than 12 months ago, so the list gets refreshed: the pages
// already leave such results out (lib/polls.js), but a stale file means the next result from that
// pollster hasn't been added. Also fails if the file's shape is wrong.
//   node scripts/checks/polls-stale.mjs [YYYY-MM-DD]
import { readFileSync } from "node:fs";
import { staleResults, validate, windowStart, aaporListOverdue, AAPOR_RECHECK_MONTHS } from "../../lib/polls.js";

const today = process.argv[2] ?? new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
const data = JSON.parse(readFileSync(new URL("../../public/data/polls.json", import.meta.url), "utf8"));
const problems = validate(data);
const stale = staleResults(data, today);
for (const p of problems) console.log(`Shape: ${p}`);
for (const r of stale) console.log(`Older than 12 months (fieldwork ended ${r.fieldwork_end}, before ${windowStart(today)}): ${r.official} / ${r.pollster}. Replace it with the pollster's latest result or remove it.`);
// A reminder, not a failure: Gallup asks about Congress monthly, so a result more than about two
// months old usually means a newer one is out.
const twoMonths = new Date(Date.parse(`${today}T12:00:00Z`) - 61 * 864e5).toISOString().slice(0, 10);
for (const r of data.results) if (r.fieldwork_end < twoMonths && !stale.includes(r)) console.log(`Reminder: ${r.official} / ${r.pollster} is from ${r.fieldwork_end}; check the pollster for a newer release.`);
// The AAPOR Transparency Initiative list is rechecked periodically: warn (not fail) once the check is
// about 6 months old, or if it was never made (then only Gallup and Pew qualify).
if (!data.aapor_ti?.checked) console.log("Warning: the AAPOR Transparency Initiative member list hasn't been checked; only Gallup and Pew qualify until it is.");
else if (aaporListOverdue(data, today)) console.log(`Warning: the AAPOR Transparency Initiative member list was last checked ${data.aapor_ti.checked}, more than ${AAPOR_RECHECK_MONTHS} months before ${today}. Recheck ${data.aapor_ti.list_url} and update aapor_ti in polls.json.`);
if (problems.length || stale.length) process.exit(1);
console.log(`${data.results.length} poll results, all within 12 months as of ${today}.`);
