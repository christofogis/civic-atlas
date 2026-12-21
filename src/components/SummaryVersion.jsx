import { useEffect, useState } from "react";
import { db } from "../lib/db.js";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";
import { congressBillUrl } from "../../lib/billExtras.js";

// Which version of the bill the official (CRS) summary describes, and a line when the text changed after
// it was written (#27: H.R. 185's summary was of the introduced text, a different bill in all but number).
// The same wording on every bill; the version name and dates as Bill Status and GovInfo print them.
// The AI summaries are written from the CRS summary, so the same line applies to them.
export function useLatestText(b) {
  const [v, setV] = useState(null);
  useEffect(() => {
    let live = true;
    db.from("bill_text_versions").select("version_name,version_date").eq("congress", b.congress).eq("bill_type", b.bill_type).eq("number", b.number)
      .order("version_date", { ascending: false }).limit(1)
      .then(({ data }) => live && setV(data?.[0] ?? false), () => live && setV(false));
    return () => { live = false; };
  }, [b.congress, b.bill_type, b.number]);
  return v;
}

export default function SummaryVersion({ bill: b, which = "official" }) {
  const latest = useLatestText(b);
  if (!b.crs_summary || !b.crs_summary_action) return null;
  const newer = latest && latest.version_date && b.crs_summary_action_date && latest.version_date > b.crs_summary_action_date;
  return (
    <p className="note summary-version">
      {which === "official"
        ? tr("This summary describes the bill as: ", "Este resumen describe el proyecto en la versión: ")
        : tr("Written from the official summary of the bill as: ", "Escrito a partir del resumen oficial del proyecto en la versión: ")}
      <span lang="en">{b.crs_summary_action}</span>{b.crs_summary_action_date ? ` (${date(b.crs_summary_action_date)})` : ""}.
      {newer && <>{" "}<strong>{tr("The text changed after this summary was written.", "El texto cambió después de escribirse este resumen.")}</strong>{" "}
        {tr("Latest text: ", "Texto más reciente: ")}<a href={`${congressBillUrl(b.congress, b.bill_type, b.number)}/text`}><span lang="en">{latest.version_name}</span></a> ({date(latest.version_date)}).</>}
    </p>
  );
}
