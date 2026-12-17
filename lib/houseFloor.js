// The House Clerk's floor proceedings XML (clerk.house.gov/floor/YYYYMMDD.xml): parsing, and the few
// bill milestones it states plainly, so they show within minutes. Used by scripts/ingest/house-floor.mjs.
// Words stay as printed; milestones come only from fixed patterns tested in test/houseFloor.test.js.
import { XMLParser } from "fast-xml-parser";

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", parseTagValue: false, trimValues: true,
  stopNodes: ["*.action_description"], isArray: (name) => name === "floor_action" || name === "action_item" });

const TYPES = [
  [/^H\.\s*R\.\s*(\d+)$/i, "hr"], [/^S\.\s*(\d+)$/i, "s"],
  [/^H\.\s*J\.\s*Res\.\s*(\d+)$/i, "hjres"], [/^S\.\s*J\.\s*Res\.\s*(\d+)$/i, "sjres"],
  [/^H\.\s*Con\.\s*Res\.\s*(\d+)$/i, "hconres"], [/^S\.\s*Con\.\s*Res\.\s*(\d+)$/i, "sconres"],
  [/^H\.\s*Res\.\s*(\d+)$/i, "hres"], [/^S\.\s*Res\.\s*(\d+)$/i, "sres"],
];
// "H.R. 185" → { bill_type: "hr", number: 185 }
export function parseBillLabel(label) {
  const s = String(label ?? "").trim();
  for (const [re, t] of TYPES) { const m = s.match(re); if (m) return { bill_type: t, number: Number(m[1]) }; }
  return null;
}
const BILL_IN_TEXT = /\b(H\.\s?R\.|S\.|H\.\s?J\.\s?Res\.|S\.\s?J\.\s?Res\.|H\.\s?Con\.\s?Res\.|S\.\s?Con\.\s?Res\.|H\.\s?Res\.|S\.\s?Res\.)\s?(\d+)/g;

const clean = (html) => String(html ?? "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
// "20261217T10:47:12" (Eastern) → ISO with the right offset for that date.
function eastern(stamp) {
  const m = String(stamp ?? "").match(/^(\d{4})(\d{2})(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s = "00"] = m;
  const guess = new Date(Date.UTC(+y, +mo - 1, +d, +h + 5, +mi, +s)); // EST
  const etHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", hourCycle: "h23" }).format(guess));
  return new Date(guess.getTime() - ((etHour - Number(h) + 24) % 24) * 3_600_000).toISOString();
}
const ymd = (s) => String(s ?? "").replace(/^(\d{4})(\d{2})(\d{2}).*/, "$1-$2-$3");

export function parseFloorXml(xml) {
  const doc = parser.parse(xml)?.legislative_activity;
  if (!doc) throw new Error("not a floor proceedings file");
  const dayAttr = doc.legislative_day?.["@date"];
  const c = doc.legislative_congress ?? {};
  const congress = Number(c["@congress"]), session = Number(c["@session"]);
  const fa = doc.floor_actions ?? {};
  const fin = fa.legislative_day_finished;
  const day = { legislative_day: ymd(dayAttr), congress, session,
    finished: /^yes$/i.test(String(fin?.["#text"] ?? fin ?? "").trim()), next_convenes: eastern(fin?.["@next-legislative-day-convenes"]) };
  const actions = (fa.floor_action ?? []).map((a) => {
    const item = a.action_item?.[0] != null ? String(a.action_item[0]?.["#text"] ?? a.action_item[0]).trim() : null;
    const bill = parseBillLabel(item);
    const raw = String(a.action_description?.["#text"] ?? a.action_description ?? "");
    const roll = raw.match(/rollnumber=(\d+)/i);
    return {
      unique_id: Number(a["@unique-id"]), legislative_day: day.legislative_day, congress, session,
      action_at: eastern(a.action_time?.["@for-search"]), act_id: a["@act-id"] ?? null, item,
      bill_congress: bill ? congress : null, bill_type: bill?.bill_type ?? null, bill_number: bill?.number ?? null,
      description: clean(raw), vote_roll: roll ? Number(roll[1]) : null,
    };
  }).filter((a) => a.unique_id && a.description);
  return { day, actions };
}

// Milestones stated in so many words. Returns [{ bill_congress, bill_type, bill_number, field, date }].
// - vetoed_date: the veto message is laid before the House or the objections are spread on the Journal.
// - passed_house_date: "On passage Passed", or a motion to suspend the rules and pass the bill (or agree
//   to the resolution) agreed to. Concurring in Senate amendments is not first passage and is left out.
// - passed_senate_date: "The House received a message from the Senate. The Senate passed H.R. …" (the day
//   the House received it, which can trail the Senate vote; the daily files replace it with the exact date).
export function floorMilestones(actions) {
  const out = [];
  const day = (a) => (a.action_at ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(a.action_at)) : a.legislative_day);
  for (const a of actions) {
    const t = a.description;
    if (a.bill_type) {
      const ref = { bill_congress: a.bill_congress, bill_type: a.bill_type, bill_number: a.bill_number };
      if (/veto message from the President|objections of the President to/i.test(t) && !/contrary notwithstanding/i.test(t)) out.push({ ...ref, field: "vetoed_date", date: day(a) });
      if (/^On passage Passed\b/i.test(t) || /^On motion to suspend the rules and (pass the bill|agree to the resolution|pass the resolution)[^.]*Agreed to/i.test(t)
        || /^On agreeing to the resolution Agreed to/i.test(t)) out.push({ ...ref, field: "passed_house_date", date: day(a) });
    }
    const msg = t.match(/^The House received a message from the Senate\.(.*)$/i);
    if (msg) {
      for (const sentence of msg[1].split(/\.\s+(?=(?:The )?Senate\b)/)) {
        const m = sentence.match(/^\s*The Senate passed (.+)$/i);
        if (!m) continue;
        for (const [, label, num] of m[1].matchAll(BILL_IN_TEXT)) {
          const b = parseBillLabel(`${label} ${num}`);
          if (b) out.push({ bill_congress: a.congress, bill_type: b.bill_type, bill_number: b.number, field: "passed_senate_date", date: day(a) });
        }
      }
    }
  }
  return out;
}
