import { Link } from "react-router-dom";
import { billLabel } from "../lib/format.js";
import { billPath } from "../lib/paths.js";

// A bill's label ("H.R. 1") linked to its page; withTitle adds its short or official title after it.
// `b` needs congress, bill_type (or type) and number. `label` overrides the link text.
export default function BillLink({ b, label, withTitle = false, title }) {
  const type = b.bill_type ?? b.type;
  const t = title ?? (withTitle ? (b.short_title ?? b.title) : null);
  return (
    <>
      <Link to={billPath(b)}>{label ?? billLabel({ ...b, bill_type: type })}</Link>
      {t && <> <span lang="en">{t}</span></>}
    </>
  );
}
