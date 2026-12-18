import { Link } from "react-router-dom";
import { tr } from "../lib/lang.js";

// The note under shaded bill lists. Each shaded row carries its own status pill (top right), so there's
// no floating legend of pills; this only says what no shading means and where the rule is written.
export default function BillStatusKey() {
  return (
    <p className="bs-key fine">
      {tr("Unshaded: introduced only. ", "Sin color: solo presentado. ")}<Link to="/methods#bill-status">{tr("How this is decided", "Cómo se decide")}</Link>
    </p>
  );
}
