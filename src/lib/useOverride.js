import { useEffect, useState } from "react";
import { db } from "./db.js";
import { overrideVotes } from "../../lib/whatNext.js";
import { overrideState } from "../../lib/billStatus.js";

// For a vetoed bill that isn't law yet: 'passed' when every override vote so far passed, 'failed' when
// one fell short, undefined otherwise. Used to shade a bill (lib/billStatus.js); one small query, and
// only for the few vetoed bills.
const cache = new Map();
export function useOverride(b) {
  const need = Boolean(b?.vetoed_date && !b?.became_law_date);
  const key = need ? `${b.congress}-${b.bill_type}-${b.number}` : null;
  const [v, setV] = useState(() => (key ? cache.get(key) : undefined));
  useEffect(() => {
    if (!key || cache.has(key)) return;
    db.from("votes").select("chamber,voted_at,question,result,yea_total,nay_total")
      .eq("bill_congress", b.congress).eq("bill_type", b.bill_type).eq("bill_number", b.number).gte("voted_at", `${b.vetoed_date}T00:00:00Z`)
      .then(({ data }) => {
        const ov = overrideVotes(data ?? []);
        const r = overrideState(ov);
        cache.set(key, r);
        setV(r);
      });
  }, [key]);
  return v;
}
