import { useEffect, useState } from "react";
import { db } from "../lib/db.js";
import { tr } from "../lib/lang.js";

// For a bill whose text was replaced after its title and official summary were written
// (bills.summary_text_replaced; #100: S. 1353, a memorial bill that became a FISA extension): the section
// headings the newest version added, as printed in the official text. Our own words stop at "now includes".
const BOILER = /^(short title|table of contents|definitions?|findings|effective date|sunset|severability|purposes?)\b/i;
export default function TextReplaced({ bill: b, as: Tag = "span", className = "bg-lead" }) {
  const [heads, setHeads] = useState(null);
  const on = Boolean(b?.summary_text_replaced);
  useEffect(() => {
    if (!on) return undefined;
    let live = true;
    db.from("bill_version_changes").select("words_from,words_to,added").eq("congress", b.congress).eq("bill_type", b.bill_type).eq("number", b.number)
      .then(({ data }) => {
        if (!live) return;
        const big = (data ?? []).filter((r) => r.words_to > 2 * r.words_from).sort((a, z) => z.words_to - a.words_to)[0];
        setHeads((big?.added ?? []).map((x) => x.header).filter((h) => h && !BOILER.test(h)));
      }, () => {});
    return () => { live = false; };
  }, [on, b?.congress, b?.bill_type, b?.number]);
  if (!on) return null;
  const show = (heads ?? []).slice(0, 2), more = (heads ?? []).length - show.length;
  return (
    <Tag className={`${className} text-replaced`}>
      {tr("The text was replaced after this title was written.", "El texto se reemplazó después de escribirse este título.")}
      {show.length > 0 && <>{" "}{tr("It now includes: ", "Ahora incluye (en inglés): ")}{show.map((h, i) => <span key={h}>{i > 0 && "; "}<q lang="en">{h}</q></span>)}{more > 0 && tr(`, and ${more} more ${more === 1 ? "section" : "sections"}`, ` y ${more} ${more === 1 ? "sección" : "secciones"} más`)}.</>}
    </Tag>
  );
}
