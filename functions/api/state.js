// GET /api/state?st=CA
// Everyone in office for a whole state: its U.S. senators and House members, statewide officials and
// every state legislative seat, by the same seat rules as an address lookup (lib/officials.js), so a
// seat in a new term shows "updating", never the previous holder. No address involved.
import { officialsFor } from "../../lib/officials.js";
import { rest } from "../../lib/rest.js";

const json = (body, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": `public, max-age=${status === 200 ? 1800 : 60}` } });

export async function onRequestGet({ request }) {
  const st = (new URL(request.url).searchParams.get("st") ?? "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(st)) return json({ error: "Give a two-letter state code." }, 400);
  try {
    const seats = await rest(`seat_holders?state=eq.${st}&chamber=eq.house&select=district`);
    const districts = [...new Set(seats.map((s) => s.district))].sort((a, b) => a - b);
    // Every district on record (pages of 1,000: New Hampshire alone has 400 House seats).
    const roles = [];
    for (let off = 0; off < 20000; off += 1000) {
      const page = await rest(`state_roles?state=eq.${st}&type=in.(upper,lower,legislature)&select=type,district_key&order=role_key&limit=1000&offset=${off}`);
      roles.push(...page);
      if (page.length < 1000) break;
    }
    const upper = [...new Set(roles.filter((r) => r.type !== "lower").map((r) => r.district_key).filter(Boolean))];
    const lower = [...new Set(roles.filter((r) => r.type === "lower").map((r) => r.district_key).filter(Boolean))];
    const num = (k) => Number(String(k).match(/\d+/)?.[0] ?? 0);
    upper.sort((a, b) => num(a) - num(b) || a.localeCompare(b));
    lower.sort((a, b) => num(a) - num(b) || a.localeCompare(b));
    const body = await officialsFor({ state: st, districts, congress: null, stateDistricts: { upper, lower, all: true }, local: null, approximate: false });
    return json(body);
  } catch {
    return json({ error: "Couldn't load this state right now. Try again shortly." }, 502);
  }
}
