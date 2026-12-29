import { useEffect, useState } from "react";
import { db } from "../lib/db.js";
import { date } from "../lib/format.js";
import { tr } from "../lib/lang.js";

// On a bill page: the White House says it signed or vetoed this bill, and Congress.gov hasn't posted
// that yet (#90). Shown only while the record lacks the action; labeled as the White House's notice.
export default function WhiteHouseNotice({ bill: b }) {
  const [n, setN] = useState(null);
  const open = b && b.presented_date && !b.became_law_date && !b.vetoed_date;
  useEffect(() => {
    if (!open) return;
    db.from("white_house_notices").select("action,action_date,url").eq("congress", b.congress).eq("bill_type", b.bill_type).eq("number", b.number)
      .then(({ data }) => setN(data?.[0] ?? null), () => {});
  }, [open, b?.congress, b?.bill_type, b?.number]);
  if (!open || !n) return null;
  return (
    <p className="notice wh-notice">
      {n.action === "signed"
        ? tr(`The White House says the President signed this bill into law on ${date(n.action_date)}.`, `La Casa Blanca dice que el Presidente firmó este proyecto como ley el ${date(n.action_date)}.`)
        : tr(`The White House says the President vetoed this bill on ${date(n.action_date)}.`, `La Casa Blanca dice que el Presidente vetó este proyecto el ${date(n.action_date)}.`)}{" "}
      {tr("Congress.gov hasn't posted it yet. ", "Congress.gov aún no lo ha publicado. ")}
      <a href={n.url} rel="noopener">{tr("White House notice", "Aviso de la Casa Blanca")}</a>
    </p>
  );
}
