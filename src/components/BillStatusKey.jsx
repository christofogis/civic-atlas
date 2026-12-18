import { Link } from "react-router-dom";
import { tr } from "../lib/lang.js";
import { BILL_STATUS } from "../../lib/billStatus.js";

// The key to the bill shading (lib/billStatus.js), shown wherever shaded bills are listed.
export default function BillStatusKey({ events = false }) {
  return (
    <p className="bs-key">
      {Object.keys(BILL_STATUS).map((k) => <span key={k} className={`bs-chip bs-${k}`}>{tr(...BILL_STATUS[k])}</span>)}
      <span className="fine">{events
        ? tr("What each step did for the bill. Unshaded: not a bill.", "Lo que hizo cada paso por el proyecto. Sin color: no es un proyecto.")
        : tr("Unshaded: introduced only. ", "Sin color: solo presentado. ")}{!events && <Link to="/methods#bill-status">{tr("How this is decided", "Cómo se decide")}</Link>}</span>
    </p>
  );
}
