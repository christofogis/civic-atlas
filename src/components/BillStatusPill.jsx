import { tr } from "../lib/lang.js";
import { BILL_STATUS } from "../../lib/billStatus.js";

// A bill's status pill (Became law / Moving forward / Stopped; lib/billStatus.js). Every bill tile on the
// site puts it at the right end of the bill-name line, inside a .bs-head row (Chris, Dec 17, 2026):
//   <span className="bs-head"><span>H.R. 1 · Name</span><BillStatusPill status={st} /></span>
// No status (unknown, or not a bill): nothing. "introduced" gets a plain outlined pill and no shading.
export default function BillStatusPill({ status }) {
  if (!status || !BILL_STATUS[status]) return null;
  return <span className={`bs-chip bs-${status}`}>{tr(...BILL_STATUS[status])}</span>;
}

// The bill-name line of a tile: name (wrapping) on the left, status pill at the right end.
export function BillHead({ status, className = "", children }) {
  return <div className={`bs-head ${className}`.trim()}><div>{children}</div><BillStatusPill status={status} /></div>;
}
// Class for a list item or tile, so it gets the status shading (src/styles.css .bs-item).
export const bsClass = (status) => (status ? ` bs-item bs-${status}` : "");
