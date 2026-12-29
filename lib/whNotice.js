// Parse a White House notice page (#90). The headline names the bills ("Congressional Bills H.R. 8481
// and H.R. 9237 Signed into Law"); the body prints the date ("On Monday, December 28, 2026, the
// President signed into law:" or "… vetoed …"). Returns [{bill_type, number, action, action_date}].
const MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
const TYPES = [[/^H\.?\s*J\.?\s*Res\.?$/i, "hjres"], [/^S\.?\s*J\.?\s*Res\.?$/i, "sjres"], [/^H\.?\s*R\.?$/i, "hr"], [/^S\.?$/i, "s"]];

export function parseNotice(headline, body) {
  const h = String(headline ?? "").replace(/&#8217;|&amp;/g, "");
  const action = /Signed into Law/i.test(h) ? "signed" : /Vetoed/i.test(h) ? "vetoed" : null;
  if (!action) return [];
  // Signing notices print "On <weekday>, <date>, the President signed…"; a veto notice is the veto
  // message itself, dated at its foot "THE WHITE HOUSE, <date>."
  const text = String(body ?? "").replace(/\s+/g, " ");
  const m = text.match(/On \w+, (\w+) (\d{1,2}), (\d{4}), the President (?:signed|vetoed)/i) ?? text.match(/THE WHITE HOUSE, (\w+) (\d{1,2}), (\d{4})/);
  if (!m || !MONTHS[m[1].toLowerCase()]) return [];
  const action_date = `${m[3]}-${String(MONTHS[m[1].toLowerCase()]).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  const out = [];
  for (const b of h.matchAll(/(H\.?\s*J\.?\s*Res\.?|S\.?\s*J\.?\s*Res\.?|H\.?\s*R\.?|S\.)\s*(\d+)/gi)) {
    const type = TYPES.find(([re]) => re.test(b[1].trim()))?.[1];
    if (type) out.push({ bill_type: type, number: Number(b[2]), action, action_date });
  }
  return out;
}

// A bill's congress from the notice date: the 119th runs Jan 3, 2025 to Jan 3, 2027.
export const congressOn = (day) => { const y = Number(day.slice(0, 4)); const c = Math.floor((y - 1789) / 2) + 1; return day.slice(5) < "01-03" && y % 2 === 1 ? c - 1 : c; };
