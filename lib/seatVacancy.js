// A seat whose holder's term ended on a day other than a regular term end is vacant, not starting a
// new term (#91: CA-34 and CO-4 in Dec 2026). Congressional terms end at noon on Jan 3 (20th
// Amendment); state terms here end on the date in the data, so this applies to Congress only.
export function vacatedEarly(o) {
  if (!o?.end_date || !["house", "senate", "rep", "sen"].includes(String(o.chamber ?? o.type ?? "").toLowerCase())) return false;
  return o.end_date.slice(5, 10) !== "01-03";
}
