// Local data files (public/data/local/*.json) carry each seat's current term and, once results are
// certified, the next one ("next"). Every reader passes the file through here, so the switch on the
// term's end date happens the same way on every page (#85). A ended term without "next" is left as is
// and the page shows the seat as being updated.
export function resolveTerms(data, day = new Date().toISOString().slice(0, 10)) {
  if (!data) return data;
  const step = (s) => (s.next && s.term_end && s.term_end < day ? { ...s, ...s.next, next: undefined, role: undefined } : s);
  return { ...data, supervisors: (data.supervisors ?? []).map(step), officers: (data.officers ?? []).map(step) };
}
