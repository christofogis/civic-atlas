import { useEffect, useState } from "react";
import { db } from "./db.js";
import { amendedMap, changedAfter, concurrenceBill, AMENDED_CODES, CONCURRENCE_LIKE } from "../../lib/earlierText.js";
export { changedAfter, concurrenceBill };

// The other chamber's amendments, read once per visit (under a hundred rows). lib/earlierText.js.
let loading;
export const loadAmended = () => (loading ??= db.from("bill_text_versions").select("congress,bill_type,number,version_code,version_date").in("version_code", AMENDED_CODES).limit(1000)
  .then(({ data, error }) => { if (error) throw error; return amendedMap(data); }).catch((e) => { loading = undefined; throw e; }));
// null until loaded; an empty Map if it couldn't be read.
export function useAmended() {
  const [m, setM] = useState(null);
  useEffect(() => { let live = true; loadAmended().then((x) => live && setM(x), () => live && setM(new Map())); return () => { live = false; }; }, []);
  return m;
}

// House votes agreeing to the Senate's text through a resolution, once per visit (a handful a Congress).
let concurring;
export const loadConcurrence = () => (concurring ??= db.from("votes").select("vote_id,chamber,voted_at,question,description,result,yea_total,nay_total,bill_congress,bill_type,bill_number,source_url")
  .eq("bill_type", "hres").like("description", CONCURRENCE_LIKE).order("voted_at", { ascending: false }).limit(1000)
  .then(({ data, error }) => { if (error) throw error; return data.filter((v) => concurrenceBill(v)); }).catch((e) => { concurring = undefined; throw e; }));
