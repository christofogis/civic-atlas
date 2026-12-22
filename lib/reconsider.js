// "Motion by Senator Thune to reconsider the vote by which cloture on the motion to proceed to the measure
// was not invoked (Record Vote No. 300) entered." (#19) A Senate bill action, read by a fixed rule: who
// entered the motion, as printed, and which roll call. Only motions recorded in the actions; none inferred.
const RE = /Motion by Senator ([A-Z][A-Za-z'’ -]+?)(?: \(([A-Z]{2})\))? to reconsider the vote by which .*?\((?:Record|Roll Call) Vote No\. (\d+)\) entered/i;

export function parseReconsider(text) {
  const m = String(text ?? "").match(RE);
  return m ? { senator: m[1].trim(), state: m[2] ?? null, roll: Number(m[3]) } : null;
}

// The Senate session in effect on a date: a Congress's first session is its first year (Jan 3 of an odd
// year), the second its second year.
export const sessionOn = (congress, day) => Number(String(day).slice(0, 4)) - (1787 + 2 * congress) + 1;
