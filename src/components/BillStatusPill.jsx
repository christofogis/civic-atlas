import { tr } from "../lib/lang.js";
import { BILL_STATUS } from "../../lib/billStatus.js";

// A bill's status pill (Became law / Moving forward / Stopped; lib/billStatus.js). Every bill tile on the
// site puts it at the right end of the bill-name line, inside a .bs-head row (Chris, Dec 17, 2026):
//   <span className="bs-head"><span>H.R. 1 · Name</span><BillStatusPill status={st} /></span>
// No status (introduced only, or not a bill): nothing.
export default function BillStatusPill({ status }) {
  if (!status || !BILL_STATUS[status]) return null;
  return <span className={`bs-chip bs-${status}`}>{tr(...BILL_STATUS[status])}</span>;
}
