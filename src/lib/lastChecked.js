import { useEffect, useState } from "react";
import { db } from "./db.js";
import { congressOn } from "../../lib/congress.js";
import { date } from "./format.js";
import { etClockOf, etSuffix } from "./etClock.js";

// When the site last read Congress.gov's bill milestones and the clerks' votes, from the public update log
// (#96). The jobs are scheduled hourly but GitHub often starts them hours late, so pages show the real time
// of the last successful check, never a promised interval.
let loading;
const load = () => (loading ??= db.from("data_freshness").select("job,last_success_at").in("job", ["bill-actions", `votes-${congressOn()}`, `votes-${congressOn() - 1}`])
  .then(({ data, error }) => {
    if (error) throw error;
    const at = (re) => (data ?? []).filter((r) => re.test(r.job)).map((r) => r.last_success_at).filter(Boolean).sort().at(-1) ?? null;
    return { bills: at(/^bill-actions$/), votes: at(/^votes-/) };
  }).catch((e) => { loading = undefined; throw e; }));

export function useLastChecked() {
  const [s, setS] = useState(null);
  useEffect(() => { let live = true; load().then((x) => live && setS(x), () => {}); return () => { live = false; }; }, []);
  return s;
}
export const checkedAt = (ts) => `${date(ts)}, ${etClockOf(ts)}${etSuffix()}`;
